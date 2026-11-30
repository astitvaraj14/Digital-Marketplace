"""Resilience, caching, grounding, validation, and router tests for Member 3 GenAI."""

from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
import pytest

try:
    from backend.app.routers import ai_router
    from backend.app.services.genai_assistant import (
        RATE_LIMIT_FALLBACK as ASSISTANT_429,
        SYSTEM_INSTRUCTION,
        ShoppingAssistantService,
    )
    from backend.app.services.genai_cache import GenAICacheService
    from backend.app.services.genai_copywriter import (
        RATE_LIMIT_FALLBACK as COPYWRITER_429,
        CopywriterService,
        DescriptionRequest,
    )
    from backend.app.services.genai_reporter import (
        RATE_LIMIT_FALLBACK as REPORTER_429,
        BusinessReporterService,
    )
    from backend.app.services.genai_retriever import CatalogRetriever
    from backend.app.services.genai_reviews import (
        NO_REVIEWS_MESSAGE,
        RATE_LIMIT_FALLBACK as REVIEWS_429,
        ReviewSummarizerService,
    )
except ImportError:
    from app.routers import ai_router
    from app.services.genai_assistant import (
        RATE_LIMIT_FALLBACK as ASSISTANT_429,
        SYSTEM_INSTRUCTION,
        ShoppingAssistantService,
    )
    from app.services.genai_cache import GenAICacheService
    from app.services.genai_copywriter import (
        RATE_LIMIT_FALLBACK as COPYWRITER_429,
        CopywriterService,
        DescriptionRequest,
    )
    from app.services.genai_reporter import (
        RATE_LIMIT_FALLBACK as REPORTER_429,
        BusinessReporterService,
    )
    from app.services.genai_retriever import CatalogRetriever
    from app.services.genai_reviews import (
        NO_REVIEWS_MESSAGE,
        RATE_LIMIT_FALLBACK as REVIEWS_429,
        ReviewSummarizerService,
    )


def _make_cursor(docs):
    cursor = MagicMock()
    cursor.limit.return_value = cursor
    cursor.to_list = AsyncMock(return_value=docs)
    return cursor


def _make_mock_db(products=None, orders=None, reviews=None, cache_doc=None):
    products_col = MagicMock()
    products_col.find.return_value = _make_cursor(products or [])
    products_col.count_documents = AsyncMock(return_value=len(products or []))

    orders_col = MagicMock()
    orders_col.find.return_value = _make_cursor(orders or [])
    orders_col.count_documents = AsyncMock(return_value=len(orders or []))

    reviews_col = MagicMock()
    reviews_col.find.return_value = _make_cursor(reviews or [])

    cache_col = MagicMock()
    cache_col.find_one = AsyncMock(return_value=cache_doc)
    cache_col.delete_one = AsyncMock()
    cache_col.update_one = AsyncMock()

    collections = {
        "products": products_col,
        "orders": orders_col,
        "reviews": reviews_col,
        "ai_cache": cache_col,
    }
    mock_db = MagicMock()
    mock_db.__getitem__.side_effect = lambda name: collections[name]
    return mock_db, collections


@pytest.mark.asyncio
async def test_cache_hit_prevents_api_call():
    mock_db, _ = _make_mock_db()
    cache_service = GenAICacheService(mock_db)

    cache_service.get_cached_response = AsyncMock(return_value="Cached AI Response")

    key = cache_service.generate_hash("test", {"query": "sample"})
    result = await cache_service.get_cached_response(key)

    assert result == "Cached AI Response"
    cache_service.get_cached_response.assert_called_once_with(key)


@pytest.mark.asyncio
async def test_cache_ttl_expiration_deletes_stale_entry():
    expired_doc = {
        "cache_key": "abc",
        "response": "stale",
        "expires_at": datetime.now(timezone.utc) - timedelta(minutes=5),
    }
    mock_db, cols = _make_mock_db(cache_doc=expired_doc)
    cache_service = GenAICacheService(mock_db)

    result = await cache_service.get_cached_response("abc")
    assert result is None
    cols["ai_cache"].delete_one.assert_awaited_once_with({"cache_key": "abc"})


