"""
Reverse DNS Transform
IP → Domain(s) via PTR record lookup
"""
import asyncio
import socket
from app.transforms.base_transform import BaseTransform
from app.schemas.transforms import (
    EntitySchema, EntityType, TransformResult, EdgeSchema,
)


class ReverseDNSTransform(BaseTransform):
    id = "reverse_dns"
    name = "Reverse DNS"
    description = "Resolve an IP address to its hostnames via PTR records"
    input_types = [EntityType.ip]
    icon = "🔄"

    async def run(self, entity: EntitySchema) -> TransformResult:
        ip = entity.value.strip()
        entities: list[EntitySchema] = []
        edges: list[EdgeSchema] = []

        loop = asyncio.get_running_loop()

        try:
            # gethostbyaddr returns (hostname, aliaslist, ipaddrlist)
            result = await loop.run_in_executor(
                None, socket.gethostbyaddr, ip
            )
            hostname = result[0]
            aliases = result[1] if result[1] else []

            # Primary hostname
            ent = EntitySchema(
                type=EntityType.domain,
                value=hostname,
                metadata={"source_ip": ip, "record_type": "PTR"},
                source_transform=self.id,
            )
            entities.append(ent)
            edges.append(EdgeSchema(
                source_entity_id=entity.id,
                target_entity_id=ent.id,
                label="PTR",
            ))

            # Aliases
            for alias in aliases[:5]:
                alias_ent = EntitySchema(
                    type=EntityType.domain,
                    value=alias,
                    metadata={"source_ip": ip, "record_type": "PTR alias"},
                    source_transform=self.id,
                )
                entities.append(alias_ent)
                edges.append(EdgeSchema(
                    source_entity_id=entity.id,
                    target_entity_id=alias_ent.id,
                    label="PTR alias",
                ))

        except socket.herror:
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=[f"No PTR record found for {ip}"],
            )

        return TransformResult(
            transform_id=self.id,
            source_entity_id=entity.id,
            entities=entities,
            edges=edges,
        )
