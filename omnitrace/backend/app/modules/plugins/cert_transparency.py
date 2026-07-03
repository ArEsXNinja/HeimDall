from app.modules.base import BaseModule, Finding, Entity
from typing import Any
import httpx
import traceback

class CertificateTransparencyPlugin(BaseModule):
    name = "certificate_transparency"
    description = "Searches crt.sh for SSL/TLS certificates to find subdomains."
    category = "infrastructure"
    version = "1.0.0"

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        target = query.get("domain") or query.get("text")
        if not target:
            return []
            
        findings = []
        try:
            # Query crt.sh (returns JSON)
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(f"https://crt.sh/?q={target}&output=json")
                if resp.status_code == 200:
                    data = resp.json()
                    
                    # Deduplicate subdomains
                    subdomains = set()
                    for entry in data:
                        names = entry.get("name_value", "").split("\n")
                        for name in names:
                            if target in name and "*" not in name:
                                subdomains.add(name.strip())
                                
                    if subdomains:
                        findings.append(Finding(
                            source="crt.sh",
                            category="infrastructure",
                            module=self.name,
                            data={
                                "subdomains_found": len(subdomains),
                                "subdomains": list(subdomains)[:50] # Cap at 50
                            },
                            confidence=1.0,
                            url=f"https://crt.sh/?q={target}"
                        ))
        except Exception as e:
            pass
            
        return findings

    def extract_entities(self, findings: list[Finding]) -> list[Entity]:
        entities = []
        for f in findings:
            for sub in f.data.get("subdomains", []):
                entities.append(Entity(
                    type="domain",
                    value=sub,
                    source_module=self.name,
                    context="Discovered via Certificate Transparency"
                ))
        return entities
