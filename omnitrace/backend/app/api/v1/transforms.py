"""
Transform API — REST endpoints + WebSocket for live graph updates.

Endpoints:
  GET  /                     — List all available transforms
  GET  /{entity_type}        — List transforms for a given entity type
  POST /run                  — Execute a transform (async, streams results via WS)
  WS   /graph/{inv_id}/ws    — WebSocket for live graph entity/edge pushes
"""
import asyncio
import uuid
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, BackgroundTasks
from app.schemas.transforms import (
    EntityType,
    EntitySchema,
    TransformRequest,
    TransformResult,
    TransformInfo,
)
from app.transforms.registry import registry
from app.core.logger import get_logger

router = APIRouter(tags=["Transforms"])
logger = get_logger("api.transforms")


# ── Graph WebSocket Manager ────────────────────────────────────────────────

class GraphConnectionManager:
    """Manages WebSocket connections for live graph updates per investigation."""

    def __init__(self):
        self._connections: dict[str, list[WebSocket]] = {}

    async def connect(self, investigation_id: str, websocket: WebSocket):
        await websocket.accept()
        if investigation_id not in self._connections:
            self._connections[investigation_id] = []
        self._connections[investigation_id].append(websocket)
        logger.info(f"Graph WS connected for investigation {investigation_id}")

    def disconnect(self, investigation_id: str, websocket: WebSocket):
        if investigation_id in self._connections:
            self._connections[investigation_id] = [
                ws for ws in self._connections[investigation_id] if ws != websocket
            ]
            if not self._connections[investigation_id]:
                del self._connections[investigation_id]

    async def broadcast(self, investigation_id: str, message: dict):
        """Send a JSON message to all graph clients for an investigation."""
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


graph_manager = GraphConnectionManager()


# ── Background Transform Execution ─────────────────────────────────────────

async def run_transform_task(request: TransformRequest):
    """
    Background task: execute a transform and stream results via WebSocket.
    
    Each new entity and edge is broadcast individually so the frontend
    can animate them onto the canvas one by one.
    """
    transform = registry.get(request.transform_id)
    if not transform:
        await graph_manager.broadcast(request.investigation_id, {
            "type": "transform_error",
            "transform_id": request.transform_id,
            "entity_id": request.entity_id,
            "error": f"Transform '{request.transform_id}' not found",
        })
        return

    # Notify: transform started
    await graph_manager.broadcast(request.investigation_id, {
        "type": "transform_started",
        "transform_id": request.transform_id,
        "transform_name": transform.name,
        "entity_id": request.entity_id,
        "entity_value": request.entity_value,
    })

    # Build entity from request
    entity = EntitySchema(
        id=request.entity_id,
        type=request.entity_type,
        value=request.entity_value,
        metadata=request.entity_metadata,
    )

    # Execute
    result: TransformResult = await transform.execute(entity)

    # Stream each entity + its edge individually
    for i, new_entity in enumerate(result.entities):
        # Find the edge that connects source to this entity
        matching_edge = None
        if i < len(result.edges):
            matching_edge = result.edges[i]

        await graph_manager.broadcast(request.investigation_id, {
            "type": "new_entity",
            "entity": new_entity.model_dump(),
            "source_entity_id": request.entity_id,
        })

        if matching_edge:
            await graph_manager.broadcast(request.investigation_id, {
                "type": "new_edge",
                "edge": matching_edge.model_dump(),
            })

        # Small delay between entities for visual staggering effect
        if len(result.entities) > 1:
            await asyncio.sleep(0.15)

    # Broadcast any edges that weren't paired with entities (cross-edges)
    extra_edges = result.edges[len(result.entities):]
    for edge in extra_edges:
        await graph_manager.broadcast(request.investigation_id, {
            "type": "new_edge",
            "edge": edge.model_dump(),
        })

    # Notify: transform complete
    await graph_manager.broadcast(request.investigation_id, {
        "type": "transform_complete",
        "transform_id": request.transform_id,
        "transform_name": transform.name,
        "entity_id": request.entity_id,
        "new_entities_count": len(result.entities),
        "errors": result.errors,
        "execution_time_ms": result.execution_time_ms,
    })

    if result.errors:
        for err in result.errors:
            await graph_manager.broadcast(request.investigation_id, {
                "type": "transform_error",
                "transform_id": request.transform_id,
                "entity_id": request.entity_id,
                "error": err,
            })

    logger.info(
        f"Transform {request.transform_id} on '{request.entity_value}' "
        f"completed: {len(result.entities)} entities, {len(result.errors)} errors, "
        f"{result.execution_time_ms:.0f}ms"
    )


# ── REST Endpoints ──────────────────────────────────────────────────────────

@router.get("/", response_model=list[TransformInfo])
async def list_transforms():
    """List all available transforms."""
    return registry.list_all()


@router.get("/{entity_type}", response_model=list[TransformInfo])
async def list_transforms_for_type(entity_type: EntityType):
    """List transforms available for a specific entity type."""
    return registry.for_type(entity_type)


@router.post("/run", status_code=202)
async def run_transform(
    request: TransformRequest,
    background_tasks: BackgroundTasks,
):
    """
    Execute a transform against an entity.
    
    Returns 202 Accepted immediately. Results are streamed via the
    graph WebSocket at /transforms/graph/{investigation_id}/ws.
    """
    transform = registry.get(request.transform_id)
    if not transform:
        from fastapi import HTTPException
        raise HTTPException(404, f"Transform '{request.transform_id}' not found")

    if request.entity_type not in transform.input_types:
        from fastapi import HTTPException
        raise HTTPException(
            400,
            f"Transform '{request.transform_id}' does not accept entity type '{request.entity_type.value}'"
        )

    execution_id = str(uuid.uuid4())
    background_tasks.add_task(run_transform_task, request)

    return {
        "execution_id": execution_id,
        "transform_id": request.transform_id,
        "entity_id": request.entity_id,
        "status": "accepted",
    }


# ── WebSocket Endpoint ─────────────────────────────────────────────────────

@router.websocket("/graph/{investigation_id}/ws")
async def graph_websocket(websocket: WebSocket, investigation_id: str):
    """
    WebSocket for real-time graph updates during transform execution.
    
    Connect: ws://localhost:8000/api/v1/transforms/graph/{investigation_id}/ws
    
    Messages pushed:
      { type: "transform_started", transform_id, transform_name, entity_id, entity_value }
      { type: "new_entity", entity: {...}, source_entity_id }
      { type: "new_edge", edge: {...} }
      { type: "transform_complete", transform_id, new_entities_count, errors, execution_time_ms }
      { type: "transform_error", transform_id, entity_id, error }
    """
    await graph_manager.connect(investigation_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        graph_manager.disconnect(investigation_id, websocket)
    except Exception:
        graph_manager.disconnect(investigation_id, websocket)
