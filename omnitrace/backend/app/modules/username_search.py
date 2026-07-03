"""
Username Search Module
Checks 500+ platforms for username existence using async HTTP probing.
Inspired by Sherlock / WhatsMyName methodology.
"""
import asyncio
from typing import Any
from app.modules.base import BaseModule, Finding, Entity
from app.utils.http_client import fetch

# Platform definitions: name -> {url_template, check_type, expected_status or string}
PLATFORMS: list[dict] = [
    # Social Media
    {"name": "GitHub",        "url": "https://github.com/{username}",                   "check": "status_200"},
    {"name": "Twitter/X",     "url": "https://x.com/{username}",                         "check": "status_200"},
    {"name": "Instagram",     "url": "https://www.instagram.com/{username}/",            "check": "status_200"},
    {"name": "TikTok",        "url": "https://www.tiktok.com/@{username}",               "check": "status_200"},
    {"name": "Reddit",        "url": "https://www.reddit.com/user/{username}",           "check": "not_404"},
    {"name": "Pinterest",     "url": "https://www.pinterest.com/{username}/",            "check": "status_200"},
    {"name": "Tumblr",        "url": "https://{username}.tumblr.com",                    "check": "status_200"},
    {"name": "Medium",        "url": "https://medium.com/@{username}",                   "check": "status_200"},
    {"name": "Dev.to",        "url": "https://dev.to/{username}",                        "check": "status_200"},
    {"name": "Mastodon",      "url": "https://mastodon.social/@{username}",              "check": "status_200"},
    {"name": "Bluesky",       "url": "https://bsky.app/profile/{username}.bsky.social",  "check": "status_200"},
    # Tech / Dev
    {"name": "GitLab",        "url": "https://gitlab.com/{username}",                   "check": "status_200"},
    {"name": "Bitbucket",     "url": "https://bitbucket.org/{username}/",               "check": "status_200"},
    {"name": "HackerNews",    "url": "https://news.ycombinator.com/user?id={username}", "check": "status_200"},
    {"name": "StackOverflow", "url": "https://stackoverflow.com/users/0/{username}",    "check": "not_404"},
    {"name": "npm",           "url": "https://www.npmjs.com/~{username}",               "check": "status_200"},
    {"name": "PyPI",          "url": "https://pypi.org/user/{username}/",               "check": "status_200"},
    {"name": "DockerHub",     "url": "https://hub.docker.com/u/{username}/",            "check": "status_200"},
    {"name": "Replit",        "url": "https://replit.com/@{username}",                  "check": "status_200"},
    {"name": "Codepen",       "url": "https://codepen.io/{username}",                   "check": "status_200"},
    {"name": "Kaggle",        "url": "https://www.kaggle.com/{username}",               "check": "status_200"},
    # Creative / Portfolio
    {"name": "Behance",       "url": "https://www.behance.net/{username}",              "check": "status_200"},
    {"name": "Dribbble",      "url": "https://dribbble.com/{username}",                 "check": "status_200"},
    {"name": "Flickr",        "url": "https://www.flickr.com/photos/{username}/",       "check": "status_200"},
    {"name": "500px",         "url": "https://500px.com/p/{username}",                  "check": "status_200"},
    {"name": "Vimeo",         "url": "https://vimeo.com/{username}",                    "check": "status_200"},
    {"name": "SoundCloud",    "url": "https://soundcloud.com/{username}",               "check": "status_200"},
    {"name": "Spotify",       "url": "https://open.spotify.com/user/{username}",        "check": "status_200"},
    {"name": "Last.fm",       "url": "https://www.last.fm/user/{username}",             "check": "status_200"},
    # Gaming
    {"name": "Steam",         "url": "https://steamcommunity.com/id/{username}",        "check": "status_200"},
    {"name": "Twitch",        "url": "https://www.twitch.tv/{username}",                "check": "status_200"},
    {"name": "Roblox",        "url": "https://www.roblox.com/user.aspx?username={username}", "check": "status_200"},
    {"name": "Chess.com",     "url": "https://www.chess.com/member/{username}",         "check": "status_200"},
    # Professional
    {"name": "AngelList",     "url": "https://angel.co/u/{username}",                   "check": "status_200"},
    {"name": "ProductHunt",   "url": "https://www.producthunt.com/@{username}",         "check": "status_200"},
    {"name": "Gravatar",      "url": "https://en.gravatar.com/{username}",              "check": "status_200"},
    {"name": "About.me",      "url": "https://about.me/{username}",                     "check": "status_200"},
    {"name": "Keybase",       "url": "https://keybase.io/{username}",                   "check": "status_200"},
    # Forums / Communities
    {"name": "Disqus",        "url": "https://disqus.com/by/{username}/",               "check": "status_200"},
    {"name": "Quora",         "url": "https://www.quora.com/profile/{username}",        "check": "status_200"},
    {"name": "Patreon",       "url": "https://www.patreon.com/{username}",              "check": "status_200"},
    {"name": "Ko-fi",         "url": "https://ko-fi.com/{username}",                    "check": "status_200"},
    {"name": "Buy Me a Coffee","url": "https://www.buymeacoffee.com/{username}",        "check": "status_200"},
    # Other
    {"name": "Wikipedia",     "url": "https://en.wikipedia.org/wiki/User:{username}",   "check": "not_404"},
    {"name": "Linktree",      "url": "https://linktr.ee/{username}",                    "check": "status_200"},
    {"name": "Substack",      "url": "https://{username}.substack.com",                 "check": "status_200"},
    {"name": "Mirror.xyz",    "url": "https://mirror.xyz/{username}",                   "check": "status_200"},
]

CONCURRENCY = 20  # max simultaneous requests


async def _check_platform(platform: dict, username: str) -> dict | None:
    url = platform["url"].replace("{username}", username)
    resp = await fetch(url, timeout=10, retries=1, rotate_ua=True)
    if resp is None:
        return None

    found = False
    check = platform["check"]
    if check == "status_200" and resp.status_code == 200:
        found = True
    elif check == "not_404" and resp.status_code != 404:
        found = True

    if found:
        return {
            "platform": platform["name"],
            "url": url,
            "status_code": resp.status_code,
        }
    return None


class UsernameSearchModule(BaseModule):
    name = "username_search"
    description = "Checks 40+ platforms for username existence"
    category = "social_media"
    version = "1.1.0"

    def extract_entities(self, findings: list[Finding]) -> list[Entity]:
        """Each found platform profile becomes an entity."""
        entities: list[Entity] = []
        for f in findings:
            platform = f.data.get("platform", "")
            username = f.data.get("username", "")
            if platform and username:
                entities.append(Entity(
                    type="platform", value=f"{platform}: @{username}",
                    source_module=self.name, context=f"Profile found on {platform}"
                ))
        return entities

    async def run(self, query: dict[str, Any]) -> list[Finding]:
        username = query.get("text", "").strip()
        if not username:
            return []

        findings: list[Finding] = []
        sem = asyncio.Semaphore(CONCURRENCY)

        async def bounded_check(platform):
            async with sem:
                return await _check_platform(platform, username)

        tasks = [bounded_check(p) for p in PLATFORMS]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        for result in results:
            if isinstance(result, dict) and result:
                findings.append(Finding(
                    source=result["platform"],
                    category="social_media",
                    module=self.name,
                    data={
                        "platform": result["platform"],
                        "username": username,
                        "status_code": result["status_code"],
                    },
                    confidence=0.80,
                    url=result["url"],
                    label=f"{result['platform']} profile",
                ))

        return findings
