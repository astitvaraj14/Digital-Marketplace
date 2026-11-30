"""MongoDB catalog grounding engine retrieving only in-stock products."""

import re
from typing import Any, Dict, List, Optional

from motor.motor_asyncio import AsyncIOMotorDatabase


class CatalogRetriever:
    """Retrieves live, in-stock catalog context from MongoDB for RAG-lite grounding."""

    PRODUCT_PROJECTION = {
        "_id": 1,
        "title": 1,
        "description": 1,
        "price": 1,
        "category": 1,
        "stock": 1,
        "tags": 1,
        "rating": 1,
    }

    def __init__(self, db: Optional[AsyncIOMotorDatabase]):
        self.db = db

    async def get_grounded_catalog(
        self,
        query: Optional[str] = None,
        category: Optional[str] = None,
        limit: int = 20,
    ) -> List[Dict[str, Any]]:
        """Fetch up to `limit` in-stock products (`stock > 0`) from MongoDB."""
        if self.db is None:
            return []

        base_filter: Dict[str, Any] = {"stock": {"$gt": 0}}
        if category and category.strip():
            base_filter["category"] = {
                "$regex": f"^{re.escape(category.strip())}$",
                "$options": "i",
            }

        products: List[Dict[str, Any]] = []
        if query and query.strip():
            tokens = [t for t in re.split(r"\s+", query.strip()) if len(t) >= 3]
            if tokens:
                pattern = "|".join(re.escape(t) for t in tokens[:6])
                search_filter = {
                    **base_filter,
                    "$or": [
                        {"title": {"$regex": pattern, "$options": "i"}},
                        {"description": {"$regex": pattern, "$options": "i"}},
                        {"category": {"$regex": pattern, "$options": "i"}},
                        {"tags": {"$regex": pattern, "$options": "i"}},
                    ],
                }
                cursor = self.db["products"].find(
                    search_filter, self.PRODUCT_PROJECTION
                ).limit(limit)
                products = await cursor.to_list(length=limit)

        if not products:
            cursor = self.db["products"].find(
                base_filter, self.PRODUCT_PROJECTION
            ).limit(limit)
            products = await cursor.to_list(length=limit)

        cleaned_catalog: List[Dict[str, Any]] = []
        for p in products:
            cleaned_catalog.append(
                {
                    "id": str(p.get("_id", "")),
                    "title": p.get("title", ""),
                    "description": p.get("description", ""),
                    "price": float(p.get("price", 0.0) or 0.0),
                    "category": p.get("category", "General"),
                    "stock": int(p.get("stock", 0) or 0),
                    "tags": p.get("tags", []),
                    "rating": float(p.get("rating", 0.0) or 0.0),
                }
            )
        return cleaned_catalog

    def format_catalog_for_prompt(self, catalog: List[Dict[str, Any]]) -> str:
        """Format retrieved products into a compact grounding block for LLM prompts."""
        if not catalog:
            return "No in-stock products currently available."

        formatted = []
        for item in catalog:
            formatted.append(
                f"- ID: {item['id']} | Title: {item['title']} | "
                f"Price: ${item['price']:.2f} | Category: {item['category']} | "
                f"In Stock: {item['stock']} | Description: {item['description']}"
            )
        return "\n".join(formatted)

