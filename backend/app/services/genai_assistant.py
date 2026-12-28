"""Anti-hallucination conversational AI shopping assistant grounded in MongoDB."""

from typing import Optional

from google.genai import types

from .genai_cache import (
    GenAICacheService,
    create_gemini_client,
    get_gemini_model,
    is_rate_limit_error,
)
from .genai_retriever import CatalogRetriever

SYSTEM_INSTRUCTION = """
You are SmartCart AI Shopping Assistant. Your goal is to assist customers based
ONLY on the provided live store catalog.

STRICT RULES:
1. Recommend ONLY items explicitly listed in the PROVIDED CATALOG.
2. Do NOT invent, assume, or suggest items, prices, specifications, or stock
   counts not present in the catalog.
3. If no matching item is found in the catalog, state clearly: "I'm sorry, but we
   currently don't have that item in stock."
4. Keep answers friendly, concise, and structured.
"""

RATE_LIMIT_FALLBACK = (
    "Our AI Assistant is currently experiencing high demand. "
    "Please try again shortly."
)


class ShoppingAssistantService:
    """Catalog-grounded shopping assistant with MongoDB caching and 429 fallback."""

    def __init__(self, retriever: CatalogRetriever, cache: GenAICacheService):
        self.retriever = retriever
        self.cache = cache
        self.client = create_gemini_client()
        self.model = get_gemini_model()

    async def generate_chat_response(
        self, user_message: str, category: Optional[str] = None
    ) -> str:
        """Answer a shopper's query strictly grounded in live in-stock products."""
        cleaned_message = (user_message or "").strip()
        if not cleaned_message:
            return "Please ask a question about our in-stock products."

        catalog = await self.retriever.get_grounded_catalog(
            query=cleaned_message, category=category
        )
        catalog_str = self.retriever.format_catalog_for_prompt(catalog)

        payload = {
            "user_message": cleaned_message,
            "category": category,
            "catalog": catalog_str,
        }
        cache_key = self.cache.generate_hash("chat_assistant", payload)

        cached_res = await self.cache.get_cached_response(cache_key)
        if cached_res:
            return cached_res

        if self.client is None:
            raise ValueError("GEMINI_API_KEY is not set in environment variables.")

        prompt = f"PROVIDED CATALOG:\n{catalog_str}\n\nUSER QUESTION: {cleaned_message}"

        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_INSTRUCTION,
                    temperature=0.2,
                ),
            )
            result = (response.text or "").strip()
            if not result:
                result = "I'm sorry, but we currently don't have that item in stock."
            await self.cache.set_cached_response(cache_key, result)
            return result
        except Exception as exc:
            if is_rate_limit_error(exc):
                return RATE_LIMIT_FALLBACK
            raise

