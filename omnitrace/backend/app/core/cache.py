"""
In-memory cache with optional Redis backend.
Falls back to a TTLCache (cachetools) if Redis is not configured.
"""
import json
import hashlib
from typing import Any
from cachetools import TTLCache
from app.config import settings

# In-memory fallback (1000 items, 10 min TTL)
_memory_cache: TTLCache = TTLCache(maxsize=1000, ttl=600)

_redis_client = None


def _get_redis():
    global _redis_client
    if _redis_client is None and settings.REDIS_URL:
        try:
            import redis
            _redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)
            _redis_client.ping()
        except Exception:
            _redis_client = None
    return _redis_client


def _make_key(key: str) -> str:
    return "omnitrace:" + hashlib.sha256(key.encode()).hexdigest()[:16] + ":" + key[:64]


def cache_get(key: str) -> Any | None:
    r = _get_redis()
    if r:
        try:
            val = r.get(_make_key(key))
            return json.loads(val) if val else None
        except Exception:
            pass
    return _memory_cache.get(key)


def cache_set(key: str, value: Any, ttl: int = 600) -> None:
    r = _get_redis()
    if r:
        try:
            r.setex(_make_key(key), ttl, json.dumps(value, default=str))
            return
        except Exception:
            pass
    _memory_cache[key] = value


def cache_delete(key: str) -> None:
    r = _get_redis()
    if r:
        try:
            r.delete(_make_key(key))
        except Exception:
            pass
    _memory_cache.pop(key, None)


def cache_clear() -> None:
    _memory_cache.clear()
