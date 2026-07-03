from app.modules.base import BaseModule, Finding, Entity
from typing import Any
import dns.resolver
import asyncio

class DNSTwistPlugin(BaseModule):
    name = "dnstwist"
    description = "Detects active typosquatting domains (lookalikes)."
    category = "security"
    version = "1.0.0"

    def _generate_typos(self, domain: str) -> list[str]:
        """Generate simple homoglyphs and typos for a domain."""
        parts = domain.split(".")
        if len(parts) < 2:
            return []
            
        base = parts[0]
        tld = ".".join(parts[1:])
        typos = set()
        
        # Omission
        for i in range(len(base)):
            typos.add(base[:i] + base[i+1:] + "." + tld)
            
        # Homoglyphs (simple subset)
        homoglyphs = {'l': '1', '1': 'l', 'o': '0', '0': 'o', 'i': '1'}
        for i, char in enumerate(base):
            if char in homoglyphs:
                typos.add(base[:i] + homoglyphs[char] + base[i+1:] + "." + tld)
                
        # Filter out empty and original
        typos = {t for t in typos if t and t != domain}
        return list(typos)[:15] # Cap at 15 to avoid massive DNS spam

    async def _check_domain(self, domain: str) -> str | None:
        try:
            loop = asyncio.get_event_loop()
            res = await loop.run_in_executor(None, dns.resolver.resolve, domain, 'A')
            return res[0].to_text()
        except Exception:
            return None

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        target = query.get("domain")
        if not target:
            return []
            
        findings = []
        try:
            typos = self._generate_typos(target)
            if not typos:
                return []
                
            active_typos = {}
            # Run DNS checks concurrently
            tasks = [self._check_domain(t) for t in typos]
            results = await asyncio.gather(*tasks)
            
            for typo, ip in zip(typos, results):
                if ip:
                    active_typos[typo] = ip
                    
            if active_typos:
                findings.append(Finding(
                    source="DNS Typo Resolution",
                    category="security",
                    module=self.name,
                    data={
                        "active_typo_domains": active_typos
                    },
                    confidence=0.8
                ))
        except Exception:
            pass
            
        return findings

    def extract_entities(self, findings: list[Finding]) -> list[Entity]:
        entities = []
        for f in findings:
            typos = f.data.get("active_typo_domains", {})
            for domain, ip in typos.items():
                entities.append(Entity(
                    type="domain",
                    value=domain,
                    source_module=self.name,
                    context="Active Typosquatting Domain"
                ))
                entities.append(Entity(
                    type="ip",
                    value=ip,
                    source_module=self.name,
                    context="Typosquatting Domain IP"
                ))
        return entities
