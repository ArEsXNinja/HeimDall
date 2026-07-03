"""
Domain and IP Reconnaissance Module
Uses dnspython, whois, and Shodan/VirusTotal APIs.
"""
import asyncio
import socket
import whois
import dns.resolver
from typing import Any
from app.modules.base import BaseModule, Finding, Entity
from app.utils.http_client import fetch_json
from app.config import settings

class DomainIpReconModule(BaseModule):
    name = "domain_ip_recon"
    description = "WHOIS, DNS records, Shodan, and VirusTotal lookup"
    category = "infrastructure"
    version = "1.1.0"
    requires_api_key = True

    def extract_entities(self, findings: list[Finding]) -> list[Entity]:
        """Extract IPs and domains from findings."""
        entities: list[Entity] = []
        seen: set[str] = set()
        for f in findings:
            # DNS A record -> IP
            if f.data.get("type") == "A":
                ip = f.data.get("value", "")
                if ip and ip not in seen:
                    seen.add(ip)
                    entities.append(Entity(type="ip", value=ip, source_module=self.name, context="DNS A record"))
            # Geo data
            if f.source == "ipinfo.io":
                org = f.data.get("org", "")
                loc = f"{f.data.get('city', '')}, {f.data.get('country', '')}"
                if org and org not in seen:
                    seen.add(org)
                    entities.append(Entity(type="domain", value=org, source_module=self.name, context=f"ISP/Org at {loc}"))
            # WHOIS registrar
            if f.source == "WHOIS":
                registrar = f.data.get("registrar", "")
                if registrar and registrar not in seen:
                    seen.add(registrar)
                    entities.append(Entity(type="domain", value=registrar, source_module=self.name, context="Domain registrar"))
        return entities

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        target = query.get("domain") or query.get("ip") or query.get("text", "").strip()
        if not target:
            return []
            
        findings: list[Finding] = []
        is_ip = self._is_ip_address(target)
        
        # 1. Basic Resolution & DNS (if domain)
        if not is_ip:
            try:
                ip_address = socket.gethostbyname(target)
                findings.append(Finding(
                    source="DNS",
                    category="infrastructure",
                    module=self.name,
                    data={"type": "A", "value": ip_address},
                    confidence=1.0,
                    label=f"Resolves to: {ip_address}"
                ))
                
                # Fetch MX records
                try:
                    mx_records = dns.resolver.resolve(target, 'MX')
                    mx_list = [str(r.exchange) for r in mx_records]
                    if mx_list:
                         findings.append(Finding(
                            source="DNS",
                            category="infrastructure",
                            module=self.name,
                            data={"type": "MX", "records": mx_list},
                            confidence=1.0,
                            label="MX Records found"
                        ))
                except Exception:
                    pass
            except socket.gaierror:
                return [Finding(
                    source="DNS",
                    category="infrastructure",
                    module=self.name,
                    data={"error": "Could not resolve hostname"},
                    confidence=1.0,
                    label="Unresolvable"
                )]
        else:
            ip_address = target

        # 2. WHOIS
        try:
            # Run whois in a thread since it's blocking
            loop = asyncio.get_running_loop()
            w = await loop.run_in_executor(None, whois.whois, target)
            if w.domain_name:
                findings.append(Finding(
                    source="WHOIS",
                    category="infrastructure",
                    module=self.name,
                    data={
                        "registrar": w.registrar,
                        "creation_date": w.creation_date,
                        "expiration_date": w.expiration_date,
                        "name_servers": w.name_servers
                    },
                    confidence=1.0,
                    label=f"Registrar: {w.registrar}"
                ))
        except Exception:
            pass

        # 3. IP Geolocation (ipinfo.io)
        ipinfo_url = f"https://ipinfo.io/{ip_address}/json"
        if settings.IPINFO_TOKEN:
            ipinfo_url += f"?token={settings.IPINFO_TOKEN}"
        
        geo_data = await fetch_json(ipinfo_url)
        if geo_data and "error" not in geo_data:
            findings.append(Finding(
                source="ipinfo.io",
                category="infrastructure",
                module=self.name,
                data={
                    "city": geo_data.get("city"),
                    "region": geo_data.get("region"),
                    "country": geo_data.get("country"),
                    "loc": geo_data.get("loc"),
                    "org": geo_data.get("org")
                },
                confidence=1.0,
                label=f"Location: {geo_data.get('city')}, {geo_data.get('country')}"
            ))

        # 4. Shodan
        if settings.SHODAN_API_KEY and is_ip:
            shodan_data = await fetch_json(
                f"https://api.shodan.io/shodan/host/{ip_address}?key={settings.SHODAN_API_KEY}"
            )
            if shodan_data and "error" not in shodan_data:
                 findings.append(Finding(
                    source="Shodan",
                    category="infrastructure",
                    module=self.name,
                    data={
                        "os": shodan_data.get("os"),
                        "ports": shodan_data.get("ports", []),
                        "vulns": shodan_data.get("vulns", [])
                    },
                    confidence=0.9,
                    url=f"https://www.shodan.io/host/{ip_address}",
                    label=f"Open Ports: {len(shodan_data.get('ports', []))}"
                ))

        # 5. VirusTotal
        if settings.VIRUSTOTAL_API_KEY:
            vt_url = f"https://www.virustotal.com/api/v3/ip_addresses/{ip_address}" if is_ip else f"https://www.virustotal.com/api/v3/domains/{target}"
            vt_data = await fetch_json(
                vt_url,
                headers={"x-apikey": settings.VIRUSTOTAL_API_KEY}
            )
            if vt_data and "data" in vt_data:
                stats = vt_data["data"]["attributes"]["last_analysis_stats"]
                malicious = stats.get("malicious", 0)
                findings.append(Finding(
                    source="VirusTotal",
                    category="security",
                    module=self.name,
                    data={"stats": stats},
                    confidence=0.95,
                    url=f"https://www.virustotal.com/gui/{'ip-address' if is_ip else 'domain'}/{target}",
                    label=f"VT Malicious: {malicious}"
                ))

        return findings

    def _is_ip_address(self, target: str) -> bool:
        try:
            socket.inet_aton(target)
            return True
        except socket.error:
            return False
