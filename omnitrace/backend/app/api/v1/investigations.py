import asyncio
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.database import get_db
from app.schemas.investigation import InvestigationCreate, InvestigationResponse
from app.models.investigation import Investigation, InvestigationStatus, InvestigationResult
from app.core.security import require_user
from app.core.logger import get_logger
from app.modules.base import ModuleOutput
import json

# Import modules
from app.modules.username_search import UsernameSearchModule
from app.modules.email_intel import EmailIntelModule
from app.modules.phone_intel import PhoneIntelModule
from app.modules.domain_recon import DomainIpReconModule
from app.modules.person_search import PersonSearchModule

# Import new plugins
from app.modules.plugins.cert_transparency import CertificateTransparencyPlugin
from app.modules.plugins.whois_lookup import WHOISPlugin
from app.modules.plugins.urlscan import URLScanPlugin
from app.modules.plugins.wayback_machine import WaybackMachinePlugin
from app.modules.plugins.dnstwist import DNSTwistPlugin
from app.modules.plugins.telegram_mention import TelegramMentionPlugin

# Import AnalystAgent
from app.services.analyst_agent import AnalystAgent

router = APIRouter(tags=["Investigations"])
logger = get_logger("api.investigations")

# ── WebSocket Connection Manager ────────────────────────────────────────────

class ConnectionManager:
    """Manages WebSocket connections per investigation for real-time updates."""

    def __init__(self):
        self._connections: dict[str, list[WebSocket]] = {}

    async def connect(self, investigation_id: str, websocket: WebSocket):
        await websocket.accept()
        if investigation_id not in self._connections:
            self._connections[investigation_id] = []
        self._connections[investigation_id].append(websocket)
        logger.info(f"WebSocket connected for investigation {investigation_id}")

    def disconnect(self, investigation_id: str, websocket: WebSocket):
        if investigation_id in self._connections:
            self._connections[investigation_id] = [
                ws for ws in self._connections[investigation_id] if ws != websocket
            ]
            if not self._connections[investigation_id]:
                del self._connections[investigation_id]

    async def broadcast(self, investigation_id: str, message: dict):
        """Send a JSON message to all connected clients for an investigation."""
        if investigation_id not in self._connections:
            return
        dead: list[WebSocket] = []
        for ws in self._connections[investigation_id]:
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(investigation_id, ws)


manager = ConnectionManager()


# ── Module Mapping ──────────────────────────────────────────────────────────

MODULES_MAP = {
    "username": [UsernameSearchModule, TelegramMentionPlugin],
    "email": [EmailIntelModule, UsernameSearchModule, DomainIpReconModule, TelegramMentionPlugin],
    "phone": [PhoneIntelModule, TelegramMentionPlugin],
    "person": [PersonSearchModule, UsernameSearchModule, TelegramMentionPlugin],
    "domain": [DomainIpReconModule, CertificateTransparencyPlugin, WHOISPlugin, URLScanPlugin, WaybackMachinePlugin, DNSTwistPlugin],
    "ip": [DomainIpReconModule, WHOISPlugin, URLScanPlugin],
}


# ── Background Investigation Task ──────────────────────────────────────────

