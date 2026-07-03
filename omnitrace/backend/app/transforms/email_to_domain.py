"""
Email to Domain Transform
Email → extract the domain part as a Domain entity
"""
from app.transforms.base_transform import BaseTransform
from app.schemas.transforms import (
    EntitySchema, EntityType, TransformResult, EdgeSchema,
)


class EmailToDomainTransform(BaseTransform):
    id = "email_to_domain"
    name = "Extract Domain"
    description = "Extract the domain from an email address"
    input_types = [EntityType.email]
    icon = "🌐"

    async def run(self, entity: EntitySchema) -> TransformResult:
        email = entity.value.strip().lower()

        if "@" not in email:
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=["Invalid email format — no @ symbol"],
            )

        domain = email.split("@")[1]

        domain_ent = EntitySchema(
            type=EntityType.domain,
            value=domain,
            metadata={"extracted_from": email},
            source_transform=self.id,
        )

        edge = EdgeSchema(
            source_entity_id=entity.id,
            target_entity_id=domain_ent.id,
            label="domain of",
        )

        return TransformResult(
            transform_id=self.id,
            source_entity_id=entity.id,
            entities=[domain_ent],
            edges=[edge],
        )
