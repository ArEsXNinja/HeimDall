from pydantic import BaseModel, Field
from datetime import datetime
from app.models.investigation import InvestigationStatus, InvestigationType

class InvestigationCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    query: str = Field(..., min_length=1)
    query_type: InvestigationType = InvestigationType.person
    tags: list[str] = []
    case_id: str | None = None
    risk_score: int | None = None
    risk_level: str | None = None

class InvestigationResultSchema(BaseModel):
    id: str
    module: str
    category: str
    source: str
    data: dict
    confidence: float
    url: str | None
    created_at: datetime

    class Config:
        from_attributes = True

class InvestigationResponse(BaseModel):
    id: str
    title: str
    query: str
    query_type: InvestigationType
    status: InvestigationStatus
    summary: str | None
    graph_data: dict | None = None
    tags: list[str]
    created_at: datetime
    updated_at: datetime
    results: list[InvestigationResultSchema] = []

    class Config:
        from_attributes = True
