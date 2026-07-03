from app.modules.base import BaseModule, Finding, Entity
from typing import Any
import whois
import asyncio

class WHOISPlugin(BaseModule):
    name = "whois_lookup"
    description = "Performs WHOIS lookup for domains."
    category = "infrastructure"
    version = "1.0.0"

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        target = query.get("domain")
        if not target:
            return []
            
        findings = []
        try:
            # whois library is blocking, run in executor
            loop = asyncio.get_event_loop()
            w = await loop.run_in_executor(None, whois.whois, target)
            
            if w.domain_name:
                findings.append(Finding(
                    source="WHOIS",
                    category="infrastructure",
                    module=self.name,
                    data={
                        "registrar": w.registrar,
                        "creation_date": str(w.creation_date[0]) if isinstance(w.creation_date, list) else str(w.creation_date),
                        "expiration_date": str(w.expiration_date[0]) if isinstance(w.expiration_date, list) else str(w.expiration_date),
                        "emails": w.emails if isinstance(w.emails, list) else [w.emails] if w.emails else [],
                        "name_servers": w.name_servers
                    },
                    confidence=1.0
                ))
        except Exception:
            pass
            
        return findings

    def extract_entities(self, findings: list[Finding]) -> list[Entity]:
        entities = []
        for f in findings:
            for email in f.data.get("emails", []):
                if email:
                    entities.append(Entity(
                        type="email",
                        value=email,
                        source_module=self.name,
                        context="Domain WHOIS Contact"
                    ))
        return entities
