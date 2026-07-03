from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional
from app.models.case import CaseStatus
from app.schemas.investigation import InvestigationResponse

class CaseBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    tags: list[str] = []

class CaseCreate(CaseBase):
    pass

class CaseUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    tags: Optional[list[str]] = None
    status: Optional[CaseStatus] = None

class CaseResponse(CaseBase):
    id: str
    status: CaseStatus
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class CaseWithInvestigationsResponse(CaseResponse):
    investigations: list[InvestigationResponse] = []
