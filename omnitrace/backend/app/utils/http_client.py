"""
Async HTTP client with User-Agent rotation, retries, and rate limiting.
"""
import asyncio
import random
import httpx
from typing import Any

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
    "Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:124.0) Gecko/20100101 Firefox/124.0",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Mobile/15E148 Safari/604.1",
]


def _random_headers(extra: dict | None = None) -> dict:
    headers = {
        "User-Agent": random.choice(USER_AGENTS),
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate, br",
        "DNT": "1",
    }
    if extra:
        headers.update(extra)
    return headers


async def fetch(
    url: str,
    *,
    method: str = "GET",
    headers: dict | None = None,
    params: dict | None = None,
    json: Any | None = None,
    timeout: float = 15.0,
    retries: int = 3,
    rotate_ua: bool = True,
) -> httpx.Response | None:
    """Async HTTP request with UA rotation and exponential back-off retries."""
    h = _random_headers(headers) if rotate_ua else (headers or {})
    for attempt in range(retries):
        try:
            async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
                resp = await client.request(method, url, headers=h, params=params, json=json)
                return resp
        except (httpx.TimeoutException, httpx.NetworkError) as exc:
            if attempt == retries - 1:
                return None
            await asyncio.sleep(2 ** attempt)
    return None


async def fetch_json(url: str, **kwargs) -> dict | list | None:
    resp = await fetch(url, **kwargs)
    if resp and resp.status_code == 200:
        try:
            return resp.json()
        except Exception:
            return None
    return None
