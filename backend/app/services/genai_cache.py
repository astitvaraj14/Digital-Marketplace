"""SHA-256 MongoDB caching layer, Gemini client helpers, and rate-limit handling."""

import hashlib
import json
import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from google import genai
from motor.motor_asyncio import AsyncIOMotorDatabase

logger = logging.getLogger("smartcart.genai.cache")


def get_gemini_model() -> str:
    """Return configured Gemini model identifier."""
    return os.getenv("GEMINI_MODEL", "gemini-2.5-flash")


def create_gemini_client() -> Optional[genai.Client]:
    """Create a Gemini client if GEMINI_API_KEY is configured, else return None."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return None
    return genai.Client(api_key=api_key)


def is_rate_limit_error(exc: Exception) -> bool:
    """Detect HTTP 429 / Gemini quota exhaustion errors."""
    msg = str(exc).lower()
    return (
        "429" in msg
        or "resource_exhausted" in msg
        or "rate limit" in msg
        or "quota" in msg
    )


class GenAICacheService:
    """MongoDB-backed SHA-256 response cache with configurable TTL."""

    def __init__(self, db: Optional[AsyncIOMotorDatabase]):
        self.db = db
        self.collection = db["ai_cache"] if db is not None else None
        self.ttl_seconds = int(os.getenv("AI_CACHE_TTL_SECONDS", "86400"))

    def generate_hash(self, prompt_type: str, payload: Dict[str, Any]) -> str:
        """Compute a deterministic SHA-256 cache key for a prompt type and payload."""
        serialized = json.dumps(
            {"type": prompt_type, "payload": payload},
            sort_keys=True,
            default=str,
        )
        return hashlib.sha256(serialized.encode("utf-8")).hexdigest()

    async def get_cached_response(self, cache_key: str) -> Optional[str]:
        """Fetch an unexpired cached response, purging expired entries."""
        if self.collection is None:
            return None

        cached = await self.collection.find_one({"cache_key": cache_key})
        if not cached:
            return None

        expires_at = cached.get("expires_at")
        if expires_at is not None:
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at > datetime.now(timezone.utc):
                return cached.get("response")

        await self.collection.delete_one({"cache_key": cache_key})
        return None

    async def set_cached_response(self, cache_key: str, response: str) -> None:
        """Store or refresh a cached response with the configured TTL."""
        if self.collection is None:
            return

        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(seconds=self.ttl_seconds)
        await self.collection.update_one(
            {"cache_key": cache_key},
            {
                "$set": {
                    "cache_key": cache_key,
                    "response": response,
                    "created_at": now,
                    "expires_at": expires_at,
                }
            },
            upsert=True,
        )

