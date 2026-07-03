"""
Abstract base class for all Transforms.

A Transform takes a single Entity as input, queries an external source,
and returns zero or more new Entities with relationship Edges.
"""
from abc import ABC, abstractmethod
import time
from app.schemas.transforms import (
    EntitySchema,
    EntityType,
    TransformResult,
    TransformInfo,
)
from app.core.logger import get_logger

logger = get_logger("transforms.base")


class BaseTransform(ABC):
    """All OSINT transforms must inherit from this."""

    id: str = "base"
    name: str = "Base Transform"
    description: str = ""
    input_types: list[EntityType] = []
    icon: str = "⚡"

    @abstractmethod
    async def run(self, entity: EntitySchema) -> TransformResult:
        """
        Execute the transform against a single entity.
        Must return a TransformResult with new entities and edges.
        """
        ...

    async def execute(self, entity: EntitySchema) -> TransformResult:
        """Standardized execution wrapper with timing and error handling."""
        start = time.perf_counter()
        try:
            result = await self.run(entity)
            result.execution_time_ms = round(
                (time.perf_counter() - start) * 1000, 2
            )
            return result
        except Exception as e:
            elapsed = round((time.perf_counter() - start) * 1000, 2)
            logger.error(f"Transform {self.id} failed on {entity.value}: {e}")
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=[str(e)],
                execution_time_ms=elapsed,
            )

    @property
    def info(self) -> TransformInfo:
        """Return registry-friendly metadata."""
        return TransformInfo(
            id=self.id,
            name=self.name,
            description=self.description,
            input_types=self.input_types,
            icon=self.icon,
        )

    def __repr__(self) -> str:
        return f"<Transform:{self.id} inputs={[t.value for t in self.input_types]}>"
