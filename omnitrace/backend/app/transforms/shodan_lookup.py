"""
Shodan Lookup Transform
IP → open ports, services, vulnerabilities
"""
from app.transforms.base_transform import BaseTransform
from app.schemas.transforms import (
    EntitySchema, EntityType, TransformResult, EdgeSchema,
)
from app.utils.http_client import fetch_json
from app.config import settings


class ShodanLookupTransform(BaseTransform):
    id = "shodan_lookup"
    name = "Shodan Scan"
    description = "Look up open ports, services, and vulnerabilities for an IP"
    input_types = [EntityType.ip]
    icon = "🛡️"

    async def run(self, entity: EntitySchema) -> TransformResult:
        ip = entity.value.strip()
        entities: list[EntitySchema] = []
        edges: list[EdgeSchema] = []

        if not settings.SHODAN_API_KEY:
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=["SHODAN_API_KEY not configured"],
            )

        data = await fetch_json(
            f"https://api.shodan.io/shodan/host/{ip}?key={settings.SHODAN_API_KEY}"
        )

        if not data or "error" in data:
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=[data.get("error", "Shodan returned no data") if data else "No response from Shodan"],
            )

        ports = data.get("ports", [])
        vulns = data.get("vulns", [])
        os_info = data.get("os")
        hostnames = data.get("hostnames", [])

        # Create a platform entity summarizing the Shodan findings
        platform_ent = EntitySchema(
            type=EntityType.platform,
            value=f"Shodan: {ip}",
            metadata={
                "ports": ports,
                "vulns": vulns,
                "os": os_info,
                "isp": data.get("isp"),
                "org": data.get("org"),
                "country": data.get("country_name"),
            },
            source_transform=self.id,
        )
        entities.append(platform_ent)
        edges.append(EdgeSchema(
            source_entity_id=entity.id,
            target_entity_id=platform_ent.id,
            label=f"{len(ports)} ports",
            animated=len(vulns) > 0,
        ))

        # Create domain entities for discovered hostnames
        for hostname in hostnames[:10]:
            host_ent = EntitySchema(
                type=EntityType.domain,
                value=hostname,
                metadata={"source_ip": ip, "source": "shodan"},
                source_transform=self.id,
            )
            entities.append(host_ent)
            edges.append(EdgeSchema(
                source_entity_id=entity.id,
                target_entity_id=host_ent.id,
                label="hostname",
            ))

        return TransformResult(
            transform_id=self.id,
            source_entity_id=entity.id,
            entities=entities,
            edges=edges,
        )
