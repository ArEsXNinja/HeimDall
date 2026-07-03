"""
Phone Intelligence Module
Uses phonenumbers library for offline validation & parsing,
and NumVerify (if API key is present) for carrier/line-type lookup.
"""
import phonenumbers
from phonenumbers import geocoder, carrier, timezone
from typing import Any
from app.modules.base import BaseModule, Finding
from app.utils.http_client import fetch_json
from app.config import settings

class PhoneIntelModule(BaseModule):
    name = "phone_intel"
    description = "Phone number validation, geolocation, and carrier lookup"
    category = "phone"

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        phone_raw = query.get("phone") or query.get("text", "")
        if not phone_raw:
            return []

        # Ensure it has a '+' for parsing if not present
        if not phone_raw.startswith("+"):
            phone_raw = "+" + phone_raw

        findings: list[Finding] = []

        try:
            parsed = phonenumbers.parse(phone_raw)
            if not phonenumbers.is_valid_number(parsed):
                return [Finding(
                    source="OfflineParsing",
                    category="phone",
                    module=self.name,
                    data={"phone": phone_raw, "valid": False},
                    confidence=1.0,
                    label="Invalid phone number"
                )]

            # Offline intelligence
            country = geocoder.country_name_for_number(parsed, "en")
            location = geocoder.description_for_number(parsed, "en")
            carrier_name = carrier.name_for_number(parsed, "en")
            time_zones = timezone.time_zones_for_number(parsed)

            findings.append(Finding(
                source="OfflineParsing",
                category="phone",
                module=self.name,
                data={
                    "formatted": phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.INTERNATIONAL),
                    "country": country,
                    "location": location,
                    "carrier": carrier_name,
                    "timezones": list(time_zones),
                    "valid": True
                },
                confidence=1.0,
                label=f"Phone ({country})"
            ))

            # Online NumVerify lookup
            if settings.NUMVERIFY_API_KEY:
                # NumVerify expects number without '+'
                clean_num = phone_raw.replace("+", "")
                data = await fetch_json(
                    "http://apilayer.net/api/validate",
                    params={"access_key": settings.NUMVERIFY_API_KEY, "number": clean_num}
                )
                if data and data.get("valid"):
                    findings.append(Finding(
                        source="NumVerify",
                        category="phone",
                        module=self.name,
                        data={
                            "line_type": data.get("line_type"),  # mobile, landline, etc.
                            "carrier": data.get("carrier"),
                            "location": data.get("location"),
                        },
                        confidence=0.9,
                        label=f"Line type: {data.get('line_type')}"
                    ))
            else:
                 findings.append(Finding(
                    source="NumVerify",
                    category="phone",
                    module=self.name,
                    data={"note": "NUMVERIFY_API_KEY not configured"},
                    confidence=0.0,
                    label="NumVerify not configured"
                ))

        except phonenumbers.NumberParseException:
             pass

        return findings
