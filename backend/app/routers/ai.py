import re
from typing import Any, Dict, List, Optional, Tuple
from fastapi import APIRouter, Depends
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel

from app.core.config import settings
from app.db.mongodb import get_database

try:
    from google import genai
    from google.genai import types
except ImportError:
    genai = None
    types = None

router = APIRouter(prefix="/ai", tags=["AI Assistant"])


class AIChatRequest(BaseModel):
    message: str


class AIChatResponse(BaseModel):
    reply: str


class GenerateDescriptionRequest(BaseModel):
    keywords: str


class GenerateDescriptionResponse(BaseModel):
    title: str
    description: str
    tags: str


class ExecutiveReportResponse(BaseModel):
    summary: str


STOP_WORDS = {
    "the", "and", "for", "with", "that", "this", "what", "which", "where",
    "when", "how", "many", "much", "are", "there", "is", "in", "of", "to",
    "a", "an", "me", "my", "do", "you", "have", "can", "show", "give", "tell",
    "about", "any", "all", "from", "or", "on", "at", "by", "be", "it", "we",
    "us", "our", "your",
}


def _format_product_brief(d: Dict[str, Any]) -> str:
    title = d.get("title") or d.get("name") or "Product"
    price = d.get("price", 0)
    stock = int(d.get("stock") or 0)
    rating = float(d.get("rating") or 0.0)
    cat = d.get("category", "General")
    return f"{title} [₹{price}, {cat}, stock: {stock}, rating: {rating:.1f}]"


def _extract_price_bounds(lower: str) -> Tuple[Optional[float], Optional[float]]:
    between_match = re.search(
        r"between\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:and|to|-)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)",
        lower,
    )
    if between_match:
        low = float(between_match.group(1))
        high = float(between_match.group(2))
        return (min(low, high), max(low, high))

    min_price: Optional[float] = None
    max_price: Optional[float] = None

    under_match = re.search(
        r"(?:under|below|less than|max|upto|up to|cheaper than)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)",
        lower,
    )
    if under_match:
        max_price = float(under_match.group(1))

    over_match = re.search(
        r"(?:over|above|more than|greater than|min|at least)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)",
        lower,
    )
    if over_match:
        min_price = float(over_match.group(1))

    return (min_price, max_price)


def _score_product(doc: Dict[str, Any], tokens: List[str]) -> int:
    title = str(doc.get("title") or doc.get("name") or "").lower()
    category = str(doc.get("category") or "").lower()
    desc = str(doc.get("description") or "").lower()
    score = 0
    for tok in tokens:
        if tok in title:
            score += 4
        if tok in category:
            score += 3
        if tok in desc:
            score += 1
    return score


def _build_marketplace_context(
    docs: List[Dict[str, Any]],
    reviews: List[Dict[str, Any]],
    orders: List[Dict[str, Any]],
    users: List[Dict[str, Any]],
) -> str:
    total_products = len(docs)
    total_stock = sum(int(d.get("stock") or 0) for d in docs)
    total_orders = len(orders)
    gross_revenue = round(sum(float(o.get("total_amount") or 0.0) for o in orders), 2)

    role_counts: Dict[str, int] = {}
    for u in users:
        role = str(u.get("role") or "customer")
        role_counts[role] = role_counts.get(role, 0) + 1
    role_summary = ", ".join(f"{r}: {c}" for r, c in role_counts.items()) or "none"

    order_status_counts: Dict[str, int] = {}
    for o in orders:
        st = str(o.get("status") or "Unknown")
        order_status_counts[st] = order_status_counts.get(st, 0) + 1
    status_summary = ", ".join(f"{s}: {c}" for s, c in order_status_counts.items()) or "none"

    reviews_by_product: Dict[str, List[str]] = {}
    for rev in reviews:
        pid = str(rev.get("product_id") or "")
        comment = str(rev.get("comment") or "").strip()
        rating = rev.get("rating")
        if pid and comment:
            reviews_by_product.setdefault(pid, []).append(f"({rating}/5) {comment}")

    lines = [
        "Platform Overview:",
        f"- Registered Users: {len(users)} (Breakdown by role: {role_summary})",
        f"- Total Products: {total_products}, Total Stock Units: {total_stock}",
        f"- Total Orders: {total_orders} (Statuses: {status_summary}), Gross Revenue: ₹{gross_revenue:,.2f}",
        "Products:",
    ]
    for d in docs:
        pid = str(d.get("_id") or "")
        title = d.get("title") or d.get("name") or "Product"
        line = (
            f"- Title: {title} | Category: {d.get('category')} | "
            f"Price: ₹{d.get('price')} | Stock: {d.get('stock', 0)} | "
            f"Rating: {float(d.get('rating') or 0):.1f} ({d.get('numReviews', 0)} reviews) | "
            f"Description: {d.get('description', '')}"
        )
        prod_revs = reviews_by_product.get(pid)
        if prod_revs:
            line += f" | Reviews: {' ; '.join(prod_revs[:3])}"
        lines.append(line)

    return "\n".join(lines)