async def run_investigation_task(investigation_id: str):
    """Background task to run OSINT modules with real-time WebSocket updates."""
    logger.info(f"Starting investigation background task: {investigation_id}")

    from app.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        inv = await db.get(Investigation, investigation_id)
        if not inv:
            return

        inv.status = InvestigationStatus.running
        await db.commit()

        # Notify: investigation started
        await manager.broadcast(investigation_id, {
            "type": "status_change",
            "status": "running",
            "message": "Investigation started. Modules are scanning…",
        })

        try:
            modules_to_run = MODULES_MAP.get(inv.query_type.value, [])
            module_outputs: list[ModuleOutput] = []

            # Prepare query dict
            query_dict = {
                "text": inv.query,
                "email": inv.query if inv.query_type.value == "email" else None,
                "phone": inv.query if inv.query_type.value == "phone" else None,
                "domain": inv.query if inv.query_type.value == "domain" else None,
                "ip": inv.query if inv.query_type.value == "ip" else None,
                "name": inv.query if inv.query_type.value == "person" else None,
            }

            # Run each module and broadcast progress as each completes
            async def run_mod(mod_class) -> ModuleOutput:
                mod = mod_class()
                logger.info(f"Running module {mod.name} for {inv.id}")

                # Use the new standardized execute() wrapper
                output = await mod.execute(query_dict)

                # Broadcast per-module completion
                await manager.broadcast(investigation_id, {
                    "type": "module_complete",
                    "module": mod.name,
                    "category": mod.category,
                    "findings_count": len(output.findings),
                    "entities_count": len(output.entities),
                    "execution_time_ms": output.execution_time_ms,
                    "errors": output.errors,
                })

                return output

            # Run modules concurrently
            tasks = [run_mod(mc) for mc in modules_to_run]
            module_outputs = await asyncio.gather(*tasks)

            # Flatten findings and save to DB
            all_findings = []
            for output in module_outputs:
                all_findings.extend(output.findings)

            for f in all_findings:
                res = InvestigationResult(
                    investigation_id=inv.id,
                    module=f.module,
                    category=f.category,
                    source=f.source,
                    data=f.data,
                    confidence=f.confidence,
                    url=f.url,
                )
                db.add(res)

            # Calculate Deterministic Risk Score
            if all_findings:
                from app.services.risk_scorer import calculate_risk_score
                risk_data = calculate_risk_score([{"plugin": r.module, "data": r.data} for r in all_findings])
                inv.risk_score = risk_data["score"]
                inv.risk_level = risk_data["level"]

            # Run AnalystAgent for AI summary + graph data
            if all_findings:
                await manager.broadcast(investigation_id, {
                    "type": "analysis_started",
                    "message": "AI analyst is correlating findings and analyzing risk factors...",
                })

                agent = AnalystAgent()
                report = await agent.analyze(
                    query=inv.query,
                    query_type=inv.query_type.value,
                    module_outputs=list(module_outputs),
                )

                inv.summary = report.executive_summary
                inv.graph_data = report.graph_data

                await manager.broadcast(investigation_id, {
                    "type": "analysis_complete",
                    "risk_level": report.risk_level,
                    "entities_count": len(report.key_entities),
                })

            inv.status = InvestigationStatus.completed
            await db.commit()

            # Broadcast completion
            await manager.broadcast(investigation_id, {
                "type": "investigation_complete",
                "status": "completed",
                "total_findings": len(all_findings),
            })

            logger.info(f"Investigation {inv.id} completed successfully")

        except Exception as e:
            logger.error(f"Investigation {inv.id} failed: {e}")
            inv.status = InvestigationStatus.failed
            await db.commit()

            await manager.broadcast(investigation_id, {
                "type": "investigation_failed",
                "status": "failed",
                "error": str(e),
            })


# ── HTTP Endpoints ──────────────────────────────────────────────────────────

@router.post("/", response_model=InvestigationResponse)
async def create_investigation(
    data: InvestigationCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    # current_user = Depends(require_user) # Disabled for local zero-config usage
):
    inv = Investigation(
        title=data.title,
        query=data.query,
        query_type=data.query_type,
        tags=data.tags,
        case_id=data.case_id,
        # user_id=current_user.id
    )
    db.add(inv)
    await db.commit()

    # Eagerly load results (which are empty for a new investigation) to prevent MissingGreenlet
    stmt = select(Investigation).options(selectinload(Investigation.results)).where(Investigation.id == inv.id)
    result = await db.execute(stmt)
    inv_with_results = result.scalar_one()

    # Launch background task
    background_tasks.add_task(run_investigation_task, inv_with_results.id)

    return inv_with_results

@router.get("/{investigation_id}", response_model=InvestigationResponse)
async def get_investigation(
    investigation_id: str,
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Investigation).options(selectinload(Investigation.results)).where(Investigation.id == investigation_id)
    result = await db.execute(stmt)
    inv = result.scalar_one_or_none()

    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    return inv

@router.get("/", response_model=list[InvestigationResponse])
async def list_investigations(
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Investigation).order_by(Investigation.created_at.desc()).limit(50)
    result = await db.execute(stmt)
    return result.scalars().all()


# ── WebSocket Endpoint ──────────────────────────────────────────────────────

@router.websocket("/{investigation_id}/ws")
async def investigation_websocket(websocket: WebSocket, investigation_id: str):
    """
    WebSocket endpoint for real-time investigation progress.
    
    Frontend connects to: ws://localhost:8000/api/v1/investigations/{id}/ws
    
    Messages pushed:
      { type: "status_change", status: "running", message: "..." }
      { type: "module_complete", module: "username_search", findings_count: 12, ... }
      { type: "analysis_started", message: "AI analyst is correlating..." }
      { type: "analysis_complete", risk_level: "MEDIUM", entities_count: 5 }
      { type: "investigation_complete", status: "completed", total_findings: 42 }
      { type: "investigation_failed", status: "failed", error: "..." }
    """
    await manager.connect(investigation_id, websocket)
    try:
        # Keep connection alive — listen for client pings
        while True:
            data = await websocket.receive_text()
            # Client can send "ping" to keep alive
            if data == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        manager.disconnect(investigation_id, websocket)
    except Exception:
        manager.disconnect(investigation_id, websocket)
