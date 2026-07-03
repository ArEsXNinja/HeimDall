"""
Email to Breaches Transform
Email → Breach entities via HaveIBeenPwned API
"""
from app.transforms.base_transform import BaseTransform
from app.schemas.transforms import (
    EntitySchema, EntityType, TransformResult, EdgeSchema,
)
from app.utils.http_client import fetch_json
from app.config import settings


class EmailToBreachesTransform(BaseTransform):
    id = "email_to_breaches"
    name = "Breach Lookup"
    description = "Check if an email appears in known data breaches (HIBP)"
    input_types = [EntityType.email]
    icon = "🔴"

    async def run(self, entity: EntitySchema) -> TransformResult:
        email = entity.value.strip().lower()
        entities: list[EntitySchema] = []
        edges: list[EdgeSchema] = []

        if not settings.HIBP_API_KEY:
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=["HIBP_API_KEY not configured — cannot check breaches"],
            )

        data = await fetch_json(
            f"https://haveibeenpwned.com/api/v3/breachedaccount/{email}?truncateResponse=false",
            headers={
                "hibp-api-key": settings.HIBP_API_KEY,
                "User-Agent": "HeimDall-OSINT",
            },
            retries=2,
        )

        if not data or not isinstance(data, list):
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                entities=[],
                edges=[],
                # No breaches found is not an error
            )

        for breach in data[:20]:  # Cap at 20 breach entities
            breach_ent = EntitySchema(
                type=EntityType.breach,
                value=breach.get("Name", "Unknown Breach"),
                metadata={
                    "breach_date": breach.get("BreachDate"),
                    "data_classes": breach.get("DataClasses", []),
                    "pwn_count": breach.get("PwnCount"),
                    "is_verified": breach.get("IsVerified"),
                    "is_sensitive": breach.get("IsSensitive"),
                    "email": email,
                },
                source_transform=self.id,
            )
            entities.append(breach_ent)
            edges.append(EdgeSchema(
                source_entity_id=entity.id,
                target_entity_id=breach_ent.id,
                label=f"breached ({breach.get('BreachDate', '?')})",
                animated=True,  # Animated edge for breaches = attention
            ))

        return TransformResult(
            transform_id=self.id,
            source_entity_id=entity.id,
            entities=entities,
            edges=edges,
        )
