from app.modules.base import BaseModule, Finding, Entity
from typing import Any
import httpx

class URLScanPlugin(BaseModule):
    name = "urlscan"
    description = "Checks urlscan.io for previous scans of a domain."
    category = "security"
    version = "1.0.0"

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        target = query.get("domain")
        if not target:
            return []
            
        findings = []
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                url = f"https://urlscan.io/api/v1/search/?q=domain:{target}"
                resp = await client.get(url)
                
                if resp.status_code == 200:
                    data = resp.json()
                    results = data.get("results", [])
                    
                    if results:
                        latest = results[0]
                        findings.append(Finding(
                            source="urlscan.io",
                            category="security",
                            module=self.name,
                            data={
                                "total_scans": data.get("total", len(results)),
                                "latest_scan_id": latest.get("task", {}).get("uuid"),
                                "latest_scan_time": latest.get("task", {}).get("time"),
                                "screenshot": latest.get("screenshot")
                            },
                            confidence=1.0,
                            url=latest.get("result")
                        ))
        except Exception:
            pass
            
        return findings

    def extract_entities(self, findings: list[Finding]) -> list[Entity]:
        return []