async def _generate_with_gemini(
    prompt: str,
    system_prompt: str,
    temperature: float = 0.35,
) -> Optional[str]:
    if not settings.GEMINI_API_KEY or genai is None:
        return None

    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        config = (
            types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=temperature,
            )
            if types is not None
            else None
        )
        response = await client.aio.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=config,
        )
        text = (getattr(response, "text", None) or "").strip()
        return text or None
    except Exception as exc:
        print(f"Gemini RAG fallback triggered: {exc}")
        return None


def _rule_based_reply(
    text: str,
    docs: List[Dict[str, Any]],
    orders: List[Dict[str, Any]],
    users: List[Dict[str, Any]],
) -> str:
    lower = text.lower()
    total_products = len(docs)
    total_stock = sum(int(d.get("stock") or 0) for d in docs)

    if any(w in lower for w in ["user", "users", "registered", "customer", "customers", "seller", "sellers", "account", "accounts"]):
        role_counts: Dict[str, int] = {}
        for u in users:
            role = str(u.get("role") or "customer")
            role_counts[role] = role_counts.get(role, 0) + 1
        breakdown = ", ".join(f"{r}: {c}" for r, c in role_counts.items())
        return (
            f"There are {len(users)} registered users in total"
            + (f" ({breakdown})." if breakdown else ".")
        )

    if any(w in lower for w in ["order", "orders", "revenue", "sales"]):
        total_orders = len(orders)
        gross_revenue = round(sum(float(o.get("total_amount") or 0.0) for o in orders), 2)
        status_counts: Dict[str, int] = {}
        for o in orders:
            st = str(o.get("status") or "Unknown")
            status_counts[st] = status_counts.get(st, 0) + 1
        status_str = ", ".join(f"{k}: {v}" for k, v in status_counts.items())
        return (
            f"There are {total_orders} total order(s) with ₹{gross_revenue:,.2f} in gross revenue"
            + (f" ({status_str})." if status_str else ".")
        )

    if any(
        k in lower
        for k in [
            "how many products", "total products", "product count",
            "number of products", "how many items", "total stock",
            "how much stock", "total inventory",
        ]
    ):
        by_cat: Dict[str, int] = {}
        for d in docs:
            cat = str(d.get("category") or "Uncategorized")
            by_cat[cat] = by_cat.get(cat, 0) + 1
        cat_summary = ", ".join(f"{cat}: {cnt}" for cat, cnt in by_cat.items())
        return (
            f"There are {total_products} products in total ({cat_summary}) "
            f"with {total_stock} total units in stock."
        )

    if "categor" in lower:
        cat_stats: Dict[str, Tuple[int, int]] = {}
        for d in docs:
            cat = str(d.get("category") or "Uncategorized")
            cnt, stk = cat_stats.get(cat, (0, 0))
            cat_stats[cat] = (cnt + 1, stk + int(d.get("stock") or 0))
        parts = [f"{cat} ({cnt} products, {stk} stock)" for cat, (cnt, stk) in cat_stats.items()]
        return f"Available categories: {', '.join(parts)}."

    if any(k in lower for k in ["out of stock", "sold out", "zero stock"]):
        oos = [d for d in docs if int(d.get("stock") or 0) <= 0]
        if not oos:
            return f"All {total_products} products currently have stock available ({total_stock} total units)."
        return f"{len(oos)} product(s) out of stock: {', '.join((d.get('title') or d.get('name') or 'Product') for d in oos)}."

    if any(k in lower for k in ["low stock", "running low", "fewest stock", "lowest stock"]):
        low = sorted(docs, key=lambda d: int(d.get("stock") or 0))[:3]
        return "Lowest stock items: " + "; ".join(_format_product_brief(d) for d in low) + "."

    min_price, max_price = _extract_price_bounds(lower)
    if min_price is not None or max_price is not None:
        filtered = []
        for d in docs:
            p = float(d.get("price") or 0)
            if min_price is not None and p < min_price:
                continue
            if max_price is not None and p > max_price:
                continue
            filtered.append(d)

        cond_parts = []
        if min_price is not None:
            cond_parts.append(f">= ₹{min_price}")
        if max_price is not None:
            cond_parts.append(f"<= ₹{max_price}")
        cond_str = " and ".join(cond_parts)

        if not filtered:
            return f"No products found with price {cond_str}."
        return (
            f"Found {len(filtered)} product(s) with price {cond_str}: "
            + "; ".join(_format_product_brief(d) for d in filtered[:6])
            + "."
        )

    if any(k in lower for k in ["cheapest", "lowest price", "budget", "affordable"]):
        cheapest = min(docs, key=lambda d: float(d.get("price") or 0))
        return f"Cheapest product: {_format_product_brief(cheapest)}."

    if any(k in lower for k in ["most expensive", "highest price", "costliest", "priciest", "expensive"]):
        priciest = max(docs, key=lambda d: float(d.get("price") or 0))
        return f"Most expensive product: {_format_product_brief(priciest)}."

    if any(k in lower for k in ["highest rated", "top rated", "best rated", "rating", "review"]):
        top_rated = sorted(
            docs,
            key=lambda d: (float(d.get("rating") or 0), int(d.get("numReviews") or 0)),
            reverse=True,
        )[:3]
        return "Top rated products: " + "; ".join(_format_product_brief(d) for d in top_rated) + "."

    if any(k in lower for k in ["list all", "all products", "show all", "every product", "recommend", "suggest"]):
        return (
            f"Catalog ({total_products} products): "
            + "; ".join(_format_product_brief(d) for d in docs[:8])
            + "."
        )

    tokens = [w for w in re.findall(r"[a-z0-9]+", lower) if len(w) > 1 and w not in STOP_WORDS]
    scored = [(_score_product(d, tokens), d) for d in docs]
    matches = [d for sc, d in sorted(scored, key=lambda pair: pair[0], reverse=True) if sc > 0]

    if matches:
        limit = 2 if "compare" in lower else 3
        top = matches[:limit]
        return (
            f"Matched {len(matches)} product(s) for \"{text}\": "
            + " | ".join(
                f"{d.get('title') or d.get('name')} — ₹{d.get('price')} (stock: {d.get('stock', 0)}, "
                f"rating: {float(d.get('rating') or 0):.1f}): {d.get('description', '')}"
                for d in top
            )
        )

    sample_names = ", ".join(str(d.get("title") or d.get("name") or "Item") for d in docs[:4])
    return (
        f"There are {total_products} products ({sample_names}), {len(users)} users, and {len(orders)} orders. "
        "Ask about products, prices, stock, categories, ratings, orders, or users."
    )


