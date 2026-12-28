"""Automated customer product review sentiment summarizer."""

from typing import Optional

from google.genai import types
from motor.motor_asyncio import AsyncIOMotorDatabase

from .genai_cache import (
    GenAICacheService,
    create_gemini_client,
    get_gemini_model,
    is_rate_limit_error,
)

RATE_LIMIT_FALLBACK = (
    "Sentiment breakdown temporarily unavailable due to capacity."
)
NO_REVIEWS_MESSAGE = "No customer reviews available for this product yet."


class ReviewSummarizerService:
    """Aggregates MongoDB product reviews into a cached sentiment summary."""

    def __init__(self, db: Optional[AsyncIOMotorDatabase], cache: GenAICacheService):
        self.db = db
        self.cache = cache
        self.client = create_gemini_client()
        self.model = get_gemini_model()

    async def summarize_product_reviews(self, product_id: str) -> str:
        """Summarize sentiment, pros, and cons for a product's customer reviews."""
        if self.db is None:
            return NO_REVIEWS_MESSAGE

        cursor = self.db["reviews"].find({"product_id": product_id}).limit(30)
        reviews = await cursor.to_list(length=30)

        if not reviews:
            return NO_REVIEWS_MESSAGE

        review_lines = []
        for r in reviews:
            body = (r.get("comment") or r.get("text") or "").strip()
            rating = r.get("rating")
            if body:
                prefix = f"[{rating}/5] " if rating is not None else ""
                review_lines.append(f"- {prefix}{body}")

        if not review_lines:
            return NO_REVIEWS_MESSAGE

        reviews_text = "\n".join(review_lines)
        cache_key = self.cache.generate_hash(
            "review_summary", {"product_id": product_id, "text": reviews_text}
        )

        cached = await self.cache.get_cached_response(cache_key)
        if cached:
            return cached

        if self.client is None:
            raise ValueError("GEMINI_API_KEY is not set in environment variables.")

        prompt = f"""
Analyze the following customer reviews for product ID '{product_id}' and provide a
concise summary:
1. Overall Sentiment (Positive / Neutral / Negative)
2. Pros / Common Praise
3. Cons / Common Complaints

REVIEWS:
{reviews_text}
"""

        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=types.GenerateContentConfig(temperature=0.3),
            )
            output = (response.text or "").strip()
            await self.cache.set_cached_response(cache_key, output)
            return output
        except Exception as exc:
            if is_rate_limit_error(exc):
                return RATE_LIMIT_FALLBACK
            raise

