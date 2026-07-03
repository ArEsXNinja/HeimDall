"""
VirusTotal Lookup Transform
IP or Domain → security scan results
"""
from app.transforms.base_transform import BaseTransform
from app.schemas.transforms import (
    EntitySchema, EntityType, TransformResult, EdgeSchema,
)
from app.utils.http_client import fetch_json
from app.config import settings


class VirusTotalLookupTransform(BaseTransform):
    id = "virustotal_lookup"
    name = "VirusTotal Scan"
    description = "Check IP or domain against VirusTotal security vendors"
    input_types = [EntityType.ip, EntityType.domain]
    icon = "🦠"

    async def run(self, entity: EntitySchema) -> TransformResult:
        value = entity.value.strip()
        entities: list[EntitySchema] = []
        edges: list[EdgeSchema] = []

        if not settings.VIRUSTOTAL_API_KEY:
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=["VIRUSTOTAL_API_KEY not configured"],
            )

        # Choose endpoint based on entity type
        if entity.type == EntityType.ip:
            url = f"https://www.virustotal.com/api/v3/ip_addresses/{value}"
            vt_link = f"https://www.virustotal.com/gui/ip-address/{value}"
        else:
            url = f"https://www.virustotal.com/api/v3/domains/{value}"
            vt_link = f"https://www.virustotal.com/gui/domain/{value}"

        data = await fetch_json(
            url,
            headers={"x-apikey": settings.VIRUSTOTAL_API_KEY},
        )

        if not data or "data" not in data:
            return TransformResult(
                transform_id=self.id,
                source_entity_id=entity.id,
                errors=["VirusTotal returned no data"],
            )

        attrs = data["data"].get("attributes", {})
        stats = attrs.get("last_analysis_stats", {})
        malicious = stats.get("malicious", 0)
        suspicious = stats.get("suspicious", 0)
        harmless = stats.get("harmless", 0)
        undetected = stats.get("undetected", 0)

        # Create a platform entity with the VT scan summary
        vt_ent = EntitySchema(
            type=EntityType.platform,
            value=f"VT: {value}",
            metadata={
                "malicious": malicious,
                "suspicious": suspicious,
                "harmless": harmless,
                "undetected": undetected,
                "reputation": attrs.get("reputation"),
                "as_owner": attrs.get("as_owner"),
                "link": vt_link,
            },
            source_transform=self.id,
        )
        entities.append(vt_ent)
        edges.append(EdgeSchema(
            source_entity_id=entity.id,
            target_entity_id=vt_ent.id,
            label=f"VT: {malicious} malicious",
            animated=malicious > 0,
        ))

        return TransformResult(
            transform_id=self.id,
            source_entity_id=entity.id,
            entities=entities,
            edges=edges,
        )
