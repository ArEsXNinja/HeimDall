"""
Certificate Transparency Transform
Domain → subdomains via crt.sh
"""
from app.transforms.base_transform import BaseTransform
from app.schemas.transforms import (
    EntitySchema, EntityType, TransformResult, EdgeSchema,
)
from app.utils.http_client import fetch_json


class CertTransparencyTransform(BaseTransform):
    id = "cert_transparency"
    name = "Certificate Transparency"
    description = "Find subdomains via certificate transparency logs (crt.sh)"
    input_types = [EntityType.domain]
    icon = "🔐"

    async def run(self, entity: EntitySchema) -> TransformResult:
        domain = entity.value.strip().lower()
        entities: list[EntitySchema] = []
        edges: list[EdgeSchema] = []

        data = await fetch_json(
            f"https://crt.sh/?q=%.{domain}&output=json",
            retries=2,
        )

        if not data or not isinstance(data, list):
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=["crt.sh returned no results or is unavailable"],
            )

        # Deduplicate discovered domains
        seen: set[str] = set()
        for entry in data:
            name_value = entry.get("name_value", "")
            # crt.sh can return wildcard and multi-line names
            for line in name_value.split("\n"):
                subdomain = line.strip().lower().lstrip("*.")
                if (
                    subdomain
                    and subdomain != domain
                    and subdomain not in seen
                    and subdomain.endswith(domain)
                ):
                    seen.add(subdomain)

        # Limit to 25 subdomains to keep the graph readable
        for subdomain in sorted(seen)[:25]:
            sub_ent = EntitySchema(
                type=EntityType.domain,
                value=subdomain,
                metadata={"parent_domain": domain, "source": "crt.sh"},
                source_transform=self.id,
            )
            entities.append(sub_ent)
            edges.append(EdgeSchema(
                source_entity_id=entity.id,
                target_entity_id=sub_ent.id,
                label="subdomain",
            ))

        return TransformResult(
            transform_id=self.id,
            source_entity_id=entity.id,
            entities=entities,
            edges=edges,
        )
