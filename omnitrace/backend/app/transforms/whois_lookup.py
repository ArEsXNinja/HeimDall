"""
WHOIS Lookup Transform
Domain → registrar, creation/expiration dates, organization entity
"""
import asyncio
import whois
from app.transforms.base_transform import BaseTransform
from app.schemas.transforms import (
    EntitySchema, EntityType, TransformResult, EdgeSchema,
)


class WHOISLookupTransform(BaseTransform):
    id = "whois_lookup"
    name = "WHOIS Lookup"
    description = "Retrieve WHOIS registration data for a domain"
    input_types = [EntityType.domain]
    icon = "📋"

    async def run(self, entity: EntitySchema) -> TransformResult:
        domain = entity.value.strip().lower()
        entities: list[EntitySchema] = []
        edges: list[EdgeSchema] = []

        loop = asyncio.get_running_loop()
        w = await loop.run_in_executor(None, whois.whois, domain)

        if not w or not w.domain_name:
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=["WHOIS returned no data for this domain"],
            )

        # Normalize dates to strings for JSON serialization
        def _str(val):
            if isinstance(val, list):
                return str(val[0]) if val else None
            return str(val) if val else None

        whois_meta = {
            "registrar": w.registrar,
            "creation_date": _str(w.creation_date),
            "expiration_date": _str(w.expiration_date),
            "updated_date": _str(w.updated_date),
            "name_servers": w.name_servers if isinstance(w.name_servers, list) else [],
            "status": w.status if isinstance(w.status, list) else [w.status] if w.status else [],
            "country": w.country,
        }

        # Create an organization entity for the registrar
        if w.registrar:
            org_ent = EntitySchema(
                type=EntityType.organization,
                value=w.registrar,
                metadata={"role": "registrar", "domain": domain},
                source_transform=self.id,
            )
            entities.append(org_ent)
            edges.append(EdgeSchema(
                source_entity_id=entity.id,
                target_entity_id=org_ent.id,
                label="registered by",
            ))

        # Create domain entities for each nameserver
        if w.name_servers and isinstance(w.name_servers, list):
            for ns in w.name_servers[:5]:  # Limit to 5
                ns_clean = ns.lower().rstrip(".")
                ns_ent = EntitySchema(
                    type=EntityType.domain,
                    value=ns_clean,
                    metadata={"record_type": "NS", "source_domain": domain},
                    source_transform=self.id,
                )
                entities.append(ns_ent)
                edges.append(EdgeSchema(
                    source_entity_id=entity.id,
                    target_entity_id=ns_ent.id,
                    label="nameserver",
                ))

        # Store full WHOIS data in the original entity's metadata via a synthetic entity
        whois_ent = EntitySchema(
            type=EntityType.organization,
            value=f"WHOIS: {domain}",
            metadata=whois_meta,
            source_transform=self.id,
        )
        entities.append(whois_ent)
        edges.append(EdgeSchema(
            source_entity_id=entity.id,
            target_entity_id=whois_ent.id,
            label="WHOIS data",
            style={"strokeDasharray": "5 5"},
        ))

        return TransformResult(
            transform_id=self.id,
            source_entity_id=entity.id,
            entities=entities,
            edges=edges,
        )
