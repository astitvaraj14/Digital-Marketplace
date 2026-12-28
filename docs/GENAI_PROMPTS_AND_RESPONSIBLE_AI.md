# SmartCart AI — Generative AI Prompt Engineering & Responsible AI

## 1. Model & Infrastructure Overview
- **LLM Provider & Model:** Google Gemini API (`google-genai` SDK), configured via `GEMINI_MODEL=gemini-2.5-flash` (`backend/app/services/genai_cache.py`).
- **Caching & Resilience:** Every GenAI prompt is hashed (SHA-256 over service name + payload) and cached in MongoDB (`ai_cache` collection, TTL configurable via `AI_CACHE_TTL_SECONDS`, default `86400s`). Rate-limit (`429`) exceptions trigger clean fallback responses without crashing the application.

---

## 2. Prompt Strategies Demonstrated

### A. Role-Based & Context-Grounded RAG Prompting (`genai_assistant.py`)
Used by `POST /api/ai/chat` and `POST /api/v1/ai/chat`:
- **Role Instruction (`SYSTEM_INSTRUCTION`):** Constrains Gemini to act as *SmartCart AI Shopping Assistant* (`temperature=0.2`).
- **Context Injection:** `CatalogRetriever.get_grounded_catalog()` (`genai_retriever.py`) retrieves live in-stock (`stock > 0`) items from MongoDB and injects `PROVIDED CATALOG` + `USER QUESTION`.
- **Anti-Hallucination Guardrail:** Explicitly forbids inventing prices, stock counts, or unavailable products; returns `"I'm sorry, but we currently don't have that item in stock."` when absent.

### B. Schema-Constrained / Few-Shot Style Prompting (`genai_copywriter.py`)
Used by `POST /api/ai/generate-description`:
- Accepts structured inputs (`title`, `category`, `features`, `target_audience`) or comma-separated `keywords`.
- Prompt requests strict JSON output matching the `GeneratedCopyOutput` Pydantic model (`title`, `overview`, `highlights` [3–5 bullets], `key_specs` [`Spec: Value`], `seo_tags` [5–8 tags]) enforced with `model_validate_json()`.

### C. Zero-Shot Analytical Synthesis (`genai_reviews.py` & `genai_reporter.py`)
- **Review Summarizer (`POST /api/ai/review-summary/{product_id}`):** Zero-shot prompt (`temperature=0.3`) feeds up to 30 `[rating/5] comment` entries from MongoDB `reviews` and requests: (1) Overall Sentiment, (2) Pros / Common Praise, (3) Cons / Common Complaints.
- **Executive BI Reporter (`GET /api/ai/executive-report` & `POST /api/ai/generate-report`):** Aggregates real MongoDB counts (`total_products`, `low_stock_count`, `out_of_stock_count`, `total_orders`, `total_revenue`, `top_performing_skus`, `inventory_turn_rate`) and asks Gemini for an executive summary grounded strictly in those observed KPIs.

---

## 3. Responsible AI, Privacy, Bias & Human Oversight

1. **Hallucination Mitigation:**
   - Shopping Assistant uses low temperature (`0.2`) and strict catalog grounding (`genai_retriever.py`).
   - BI Reporter feeds computed database aggregates rather than asking the LLM to estimate sales figures.
   - AI Copywriter validates outputs through Pydantic (`GeneratedCopyOutput`) with deterministic fallbacks if malformed.
2. **Privacy & Data Minimization:**
   - Only product fields (`title`, `category`, `price`, `stock`), anonymized review comments/ratings, and aggregate order counts/revenue are included in Gemini prompts.
   - User passwords, JWT secrets, emails, and street addresses are **never** transmitted in LLM prompts.
3. **Bias & Fairness Considerations:**
   - Grounded retrieval relies on live inventory (`stock > 0`) and keyword matching rather than demographic attributes.
   - Review summaries balance both praise and complaints explicitly (`Pros` + `Cons`).
4. **Human-in-the-Loop Review:**
   - Seller AI descriptions populate editable form fields in `ProductManagement.jsx` so sellers inspect and refine copy/pricing before saving to MongoDB.
   - Admin executive reports and support resolutions remain advisory tools reviewed by human admins/sellers before taking action.
