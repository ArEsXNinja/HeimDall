from __future__ import annotations
import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, Text, JSON, ForeignKey, Enum as SAEnum, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base
import enum


class InvestigationStatus(str, enum.Enum):
    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"


class InvestigationType(str, enum.Enum):
    person = "person"
    username = "username"
    email = "email"
    phone = "phone"
    image = "image"
    domain = "domain"
    ip = "ip"
    company = "company"


class Investigation(Base):
    __tablename__ = "investigations"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str | None] = mapped_column(String, ForeignKey("users.id"), nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    query: Mapped[str] = mapped_column(Text, nullable=False)
    query_type: Mapped[InvestigationType] = mapped_column(
        SAEnum(InvestigationType), default=InvestigationType.person
    )
    status: Mapped[InvestigationStatus] = mapped_column(
        SAEnum(InvestigationStatus), default=InvestigationStatus.pending
    )
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    graph_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # Entity graph nodes + edges
    tags: Mapped[list] = mapped_column(JSON, default=list)
    image_path: Mapped[str | None] = mapped_column(String, nullable=True)
    risk_score: Mapped[int | None] = mapped_column(default=None)
    risk_level: Mapped[str | None] = mapped_column(String(20), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    case_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("cases.id", ondelete="CASCADE"), nullable=True
    )
    case: Mapped["Case"] = relationship("Case", back_populates="investigations")

    results: Mapped[list[InvestigationResult]] = relationship(
        "InvestigationResult", back_populates="investigation", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Investigation {self.title} [{self.status}]>"


class InvestigationResult(Base):
    __tablename__ = "investigation_results"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    investigation_id: Mapped[str] = mapped_column(
        String, ForeignKey("investigations.id", ondelete="CASCADE"), nullable=False
    )
    module: Mapped[str] = mapped_column(String(100), nullable=False)   # e.g. "username_search"
    category: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g. "social_media"
    source: Mapped[str] = mapped_column(String(255), nullable=False)    # e.g. "GitHub"
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    confidence: Mapped[float] = mapped_column(default=0.0)
    url: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    investigation: Mapped[Investigation] = relationship("Investigation", back_populates="results")

    def __repr__(self) -> str:
        return f"<Result {self.module}/{self.source} [{self.confidence:.0%}]>"
