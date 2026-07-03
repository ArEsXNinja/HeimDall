from fastapi import APIRouter, HTTPException, BackgroundTasks, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models.investigation import Investigation, InvestigationStatus, InvestigationType
from app.schemas.investigation import InvestigationCreate, InvestigationResponse
from app.services.autonomous_agent import AutonomousAgent
import uuid

router = APIRouter(tags=["Agentic Operations"])

async def _run_autonomous_investigation(inv_id: str, query: str, query_type: str, db: AsyncSession):
    inv = await db.get(Investigation, inv_id)
    if not inv:
        return
        
    inv.status = InvestigationStatus.running
    await db.commit()
    
    try:
        agent = AutonomousAgent(inv_id)
        result = await agent.investigate(query, query_type)
        
        # Save results back to DB
        inv.summary = result.get("summary")
        # For full implementation, we'd persist the findings to InvestigationResult
        
        inv.status = InvestigationStatus.completed
    except Exception as e:
        inv.status = InvestigationStatus.failed
        inv.summary = f"Agent failed: {str(e)}"
        
    await db.commit()

@router.post("/investigate", response_model=InvestigationResponse)
async def launch_autonomous_investigation(
    data: InvestigationCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db)
):
    inv = Investigation(
        title=f"Auto: {data.title}",
        query=data.query,
        query_type=data.query_type,
        tags=["autonomous"] + data.tags,
        status=InvestigationStatus.pending,
        case_id=data.case_id,
    )
    db.add(inv)
    await db.commit()
    await db.refresh(inv)
    
    background_tasks.add_task(
        _run_autonomous_investigation,
        inv.id,
        inv.query,
        inv.query_type.value,
        db
    )
    
    return inv
