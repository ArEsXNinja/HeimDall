from fastapi import APIRouter, UploadFile, File, BackgroundTasks, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession
import csv
import io
import uuid
from app.database import get_db
from app.api.v1.investigations import create_investigation
from app.schemas.investigation import InvestigationCreate
from app.models.case import Case
from app.core.logger import get_logger

router = APIRouter(tags=["Bulk Operations"])
logger = get_logger("api.bulk")

@router.post("/upload")
async def upload_bulk_csv(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db)
):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")
        
    contents = await file.read()
    try:
        text = contents.decode('utf-8')
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="Invalid file encoding. Please upload a UTF-8 CSV.")
        
    # Read CSV
    reader = csv.DictReader(io.StringIO(text))
    rows = list(reader)
    if not rows:
        raise HTTPException(status_code=400, detail="CSV file is empty.")
        
    required_fields = ["target", "type"]
    if not all(f in reader.fieldnames for f in required_fields):
        raise HTTPException(status_code=400, detail=f"CSV must contain headers: {required_fields}")
        
    # Create a Master Case for the Bulk Upload
    batch_name = f"Bulk Upload: {file.filename} - {len(rows)} targets"
    case = Case(
        name=batch_name,
        description="Auto-generated case for bulk CSV upload.",
        tags=["bulk", "csv"]
    )
    db.add(case)
    await db.commit()
    await db.refresh(case)
    
    # Fire off investigations
    created_ids = []
    for row in rows:
        target = row.get("target", "").strip()
        q_type = row.get("type", "").strip().lower()
        if not target or not q_type:
            continue
            
        inv_data = InvestigationCreate(
            title=f"Bulk: {target}",
            query=target,
            query_type=q_type, # type: ignore (Pydantic will coerce to enum)
            tags=["bulk_scan"],
            case_id=case.id
        )
        
        # We reuse the create_investigation endpoint logic directly
        try:
            inv = await create_investigation(
                data=inv_data,
                background_tasks=background_tasks,
                db=db
            )
            created_ids.append(inv.id)
        except Exception as e:
            logger.error(f"Failed to queue bulk target {target}: {e}")
            
    return JSONResponse({
        "message": f"Successfully queued {len(created_ids)} investigations.",
        "case_id": case.id,
        "investigation_ids": created_ids
    })
