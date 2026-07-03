"""
Person Search Module
Uses Google Custom Search API to run advanced dorks for a person's name.
"""
from typing import Any
import urllib.parse
from app.modules.base import BaseModule, Finding
from app.utils.http_client import fetch_json
from app.config import settings

class PersonSearchModule(BaseModule):
    name = "person_search"
    description = "Searches for a person's name using Google Custom Search and dorks."
    category = "person"

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        name = query.get("name") or query.get("text", "")
        name = name.strip()
        if not name or len(name) < 3:
            return []

        findings: list[Finding] = []

        if settings.GOOGLE_CSE_API_KEY and settings.GOOGLE_CSE_ID:
            # We construct a dork to find the name on specific sites (LinkedIn, Facebook, etc)
            # or just exact match in quotes.
            dork = f'"{name}" (site:linkedin.com OR site:facebook.com OR site:twitter.com OR site:instagram.com)'
            url = "https://www.googleapis.com/customsearch/v1"
            params = {
                "key": settings.GOOGLE_CSE_API_KEY,
                "cx": settings.GOOGLE_CSE_ID,
                "q": dork,
                "num": 5
            }
            data = await fetch_json(url, params=params)
            
            if data and "items" in data:
                for item in data["items"]:
                    findings.append(Finding(
                        source="Google Custom Search",
                        category="person",
                        module=self.name,
                        data={
                            "title": item.get("title"),
                            "snippet": item.get("snippet"),
                            "link": item.get("link")
                        },
                        confidence=0.8,
                        url=item.get("link"),
                        label=item.get("title")[:30] + "..."
                    ))
        else:
            # If no API key, we generate direct Google Search URLs for the user to click
            dork_encoded = urllib.parse.quote(f'"{name}"')
            findings.append(Finding(
                source="Google Dork Generator",
                category="person",
                module=self.name,
                data={"dork": f'"{name}"'},
                confidence=1.0,
                url=f"https://www.google.com/search?q={dork_encoded}",
                label="Search on Google"
            ))

        return findings
