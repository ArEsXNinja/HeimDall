"""
Email Intelligence Module
- Format validation
- Domain MX check
- HaveIBeenPwned breach lookup
- Hunter.io lookup
- Gravatar avatar detection
- Disposable email detection
"""
import re
import hashlib
from typing import Any
from app.modules.base import BaseModule, Finding, Entity
from app.utils.http_client import fetch, fetch_json
from app.config import settings

DISPOSABLE_DOMAINS = {
    "mailinator.com", "guerrillamail.com", "10minutemail.com", "throwaway.email",
    "tempmail.com", "yopmail.com", "maildrop.cc", "sharklasers.com", "guerrillamailblock.com",
    "grr.la", "guerrillamail.info", "spam4.me", "trashmail.com", "trashmail.me",
    "dispostable.com", "fakemail.net", "mailnull.com", "spam.la",
}


def _validate_email_format(email: str) -> bool:
    pattern = r'^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$'
    return bool(re.match(pattern, email))


def _md5(s: str) -> str:
    return hashlib.md5(s.lower().strip().encode()).hexdigest()


class EmailIntelModule(BaseModule):
    name = "email_intel"
    description = "Email breach checking, validation, and account discovery"
    category = "email"
    version = "1.1.0"
    requires_api_key = True  # HIBP and Hunter are key-gated

    def extract_entities(self, findings: list[Finding]) -> list[Entity]:
        """Extract email, domain, and breach entities from findings."""
        entities: list[Entity] = []
        seen: set[str] = set()
        for f in findings:
            # Extract email entity
            email = f.data.get("email")
            if email and email not in seen:
                seen.add(email)
                entities.append(Entity(type="email", value=email, source_module=self.name, context="Target email"))
            # Extract domain entity
            domain = f.data.get("domain")
            if domain and domain not in seen:
                seen.add(domain)
                entities.append(Entity(type="domain", value=domain, source_module=self.name, context=f"Domain from {email}"))
            # Extract breach entities
            breach_name = f.data.get("breach_name")
            if breach_name and breach_name not in seen:
                seen.add(breach_name)
                entities.append(Entity(
                    type="breach", value=breach_name, source_module=self.name,
                    context=f"Breach date: {f.data.get('breach_date', 'unknown')}"
                ))
        return entities

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        email = query.get("email") or query.get("text", "")
        email = email.strip().lower()
        findings: list[Finding] = []

        # ── Validation ──────────────────────────────────────────────────────
        if not _validate_email_format(email):
            return [Finding(
                source="Validator",
                category="email",
                module=self.name,
                data={"email": email, "valid": False},
                confidence=1.0,
                label="Invalid email format",
            )]

        domain = email.split("@")[1]
        is_disposable = domain in DISPOSABLE_DOMAINS

        findings.append(Finding(
            source="EmailValidator",
            category="email",
            module=self.name,
            data={"email": email, "domain": domain, "valid": True, "disposable": is_disposable},
            confidence=1.0,
            label="Disposable email" if is_disposable else "Valid email",
        ))

        # ── Gravatar ────────────────────────────────────────────────────────
        md5_hash = _md5(email)
        gravatar_url = f"https://www.gravatar.com/avatar/{md5_hash}?d=404"
        resp = await fetch(gravatar_url, retries=1)
        if resp and resp.status_code == 200:
            findings.append(Finding(
                source="Gravatar",
                category="email",
                module=self.name,
                data={"email": email, "avatar_hash": md5_hash},
                confidence=0.90,
                url=f"https://www.gravatar.com/{md5_hash}",
                label="Gravatar profile found",
            ))

        # ── HaveIBeenPwned ──────────────────────────────────────────────────
        if settings.HIBP_API_KEY:
            data = await fetch_json(
                f"https://haveibeenpwned.com/api/v3/breachedaccount/{email}?truncateResponse=false",
                headers={
                    "hibp-api-key": settings.HIBP_API_KEY,
                    "User-Agent": "HeimDall-OSINT",
                },
                retries=2,
            )
            if data and isinstance(data, list):
                for breach in data:
                    findings.append(Finding(
                        source="HaveIBeenPwned",
                        category="breach",
                        module=self.name,
                        data={
                            "breach_name": breach.get("Name"),
                            "breach_date": breach.get("BreachDate"),
                            "data_classes": breach.get("DataClasses", []),
                            "pwn_count": breach.get("PwnCount"),
                        },
                        confidence=0.99,
                        url=f"https://haveibeenpwned.com/account/{email}",
                        label=f"Breach: {breach.get('Name')}",
                    ))
        else:
            findings.append(Finding(
                source="HaveIBeenPwned",
                category="breach",
                module=self.name,
                data={"note": "HIBP_API_KEY not configured"},
                confidence=0.0,
                url="https://haveibeenpwned.com",
                label="HIBP not configured",
            ))

        # ── Hunter.io ────────────────────────────────────────────────────────
        if settings.HUNTER_API_KEY:
            data = await fetch_json(
                "https://api.hunter.io/v2/email-verifier",
                params={"email": email, "api_key": settings.HUNTER_API_KEY},
            )
            if data and "data" in data:
                d = data["data"]
                findings.append(Finding(
                    source="Hunter.io",
                    category="email",
                    module=self.name,
                    data={
                        "status": d.get("status"),
                        "score": d.get("score"),
                        "mx_records": d.get("mx_records"),
                        "smtp_server": d.get("smtp_server"),
                    },
                    confidence=0.85,
                    url=f"https://hunter.io/email-verifier/{email}",
                    label=f"Hunter: {d.get('status', 'unknown')}",
                ))

        return findings
