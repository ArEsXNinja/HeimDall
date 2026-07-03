from __future__ import annotations
import uuid
import enum
from datetime import datetime
from sqlalchemy import String, DateTime, Enum as SAEnum, func
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class ScanInterval(str, enum.Enum):
    DAILY = "DAILY"
    WEEKLY = "WEEKLY"


class Watchlist(Base):
    __tablename__ = "watchlists"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    target: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    target_type: Mapped[str] = mapped_column(String(50), nullable=False)  # domain, ip, email, etc.
    interval: Mapped[ScanInterval] = mapped_column(SAEnum(ScanInterval), default=ScanInterval.DAILY)
    last_scanned_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    def __repr__(self) -> str:
        return f"<Watchlist {self.target} [{self.interval}]>"
