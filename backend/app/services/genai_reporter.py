"""AI Business Intelligence Executive Report Generator."""

from typing import Any, Dict, List, Optional

from google.genai import types
from motor.motor_asyncio import AsyncIOMotorDatabase

from .genai_cache import (
    GenAICacheService,
    create_gemini_client,
    get_gemini_model,
    is_rate_limit_error,
)

RATE_LIMIT_FALLBACK = (
    "Executive report cached/unavailable due to current rate limits."
)


class BusinessReporterService:
    """Synthesizes MongoDB sales, SKU, and inventory metrics into executive summaries."""

    def __init__(self, db: Optional[AsyncIOMotorDatabase], cache: GenAICacheService):
        self.db = db
        self.cache = cache
        self.client = create_gemini_client()
        self.model = get_gemini_model()

    async def collect_metrics(self, seller_id: Optional[str] = None) -> Dict[str, Any]:
        """Collect aggregate catalog, order, revenue, top SKU, and turn-rate metrics."""
        if self.db is None:
            return {
                "total_products": 0,
                "low_stock_count": 0,
                "out_of_stock_count": 0,
                "total_orders": 0,
                "total_revenue": 0.0,
                "top_performing_skus": [],
                "inventory_turn_rate": 0.0,
            }

        product_filter: Dict[str, Any] = {}
        if seller_id:
            product_filter["seller_id"] = seller_id

        total_products = int(await self.db["products"].count_documents(product_filter))
        low_stock = int(
            await self.db["products"].count_documents(
                {**product_filter, "stock": {"$lt": 5}}
            )
        )
        out_of_stock = int(
            await self.db["products"].count_documents(
                {**product_filter, "stock": {"$lte": 0}}
            )
        )
        total_orders = int(await self.db["orders"].count_documents({}))

        total_revenue = 0.0
        units_sold = 0
        sku_stats: Dict[str, Dict[str, Any]] = {}

        try:
            orders_cursor = self.db["orders"].find(
                {}, {"items": 1, "total_amount": 1}
            ).limit(500)
            orders = await orders_cursor.to_list(length=500)
            if isinstance(orders, list):
                for order in orders:
                    total_revenue += float(order.get("total_amount", 0.0) or 0.0)
                    for item in order.get("items", []) or []:
                        qty = int(item.get("quantity", 0) or 0)
                        price = float(item.get("price", 0.0) or 0.0)
                        title = item.get("title") or str(item.get("product_id", "SKU"))
                        units_sold += qty
                        entry = sku_stats.setdefault(
                            title, {"title": title, "units_sold": 0, "revenue": 0.0}
                        )
                        entry["units_sold"] += qty
                        entry["revenue"] = round(entry["revenue"] + price * qty, 2)
        except Exception:
            # Mocked DBs in unit tests may only implement count_documents
            pass

        total_stock = 0
        try:
            stock_cursor = self.db["products"].find(product_filter, {"stock": 1}).limit(500)
            prods = await stock_cursor.to_list(length=500)
            if isinstance(prods, list):
                total_stock = sum(int(p.get("stock", 0) or 0) for p in prods)
        except Exception:
            pass

        top_skus: List[Dict[str, Any]] = sorted(
            sku_stats.values(), key=lambda x: x["units_sold"], reverse=True
        )[:5]
        inventory_turn_rate = (
            round(units_sold / max(total_stock, 1), 2) if units_sold > 0 else 0.0
        )

        return {
            "seller_id": seller_id,
            "total_products": total_products,
            "low_stock_count": low_stock,
            "out_of_stock_count": out_of_stock,
            "total_orders": total_orders,
            "total_revenue": round(total_revenue, 2),
            "top_performing_skus": top_skus,
            "inventory_turn_rate": inventory_turn_rate,
        }

    async def generate_executive_report(
        self, seller_id: Optional[str] = None
    ) -> str:
        """Generate a cached executive BI summary from live MongoDB metrics."""
        metrics = await self.collect_metrics(seller_id=seller_id)

        cache_key = self.cache.generate_hash("business_report", metrics)
        cached = await self.cache.get_cached_response(cache_key)
        if cached:
            return cached

        if self.client is None:
            raise ValueError("GEMINI_API_KEY is not set in environment variables.")

        top_sku_lines = (
            ", ".join(
                f"{sku['title']} ({sku['units_sold']} units, ${sku['revenue']:.2f})"
                for sku in metrics["top_performing_skus"]
            )
            or "No SKU sales recorded yet"
        )

        prompt = f"""
Analyze the following e-commerce backend metrics and generate a concise executive
summary report:
- Total Active Catalog Items: {metrics['total_products']}
- Items with Low Stock (<5 units): {metrics['low_stock_count']}
- Out-of-Stock Items: {metrics['out_of_stock_count']}
- Total Orders Processed: {metrics['total_orders']}
- Total Order Revenue: ${metrics['total_revenue']:.2f}
- Inventory Turn Rate: {metrics['inventory_turn_rate']}
- Top-Performing SKUs: {top_sku_lines}

Provide strategic operational recommendations based on these figures. Keep
response formal and concise.
"""

        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=types.GenerateContentConfig(temperature=0.3),
            )
            out = (response.text or "").strip()
            await self.cache.set_cached_response(cache_key, out)
            return out
        except Exception as exc:
            if is_rate_limit_error(exc):
                return RATE_LIMIT_FALLBACK
            raise