@router.post("/chat", response_model=AIChatResponse)
async def ai_chat(
    payload: AIChatRequest,
    db: AsyncIOMotorDatabase = Depends(get_database),
) -> AIChatResponse:
    text = (payload.message or "").strip()
    if not text:
        return AIChatResponse(
            reply="Ask me anything about products, prices, stock, categories, ratings, orders, users, or shopping advice."
        )

    docs: List[Dict[str, Any]] = await db["products"].find({}).to_list(length=200)
    reviews: List[Dict[str, Any]] = await db["reviews"].find({}).to_list(length=200)
    orders: List[Dict[str, Any]] = await db["orders"].find({}).to_list(length=500)
    users: List[Dict[str, Any]] = await db["users"].find({}, {"password": 0}).to_list(length=500)

    context = _build_marketplace_context(docs, reviews, orders, users)

    llm_reply = await _generate_with_gemini(
        prompt=f"LIVE MARKETPLACE CONTEXT:\n{context}\n\nUSER QUESTION:\n{text}",
        system_prompt=(
            "You are SmartCart AI, an intelligent assistant for the SmartCart e-commerce marketplace. "
            "Use the provided live marketplace context for accurate figures on products, prices (₹), stock, "
            "reviews, orders, and registered users, and also help with product recommendations, comparisons, "
            "and general shopping or platform questions. Be clear, helpful, and concise, and state clearly "
            "if specific details are not in the live data."
        ),
        temperature=0.35,
    )
    if llm_reply:
        return AIChatResponse(reply=llm_reply)

    return AIChatResponse(reply=_rule_based_reply(text, docs, orders, users))


