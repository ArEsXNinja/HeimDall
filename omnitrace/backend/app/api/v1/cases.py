from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.database import get_db
from app.schemas.case import CaseCreate, CaseUpdate, CaseResponse, CaseWithInvestigationsResponse
from app.models.case import Case
from app.core.logger import get_logger
import json

router = APIRouter(tags=["Cases"])
logger = get_logger("api.cases")

@router.post("/", response_model=CaseResponse, status_code=status.HTTP_201_CREATED)
async def create_case(
    data: CaseCreate,
    db: AsyncSession = Depends(get_db)
):
    case = Case(
        name=data.name,
        description=data.description,
        tags=data.tags
    )
    db.add(case)
    await db.commit()
    await db.refresh(case)
    return case

@router.get("/", response_model=list[CaseResponse])
async def list_cases(
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Case).order_by(Case.created_at.desc())
    result = await db.execute(stmt)
    return result.scalars().all()

@router.get("/{case_id}", response_model=CaseWithInvestigationsResponse)
async def get_case(
    case_id: str,
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Case).options(selectinload(Case.investigations)).where(Case.id == case_id)
    result = await db.execute(stmt)
    case = result.scalar_one_or_none()

    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    return case

@router.patch("/{case_id}", response_model=CaseResponse)
async def update_case(
    case_id: str,
    data: CaseUpdate,
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Case).where(Case.id == case_id)
    result = await db.execute(stmt)
    case = result.scalar_one_or_none()

    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    if data.name is not None:
        case.name = data.name
    if data.description is not None:
        case.description = data.description
    if data.tags is not None:
        case.tags = data.tags
    if data.status is not None:
        case.status = data.status

    await db.commit()
    await db.refresh(case)
    return case

@router.delete("/{case_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_case(
    case_id: str,
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Case).where(Case.id == case_id)
    result = await db.execute(stmt)
    case = result.scalar_one_or_none()

    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    await db.delete(case)
    await db.commit()
    return None

@router.get("/{case_id}/export/json")
async def export_case_json(
    case_id: str,
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Case).options(selectinload(Case.investigations)).where(Case.id == case_id)
    result = await db.execute(stmt)
    case = result.scalar_one_or_none()

    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    # We use CaseWithInvestigationsResponse to serialize
    response_model = CaseWithInvestigationsResponse.model_validate(case)
    return response_model.model_dump(mode="json")

@router.get("/{case_id}/export/pdf")
async def export_case_pdf(
    case_id: str,
    db: AsyncSession = Depends(get_db)
):
    # Basic stub for Feature 1. Full PDF export to be done in Feature 10
    return {"message": "PDF export will be fully implemented in Feature 10. For now, use the JSON export."}
