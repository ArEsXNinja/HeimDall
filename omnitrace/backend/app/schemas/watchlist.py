from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional
from app.models.watchlist import ScanInterval

class WatchlistBase(BaseModel):
    target: str = Field(..., min_length=1, max_length=255)
    target_type: str = Field(..., min_length=1, max_length=50)
    interval: ScanInterval = ScanInterval.DAILY

class WatchlistCreate(WatchlistBase):
    pass

class WatchlistResponse(WatchlistBase):
    id: str
    last_scanned_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True