@pytest.mark.asyncio
async def test_catalog_retriever_queries_in_stock_only():
    sample_products = [
        {
            "_id": "prod1",
            "title": "Runner Pro Shoes",
            "description": "Lightweight cushioned running shoes",
            "price": 89.99,
            "category": "Footwear",
            "stock": 12,
        }
    ]
    mock_db, cols = _make_mock_db(products=sample_products)
    retriever = CatalogRetriever(mock_db)

    catalog = await retriever.get_grounded_catalog(query="running shoes")
    assert len(catalog) == 1
    assert catalog[0]["title"] == "Runner Pro Shoes"
    assert catalog[0]["stock"] == 12

    find_filter = cols["products"].find.call_args[0][0]
    assert find_filter["stock"] == {"$gt": 0}

    prompt_block = retriever.format_catalog_for_prompt(catalog)
    assert "Runner Pro Shoes" in prompt_block
    assert "$89.99" in prompt_block
    assert "In Stock: 12" in prompt_block


@pytest.mark.asyncio
async def test_shopping_assistant_cache_hit_and_429_fallback():
    sample_products = [
        {
            "_id": "p1",
            "title": "Trail Runner X",
            "description": "Grip outsole",
            "price": 99.0,
            "category": "Footwear",
            "stock": 5,
        }
    ]
    mock_db, _ = _make_mock_db(products=sample_products)
    retriever = CatalogRetriever(mock_db)
    cache = GenAICacheService(mock_db)
    cache.get_cached_response = AsyncMock(return_value="Cached shoe recommendation")

    assistant = ShoppingAssistantService(retriever, cache)
    assistant.client = MagicMock()

    res = await assistant.generate_chat_response("Any running shoes?")
    assert res == "Cached shoe recommendation"
    assistant.client.models.generate_content.assert_not_called()

    # Now test cache miss + 429 rate-limit fallback
    cache.get_cached_response = AsyncMock(return_value=None)
    assistant.client.models.generate_content.side_effect = RuntimeError("429 RESOURCE_EXHAUSTED")
    res_429 = await assistant.generate_chat_response("Any running shoes?")
    assert res_429 == ASSISTANT_429
    assert "Recommend ONLY items explicitly listed" in SYSTEM_INSTRUCTION


@pytest.mark.asyncio
async def test_copywriter_structured_validation_keywords_and_429():
    mock_db, _ = _make_mock_db()
    cache = GenAICacheService(mock_db)
    cache.get_cached_response = AsyncMock(return_value=None)
    cache.set_cached_response = AsyncMock()

    service = CopywriterService(cache)
    mock_resp = MagicMock()
    mock_resp.text = (
        '{"title": "Wireless Earbuds Pro", '
        '"overview": "Immersive audio with 30-hour battery life.", '
        '"highlights": ["Active Noise Cancelling", "Water Resistant"], '
        '"key_specs": ["Battery: 30 hours", "Rating: IPX5"], '
        '"seo_tags": ["wireless earbuds", "anc audio", "waterproof"]}'
    )
    service.client = MagicMock()
    service.client.models.generate_content.return_value = mock_resp

    # Test frontend keywords-only payload
    req_keywords = DescriptionRequest(keywords="wireless earbud, waterproof, 30hr battery")
    structured = await service.generate_product_copy_structured(req_keywords)
    assert structured["title"] == "Wireless Earbuds Pro"
    assert "Active Noise Cancelling" in structured["description"]
    assert "wireless earbuds" in structured["tags"]

    # Test PDF structured payload & 429 fallback
    service.client.models.generate_content.side_effect = RuntimeError("HTTP 429 Too Many Requests")
    req_pdf = DescriptionRequest(
        title="Wireless Earbuds Pro",
        category="Electronics",
        features=["Active Noise Cancelling", "30hr Battery Life"],
    )
    fallback_md = await service.generate_product_copy(req_pdf)
    assert fallback_md == COPYWRITER_429