@router.post("/generate-description", response_model=GenerateDescriptionResponse)
async def generate_description(
    payload: GenerateDescriptionRequest,
) -> GenerateDescriptionResponse:
    keywords = (payload.keywords or "").strip()
    parts = [p.strip() for p in re.split(r",|\band\b|\|", keywords) if p.strip()]
    clean_title = " ".join(w.capitalize() for w in keywords.split()[:6]) or "Featured Product"
    tags_str = ", ".join(parts[:5]) if parts else "smartcart, featured, quality"

    llm_out = await _generate_with_gemini(
        prompt=(
            f"Create product copy for keywords: {keywords}\n"
            "Return strictly three lines starting with:\n"
            "TITLE: <concise product title>\n"
            "DESCRIPTION: <2-3 sentence compelling product description>\n"
            "TAGS: <3-5 comma-separated tags>"
        ),
        system_prompt="You are an e-commerce copywriter generating concise, accurate product listings.",
        temperature=0.5,
    )

    if llm_out:
        title_match = re.search(r"^TITLE:\s*(.+)$", llm_out, re.MULTILINE)
        desc_match = re.search(r"^DESCRIPTION:\s*(.+)$", llm_out, re.MULTILINE)
        tags_match = re.search(r"^TAGS:\s*(.+)$", llm_out, re.MULTILINE)
        if title_match and desc_match:
            return GenerateDescriptionResponse(
                title=title_match.group(1).strip(),
                description=desc_match.group(1).strip(),
                tags=(tags_match.group(1).strip() if tags_match else tags_str),
            )

    return GenerateDescriptionResponse(
        title=clean_title,
        description=(
            f"{clean_title} designed for everyday reliability and value, "
            f"featuring {keywords or 'modern build quality and practical performance'}."
        ),
        tags=tags_str,
    )


@router.get("/executive-report", response_model=ExecutiveReportResponse)
async def executive_report(
    db: AsyncIOMotorDatabase = Depends(get_database),
) -> ExecutiveReportResponse:
    products = await db["products"].find({}).to_list(length=500)
    orders = await db["orders"].find({}).to_list(length=500)
    users = await db["users"].find({}).to_list(length=500)

    total_products = len(products)
    total_stock = sum(int(p.get("stock") or 0) for p in products)
    total_orders = len(orders)
    total_revenue = sum(float(o.get("total_amount") or 0.0) for o in orders)
    total_users = len(users)

    cat_counts: Dict[str, int] = {}
    for p in products:
        cat = str(p.get("category") or "Uncategorized")
        cat_counts[cat] = cat_counts.get(cat, 0) + 1
    top_cats = ", ".join(f"{k} ({v})" for k, v in cat_counts.items()) or "None"

    metrics_text = (
        f"Products: {total_products} (Categories: {top_cats}), Total Stock Units: {total_stock}, "
        f"Orders: {total_orders}, Total Revenue: ₹{total_revenue:,.2f}, Registered Users: {total_users}."
    )

    llm_summary = await _generate_with_gemini(
        prompt=f"Summarize these live marketplace metrics into a crisp executive report:\n{metrics_text}",
        system_prompt="You are a concise marketplace analytics assistant. Use only the provided metrics.",
        temperature=0.3,
    )
    if llm_summary:
        return ExecutiveReportResponse(summary=llm_summary)

    return ExecutiveReportResponse(
        summary=(
            f"Live Marketplace Snapshot: {total_products} active products across {top_cats} "
            f"with {total_stock} units in stock, {total_orders} orders totaling ₹{total_revenue:,.2f}, "
            f"and {total_users} registered accounts."
        )
    )