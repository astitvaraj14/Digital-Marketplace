# SmartCart AI — Final Project Report

## 1. Executive Summary
**SmartCart AI** is a production-structured, multi-role digital marketplace integrating full-stack web engineering (React + FastAPI + MongoDB), automated Data Engineering (Pandas & PySpark ETL), Scikit-Learn Machine Learning pipelines, Google Gemini Generative AI services, and AWS cloud deployment configs.

---

## 2. System Architecture & Tech Stack
- **Frontend:** React 19, Vite 5, Tailwind CSS, Recharts, Lucide Icons, Axios (`frontend/src/`)
- **Backend:** Python 3, FastAPI, Uvicorn, Pydantic v2, PyJWT + bcrypt RBAC (`backend/app/`)
- **Database:** MongoDB Atlas (`motor` async driver + `pymongo` for ETL)
- **Data Engineering:** Pandas (`pandas_etl.py`, `validator.py`), PySpark 4 (`spark_batch_etl.py`), AWS S3 exporter (`report_exporter.py`)
- **Machine Learning:** Scikit-Learn TF-IDF + Co-Purchase Recommender, LinearRegression / RandomForest Sales Forecaster, K-Means RFM Customer Segmentation (`backend/ml/`)
- **Generative AI:** Google Gemini 2.5 Flash (`google-genai`), MongoDB RAG grounding (`genai_retriever.py`), SHA-256 prompt cache (`genai_cache.py`)
- **Cloud / DevOps:** Docker Compose, Nginx reverse proxy, GitHub Actions CI, AWS IAM least-privilege policy, S3 CORS, AWS Lambda summary handler

See [SRS & System Architecture](SRS_AND_ARCHITECTURE.md) for the complete architecture and ER diagrams.

---

## 3. Implementation Highlights

### A. Marketplace & Role-Based Workflows
- **50-Product India-Ready Catalog:** Seeded with 50 real, everyday products across `Electronics` (10), `Home & Kitchen` (8), `Apparel` (8), `Fitness` (8), `Accessories` (8), and `Books` (8), each paired with a unique verified product photo.
- **Customer Portal:** Search, category/price filtering, sorting, side-by-side product comparison, cart checkout with atomic stock decrement, order history, verified reviews, and **Help & Support** issue tracking per ordered item.
- **Seller Hub:** Real-time **Recent Customer Orders** feed with fulfillment status updates, **0–100% Performance Scorecard**, customer support resolution, product CRUD with automatic web image detection & Gemini AI copywriter, and stock inventory editor.
- **Admin Console:** Platform KPI **0–100% Scorecard**, seller/user management (including safe cascade deletion), order & support oversight, CSV/Excel ETL ingestion, ML analytics, and Executive AI BI reporting.

### B. Data Engineering & ETL Results
- Validated bulk upload pipeline (`sample_bulk_catalog.csv`, 500 rows) handles missing prices/quantities, deduplication, and MongoDB upsert.
- PySpark batch job (`seed_orders_and_run_spark.py`) aggregates category-wise revenue and user purchase patterns cleanly under Java 17.
- Full data dictionary & EDA stats recorded in [DATA_ENGINEERING_AND_EDA.md](DATA_ENGINEERING_AND_EDA.md).

### C. Machine Learning Evaluation (`backend/ml_artifacts/model_metrics.json`)
- **Hybrid Recommender:** `0.6 × Content (TF-IDF Cosine) + 0.4 × Collaborative Co-Purchase` with popularity cold-start fallback (`Precision@5 = 0.028`, `Hit Rate@5 = 0.14` on 200 synthetic users; see `backend/ml/README.md`).
- **Daily Sales Forecaster:** Evaluated chronologically without leakage; `LinearRegression` (`RMSE: 2323.63`, `MAE: 1661.69`) selected over `RandomForestRegressor` (`RMSE: 2455.65`, `MAE: 1784.60`).
- **Customer RFM Segmentation:** `KMeans (k = 3)` selected with `Silhouette Score = 0.3523`, labeling `VIP / High Value`, `Regular Customer`, and `At-Risk / Inactive`.

### D. Generative AI & Responsible AI
- 4 live GenAI capabilities: Catalog-grounded Shopping Assistant (`POST /api/ai/chat`), JSON-validated Product Copywriter (`POST /api/ai/generate-description`), Executive BI Reporter (`GET /api/ai/executive-report`), and Product Review Summarizer (`POST /api/ai/review-summary/{product_id}`).
- Full prompt strategies and Responsible AI safeguards documented in [GENAI_PROMPTS_AND_RESPONSIBLE_AI.md](GENAI_PROMPTS_AND_RESPONSIBLE_AI.md).

---

## 4. Testing Summary
- **Backend Automated Suite:** `25 passed` via `pytest` covering RBAC, health, customer support workflows, GenAI resilience/caching, and Pandas/validator ETL tests.
- **Frontend Build:** `npm run build` cleanly compiles production assets (`dist/`).
- Full test matrix & defect resolution log in [TESTING_AND_AWS_RUNBOOK.md](TESTING_AND_AWS_RUNBOOK.md).

---

## 5. Screenshots & Live AWS Proof (Attach Before Export to PDF)
- `[Insert Screenshot: Marketplace Catalog & Product Filters]`
- `[Insert Screenshot: Ask AI Shopping Assistant & Product Comparison]`
- `[Insert Screenshot: Seller Dashboard (Orders, 0–100% Performance Analysis, AI Copywriter)]`
- `[Insert Screenshot: Admin Dashboard (CSV ETL Upload, ML Charts, Executive BI Report)]`
- `[Insert Screenshot: PySpark Terminal Output (Category-Wise Revenue & User Patterns)]`
- `[Insert Screenshot: AWS EC2 Running Containers / S3 Bucket / CloudWatch Logs / AWS Budget Alert]`