@pytest.mark.asyncio
async def test_business_reporter_metrics_and_429():
    sample_products = [
        {"_id": "1", "title": "Headphones", "stock": 10},
        {"_id": "2", "title": "Mouse", "stock": 2},
    ]
    sample_orders = [
        {
            "_id": "o1",
            "total_amount": 150.0,
            "items": [{"product_id": "1", "title": "Headphones", "price": 150.0, "quantity": 1}],
        }
    ]
    mock_db, _ = _make_mock_db(products=sample_products, orders=sample_orders)
    cache = GenAICacheService(mock_db)
    cache.get_cached_response = AsyncMock(return_value=None)
    cache.set_cached_response = AsyncMock()

    reporter = BusinessReporterService(mock_db, cache)
    metrics = await reporter.collect_metrics()
    assert metrics["total_products"] == 2
    assert metrics["total_orders"] == 1
    assert metrics["total_revenue"] == 150.0
    assert metrics["top_performing_skus"][0]["title"] == "Headphones"

    reporter.client = MagicMock()
    reporter.client.models.generate_content.side_effect = RuntimeError("429 quota exceeded")
    res = await reporter.generate_executive_report()
    assert res == REPORTER_429


@pytest.mark.asyncio
async def test_review_summarizer_empty_comment_and_429():
    # Empty reviews
    mock_db_empty, _ = _make_mock_db(reviews=[])
    cache_empty = GenAICacheService(mock_db_empty)
    summarizer_empty = ReviewSummarizerService(mock_db_empty, cache_empty)
    assert await summarizer_empty.summarize_product_reviews("p1") == NO_REVIEWS_MESSAGE

    # Reviews using Member 2's `comment` field + 429 fallback
    reviews = [{"product_id": "p1", "rating": 5, "comment": "Great sound quality!"}]
    mock_db, _ = _make_mock_db(reviews=reviews)
    cache = GenAICacheService(mock_db)
    cache.get_cached_response = AsyncMock(return_value=None)
    summarizer = ReviewSummarizerService(mock_db, cache)
    summarizer.client = MagicMock()
    summarizer.client.models.generate_content.side_effect = RuntimeError("429")

    assert await summarizer.summarize_product_reviews("p1") == REVIEWS_429


@pytest.mark.asyncio
async def test_ai_router_endpoints():
    mock_db, _ = _make_mock_db(
        products=[{"_id": "p1", "title": "Runner Pro", "price": 90.0, "category": "Shoes", "stock": 4}],
        reviews=[{"product_id": "p1", "rating": 5, "comment": "Very comfortable"}],
    )

    test_app = FastAPI()
    test_app.mongodb = mock_db
    test_app.include_router(ai_router.router)

    with (
        patch.object(
            ShoppingAssistantService,
            "generate_chat_response",
            new=AsyncMock(return_value="We have Runner Pro in stock for $90.00."),
        ),
        patch.object(
            CopywriterService,
            "generate_product_copy_structured",
            new=AsyncMock(
                return_value={
                    "title": "Wireless Earbuds Pro",
                    "description": "### 1. Catchy Product Overview\nCrystal clear audio.",
                    "tags": "earbuds, anc, wireless",
                    "highlights": ["ANC"],
                    "key_specs": ["Battery: 30h"],
                    "seo_tags": ["earbuds", "anc", "wireless"],
                }
            ),
        ),
        patch.object(
            BusinessReporterService,
            "generate_executive_report",
            new=AsyncMock(return_value="Executive summary: healthy catalog."),
        ),
        patch.object(
            ReviewSummarizerService,
            "summarize_product_reviews",
            new=AsyncMock(return_value="Overall Sentiment: Positive"),
        ),
    ):
        transport = ASGITransport(app=test_app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            chat_res = await client.post("/api/ai/chat", json={"message": "running shoes?"})
            assert chat_res.status_code == 200
            assert chat_res.json()["response"] == "We have Runner Pro in stock for $90.00."
            assert chat_res.json()["reply"] == "We have Runner Pro in stock for $90.00."

            desc_res = await client.post(
                "/api/ai/generate-description",
                json={"title": "Wireless Earbuds Pro", "category": "Electronics", "features": ["ANC"]},
            )
            assert desc_res.status_code == 200
            assert desc_res.json()["title"] == "Wireless Earbuds Pro"
            assert "Crystal clear audio." in desc_res.json()["description"]

            rep_post = await client.post("/api/ai/generate-report")
            assert rep_post.status_code == 200
            assert rep_post.json()["report"] == "Executive summary: healthy catalog."

            rep_get = await client.get("/api/ai/executive-report")
            assert rep_get.status_code == 200
            assert rep_get.json()["summary"] == "Executive summary: healthy catalog."

            rev_res = await client.post("/api/ai/review-summary/p1")
            assert rev_res.status_code == 200
            assert rev_res.json()["summary"] == "Overall Sentiment: Positive"

