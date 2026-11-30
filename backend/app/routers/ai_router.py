"""FastAPI router exposing all SmartCart AI Generative AI endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field

from ..services.genai_assistant import ShoppingAssistantService
from ..services.genai_cache import GenAICacheService
from ..services.genai_copywriter import CopywriterService, DescriptionRequest
from ..services.genai_reporter import BusinessReporterService
from ..services.genai_retriever import CatalogRetriever
from ..services.genai_reviews import ReviewSummarizerService

router = APIRouter(prefix="/api/ai", tags=["Generative AI"])


class ChatRequest(BaseModel):
    """Payload for the catalog-grounded AI shopping assistant."""

    message: str = Field(..., min_length=1)
    category: Optional[str] = None


def get_db(request: Request):
    """Resolve MongoDB handle from app.mongodb or Member 2's get_database helper."""
    app_db = getattr(request.app, "mongodb", None)
    if app_db is not None:
        return app_db

    try:
        from app.db.mongodb import get_database  # type: ignore

        return get_database()
    except ImportError:
        try:
            from backend.app.db.mongodb import get_database  # type: ignore

            return get_database()
        except ImportError:
            return None


@router.post("/chat")
async def chat_with_assistant(req: ChatRequest, db=Depends(get_db)):
    """Answer shopper queries strictly grounded in live in-stock MongoDB items."""
    cache = GenAICacheService(db)
    retriever = CatalogRetriever(db)
    service = ShoppingAssistantService(retriever, cache)
    try:
        res = await service.generate_chat_response(req.message, req.category)
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"response": res, "reply": res}


@router.post("/generate-description")
async def generate_description(req: DescriptionRequest, db=Depends(get_db)):
    """Generate structured, SEO-optimized product copy for sellers."""
    cache = GenAICacheService(db)
    service = CopywriterService(cache)
    try:
        result = await service.generate_product_copy_structured(req)
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return result


@router.post("/generate-report")
async def generate_report(
    seller_id: Optional[str] = Query(default=None),
    db=Depends(get_db),
):
    """Generate an executive BI performance summary from live catalog and order metrics."""
    cache = GenAICacheService(db)
    service = BusinessReporterService(db, cache)
    try:
        res = await service.generate_executive_report(seller_id=seller_id)
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"report": res, "summary": res}


@router.get("/executive-report")
async def get_executive_report(
    seller_id: Optional[str] = Query(default=None),
    db=Depends(get_db),
):
    """GET alias for the AI executive BI report (used by frontend BI viewer)."""
    cache = GenAICacheService(db)
    service = BusinessReporterService(db, cache)
    try:
        res = await service.generate_executive_report(seller_id=seller_id)
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"summary": res, "report": res}


@router.post("/review-summary/{product_id}")
async def summarize_reviews(product_id: str, db=Depends(get_db)):
    """Summarize customer review sentiment, pros, and cons for a product."""
    cache = GenAICacheService(db)
    service = ReviewSummarizerService(db, cache)
    try:
        res = await service.summarize_product_reviews(product_id)
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"summary": res}

