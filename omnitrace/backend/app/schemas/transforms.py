"""
Pydantic schemas for the Maltego-style Transform system.

EntitySchema  — strict schema for graph entities (nodes)
EdgeSchema    — schema for graph edges (relationships)
TransformInfo — metadata about a registered transform
TransformRequest / TransformResult — execution I/O
"""
from __future__ import annotations

import uuid
from enum import Enum
from datetime import datetime, timezone
from pydantic import BaseModel, Field


# ── Entity Type Enum ────────────────────────────────────────────────────────

class EntityType(str, Enum):
    ip = "ip"
    domain = "domain"
    email = "email"
    username = "username"
    hash = "hash"
    phone = "phone"
    person = "person"
    organization = "organization"
    url = "url"
    breach = "breach"
    platform = "platform"


# ── Core Graph Schemas ──────────────────────────────────────────────────────

class EntitySchema(BaseModel):
    """An atomic unit of investigative data on the graph canvas."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: EntityType
    value: str
    metadata: dict = Field(default_factory=dict)
    source_transform: str | None = None
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


class EdgeSchema(BaseModel):
    """A directed relationship between two entities."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    source_entity_id: str
    target_entity_id: str
    label: str = ""
    animated: bool = False
    style: dict = Field(default_factory=dict)


# ── Transform Metadata ─────────────────────────────────────────────────────

class TransformInfo(BaseModel):
    """Declarative metadata exposed by the registry."""
    id: str
    name: str
    description: str
    input_types: list[EntityType]
    icon: str = "⚡"


# ── Transform Execution Schemas ─────────────────────────────────────────────

class TransformRequest(BaseModel):
    """What the frontend sends to execute a transform."""
    entity_id: str
    entity_type: EntityType
    entity_value: str
    entity_metadata: dict = Field(default_factory=dict)
    transform_id: str
    investigation_id: str


class TransformResult(BaseModel):
    """What a transform returns after execution."""
    transform_id: str
    source_entity_id: str
    entities: list[EntitySchema] = []
    edges: list[EdgeSchema] = []
    errors: list[str] = []
    execution_time_ms: float = 0.0
