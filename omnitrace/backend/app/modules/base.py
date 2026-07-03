"""
Base class for all OSINT modules.
Each module is self-contained and returns a list of Finding objects.
Standardized output via ModuleOutput for consistent JSON structure.
"""
from abc import ABC, abstractmethod
from pydantic import BaseModel, Field
from typing import Any
from datetime import datetime, timezone
import time


# ── Core Data Models ────────────────────────────────────────────────────────

class Finding(BaseModel):
    """A single piece of intelligence found by a module."""
    source: str            # e.g. "GitHub", "HaveIBeenPwned"
    category: str          # e.g. "social_media", "breach", "domain"
    module: str            # e.g. "username_search"
    data: dict[str, Any]   # Arbitrary structured data
    confidence: float = 0.5  # 0.0 – 1.0
    url: str | None = None
    label: str | None = None  # Short human label for graph nodes


class Entity(BaseModel):
    """An extracted entity (IP, domain, email, username, etc.) for graph visualization."""
    type: str          # "ip", "domain", "email", "username", "person", "phone", "breach", "platform"
    value: str         # The actual entity value
    source_module: str # Which module found it
    context: str = ""  # Brief context of where it appeared


class ModuleMetadata(BaseModel):
    """Declarative metadata about a module's capabilities."""
    name: str
    description: str
    category: str
    version: str = "1.0.0"
    requires_api_key: bool = False


class ModuleOutput(BaseModel):
    """Standardized wrapper for all module output."""
    metadata: ModuleMetadata
    findings: list[Finding] = []
    entities: list[Entity] = []
    errors: list[str] = []
    execution_time_ms: float = 0.0
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


# ── Base Module ─────────────────────────────────────────────────────────────

class BaseModule(ABC):
    """All OSINT modules must inherit from this."""
    name: str = "base"
    description: str = ""
    category: str = "general"
    version: str = "1.0.0"
    requires_api_key: bool = False

    @abstractmethod
    async def run(self, query: dict[str, Any]) -> list[Finding]:
        """Execute the module. query contains keys like 'text', 'email', 'phone', 'image_path'."""
        ...

    def extract_entities(self, findings: list[Finding]) -> list[Entity]:
        """Override to extract structured entities from findings for the graph.
        Default implementation returns an empty list — modules opt-in to entity extraction."""
        return []

    async def execute(self, query: dict[str, Any]) -> ModuleOutput:
        """Standardized execution wrapper with timing, error handling, and entity extraction.
        Calls the existing run() method internally for backward compatibility."""
        metadata = ModuleMetadata(
            name=self.name,
            description=self.description,
            category=self.category,
            version=self.version,
            requires_api_key=self.requires_api_key,
        )
        start = time.perf_counter()
        try:
            findings = await self.run(query)
            entities = self.extract_entities(findings)
            elapsed = (time.perf_counter() - start) * 1000
            return ModuleOutput(
                metadata=metadata,
                findings=findings,
                entities=entities,
                execution_time_ms=round(elapsed, 2),
            )
        except Exception as e:
            elapsed = (time.perf_counter() - start) * 1000
            return ModuleOutput(
                metadata=metadata,
                errors=[str(e)],
                execution_time_ms=round(elapsed, 2),
            )

    @property
    def is_available(self) -> bool:
        """Override to check if required API keys are present."""
        return True

    def __repr__(self) -> str:
        return f"<Module:{self.name} available={self.is_available}>"
