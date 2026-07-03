from app.modules.base import BaseModule, Finding, Entity
from typing import Any
import httpx

class WaybackMachinePlugin(BaseModule):
    name = "wayback_machine"
    description = "Searches Internet Archive (Wayback Machine) for historical snapshots."
    category = "infrastructure"
    version = "1.0.0"

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        target = query.get("domain") or query.get("url")
        if not target:
            return []
            
        findings = []
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                # Query CDX API for the last 5 snapshots
                url = f"http://web.archive.org/cdx/search/cdx?url={target}/*&output=json&limit=5&collapse=urlkey"
                resp = await client.get(url)
                
                if resp.status_code == 200:
                    data = resp.json()
                    if len(data) > 1:
                        # Skip the header row
                        snapshots = data[1:]
                        
                        urls_found = []
                        for row in snapshots:
                            timestamp = row[1]
                            original_url = row[2]
                            archive_url = f"https://web.archive.org/web/{timestamp}/{original_url}"
                            urls_found.append({
                                "original": original_url,
                                "archive_url": archive_url,
                                "timestamp": timestamp
                            })
                            
                        findings.append(Finding(
                            source="Wayback Machine",
                            category="infrastructure",
                            module=self.name,
                            data={
                                "snapshots_found": len(urls_found),
                                "latest_snapshots": urls_found
                            },
                            confidence=1.0,
                            url=f"https://web.archive.org/web/*/{target}/*"
                        ))
        except Exception:
            pass
            
        return findings

    def extract_entities(self, findings: list[Finding]) -> list[Entity]:
        return []
