from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import get_db
from app.schemas.watchlist import WatchlistCreate, WatchlistResponse
from app.models.watchlist import Watchlist
from app.core.logger import get_logger

router = APIRouter(tags=["Watchlist"])
logger = get_logger("api.watchlist")

@router.post("/", response_model=WatchlistResponse, status_code=status.HTTP_201_CREATED)
async def create_watchlist(
    data: WatchlistCreate,
    db: AsyncSession = Depends(get_db)
):
    watchlist = Watchlist(
        target=data.target,
        target_type=data.target_type,
        interval=data.interval
    )
    db.add(watchlist)
    await db.commit()
    await db.refresh(watchlist)
    return watchlist

@router.get("/", response_model=list[WatchlistResponse])
async def list_watchlist(
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Watchlist).order_by(Watchlist.created_at.desc())
    result = await db.execute(stmt)
    return result.scalars().all()

@router.delete("/{watchlist_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_watchlist(
    watchlist_id: str,
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Watchlist).where(Watchlist.id == watchlist_id)
    result = await db.execute(stmt)
    wl = result.scalar_one_or_none()

    if not wl:
        raise HTTPException(status_code=404, detail="Watchlist item not found")

    await db.delete(wl)
    await db.commit()
    return None
