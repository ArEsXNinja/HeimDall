"""
IP Geolocation Transform
IP → geographic location + ISP/organization data via ipinfo.io
"""
from app.transforms.base_transform import BaseTransform
from app.schemas.transforms import (
    EntitySchema, EntityType, TransformResult, EdgeSchema,
)
from app.utils.http_client import fetch_json
from app.config import settings


class IPGeolocationTransform(BaseTransform):
    id = "ip_geolocation"
    name = "IP Geolocation"
    description = "Look up geographic location and ISP for an IP address"
    input_types = [EntityType.ip]
    icon = "📍"

    async def run(self, entity: EntitySchema) -> TransformResult:
        ip = entity.value.strip()
        entities: list[EntitySchema] = []
        edges: list[EdgeSchema] = []

        url = f"https://ipinfo.io/{ip}/json"
        if settings.IPINFO_TOKEN:
            url += f"?token={settings.IPINFO_TOKEN}"

        data = await fetch_json(url)

        if not data or "error" in data:
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=[data.get("error", {}).get("message", "ipinfo.io returned an error") if data else "No response from ipinfo.io"],
            )

        # Create an organization entity for the ISP/org
        org = data.get("org", "")
        if org:
            org_ent = EntitySchema(
                type=EntityType.organization,
                value=org,
                metadata={
                    "ip": ip,
                    "city": data.get("city", ""),
                    "region": data.get("region", ""),
                    "country": data.get("country", ""),
                    "loc": data.get("loc", ""),
                    "timezone": data.get("timezone", ""),
                    "postal": data.get("postal", ""),
                },
                source_transform=self.id,
            )
            entities.append(org_ent)
            edges.append(EdgeSchema(
                source_entity_id=entity.id,
                target_entity_id=org_ent.id,
                label=f"ISP ({data.get('country', '?')})",
            ))

        # If hostname is available, create a domain entity
        hostname = data.get("hostname", "")
        if hostname:
            host_ent = EntitySchema(
                type=EntityType.domain,
                value=hostname,
                metadata={"source_ip": ip},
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
