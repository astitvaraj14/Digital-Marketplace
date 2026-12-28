# SmartCart AI — Member 3 (Generative AI) Module

Implements the zero-cost Google Gemini API Generative AI services on the `generative-ai` branch without modifying core Phase 1 files.

## Implemented Files

- `backend/app/test_gemini.py` — Google AI Studio connection & API key verification script.
- `backend/app/services/genai_cache.py` — SHA-256 MongoDB caching layer (`ai_cache` collection, TTL-based) and HTTP 429 / quota fallback helpers.
- `backend/app/services/genai_retriever.py` — MongoDB catalog grounding retriever (`stock > 0`) for RAG-lite context injection.
- `backend/app/services/genai_assistant.py` — Anti-hallucination conversational shopping assistant (`temperature=0.2`).
- `backend/app/services/genai_copywriter.py` — Seller AI product description, key specs, and SEO tag generator with Pydantic JSON validation.
- `backend/app/services/genai_reporter.py` — Executive BI report generator aggregating catalog stock, orders, revenue, top SKUs, and inventory turn rate.
- `backend/app/services/genai_reviews.py` — Product review sentiment, pros, and cons summarizer.
- `backend/app/routers/ai_router.py` — FastAPI router (`/api/ai/*`) compatible with both PDF specs and frontend Phase 2 components.
- `backend/app/tests/test_genai_resilience.py` — Pytest resilience, caching, validation, and router test suite.
- `backend/genai_demo.py` — Standalone FastAPI runner for independent verification.

## API Endpoints (`/api/ai`)

- `POST /api/ai/chat` — Catalog-grounded shopping assistant (`response` & `reply`).
- `POST /api/ai/generate-description` — Seller description generator supporting `{title, category, features, target_audience}` and `{keywords}`.
- `POST /api/ai/generate-report` — Executive BI report (`report` & `summary`).
- `GET /api/ai/executive-report` — GET alias for the frontend BI viewer (`summary` & `report`).
- `POST /api/ai/review-summary/{product_id}` — Product review sentiment summary (`summary`).

## Integration on Merge (`backend/app/main.py`)

```python
from app.routers import ai_router

app.include_router(ai_router.router)
```

## Environment Variables (`backend/.env`)

See `backend/.env.genai.example`:

- `GEMINI_API_KEY`
- `GEMINI_MODEL=gemini-2.5-flash`
- `AI_CACHE_TTL_SECONDS=86400`

