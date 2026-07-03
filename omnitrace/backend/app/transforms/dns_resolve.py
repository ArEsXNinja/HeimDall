"""
DNS Resolve Transform
Domain → IP addresses (A, AAAA, MX, NS, CNAME records)
"""
import asyncio
import socket
import dns.resolver
from app.transforms.base_transform import BaseTransform
from app.schemas.transforms import (
    EntitySchema, EntityType, TransformResult, EdgeSchema,
)


class DNSResolveTransform(BaseTransform):
    id = "dns_resolve"
    name = "DNS Resolve"
    description = "Resolve a domain to IP addresses, MX, NS, and CNAME records"
    input_types = [EntityType.domain]
    icon = "🌐"

    async def run(self, entity: EntitySchema) -> TransformResult:
        domain = entity.value.strip().lower()
        entities: list[EntitySchema] = []
        edges: list[EdgeSchema] = []
        errors: list[str] = []

        loop = asyncio.get_running_loop()

        # ── A records ───────────────────────────────────────────────────
        try:
            a_records = await loop.run_in_executor(
                None, lambda: dns.resolver.resolve(domain, "A")
            )
            for rr in a_records:
                ip = str(rr)
                ent = EntitySchema(
                    type=EntityType.ip,
                    value=ip,
                    metadata={"record_type": "A", "domain": domain},
                    source_transform=self.id,
                )
                entities.append(ent)
                edges.append(EdgeSchema(
                    source_entity_id=entity.id,
                    target_entity_id=ent.id,
                    label="A record",
                ))
        except Exception as e:
            errors.append(f"A record lookup failed: {e}")

        # ── MX records ──────────────────────────────────────────────────
        try:
            mx_records = await loop.run_in_executor(
                None, lambda: dns.resolver.resolve(domain, "MX")
            )
            for rr in mx_records:
                mx_host = str(rr.exchange).rstrip(".")
                ent = EntitySchema(
                    type=EntityType.domain,
                    value=mx_host,
                    metadata={"record_type": "MX", "priority": rr.preference},
                    source_transform=self.id,
                )
                entities.append(ent)
                edges.append(EdgeSchema(
                    source_entity_id=entity.id,
                    target_entity_id=ent.id,
                    label=f"MX (pri {rr.preference})",
                ))
        except Exception:
            pass  # MX is optional

        # ── NS records ──────────────────────────────────────────────────
        try:
            ns_records = await loop.run_in_executor(
                None, lambda: dns.resolver.resolve(domain, "NS")
            )
            for rr in ns_records:
                ns_host = str(rr).rstrip(".")
                ent = EntitySchema(
                    type=EntityType.domain,
                    value=ns_host,
                    metadata={"record_type": "NS"},
                    source_transform=self.id,
                )
                entities.append(ent)
                edges.append(EdgeSchema(
                    source_entity_id=entity.id,
                    target_entity_id=ent.id,
                    label="NS",
                ))
        except Exception:
            pass

        # ── CNAME records ───────────────────────────────────────────────
        try:
            cname_records = await loop.run_in_executor(
                None, lambda: dns.resolver.resolve(domain, "CNAME")
            )
            for rr in cname_records:
                cname = str(rr).rstrip(".")
                ent = EntitySchema(
                    type=EntityType.domain,
                    value=cname,
                    metadata={"record_type": "CNAME"},
                    source_transform=self.id,
                )
                entities.append(ent)
                edges.append(EdgeSchema(
                    source_entity_id=entity.id,
                    target_entity_id=ent.id,
                    label="CNAME",
                ))
        except Exception:
            pass

        return TransformResult(
            transform_id=self.id,
            source_entity_id=entity.id,
            entities=entities,
            edges=edges,
            errors=errors,
        )
