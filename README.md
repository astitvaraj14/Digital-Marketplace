# SmartCart AI — Intelligent Digital Marketplace

SmartCart AI is a full-stack, role-based e-commerce and analytics platform built with **React + Vite + Tailwind CSS**, **Python FastAPI + MongoDB**, **Pandas & PySpark ETL pipelines**, **Scikit-Learn Machine Learning**, **Google Gemini Generative AI**, and **Docker + AWS Cloud integrations**.

---

## Architecture Overview

```
React 19 + Vite (Nginx / Port 5174)
        │  REST JSON + JWT Bearer Auth
        ▼
Python FastAPI Backend (Uvicorn / Port 8000)
  ├── Core Marketplace APIs (/api/v1/auth, products, cart, orders, reviews, support, admin)
  ├── Data Engineering & BI (/api/v1/etl-bi) ──▶ Pandas Cleaning, Validation, PySpark Batch, AWS S3
  ├── Machine Learning (/api/v1/ml, /api/ml) ──▶ Hybrid Recommender, Sales Forecaster, RFM K-Means
  └── Generative AI (/api/v1/ai, /api/ai)    ──▶ Gemini 2.5 Flash + MongoDB RAG + SHA-256 Cache
        │
        ▼
MongoDB Atlas / Local MongoDB (users, products, carts, orders, reviews, support_tickets, ai_cache)
```

---

## Key Modules & Capabilities

- **Customer Experience:** 50-product multi-category catalog with automatic web image detection, category/price/sort filters, side-by-side product comparison, cart & checkout, order tracking, ratings/reviews, Help & Support ticketing tied to order history, and an inline Gemini RAG Shopping Assistant.
- **Seller Hub:** Seller Dashboard with **Recent Customer Orders**, inline order fulfillment status updates (`Confirmed` → `Shipped` → `Delivered`), **0–100% Performance Scorecard**, customer issue resolution, product CRUD with automatic web product image detection & AI copywriter, inventory management, and ML forecasts.
- **Admin Dashboard:** User & seller moderation (approve/delete accounts), platform health **0–100% Scorecard**, global order management, support ticket resolution, Executive AI BI Report, CSV/Excel ETL Upload, and ML customer segmentation.
- **Data Engineering & ML:** Pandas validation/ETL (`backend/etl/pandas_etl.py`), PySpark batch aggregation (`backend/etl/spark_batch_etl.py`), S3 report exporter (`backend/etl/report_exporter.py`), Hybrid TF-IDF + Co-Purchase Recommender, Linear/RF Sales Forecaster, and K-Means RFM Customer Segmentation (`backend/ml_artifacts/*.joblib`).

---

## Project Documentation (`docs/`)

- [SRS & System Architecture + DB Schema / ERD](docs/SRS_AND_ARCHITECTURE.md)
- [Data Engineering, Data Dictionary & EDA](docs/DATA_ENGINEERING_AND_EDA.md)
- [Generative AI Prompts & Responsible AI](docs/GENAI_PROMPTS_AND_RESPONSIBLE_AI.md)
- [Testing Report, AWS Runbook & Live Demo Script](docs/TESTING_AND_AWS_RUNBOOK.md)
- [Final Project Report](docs/FINAL_PROJECT_REPORT.md)
- Module docs: [backend/GENAI_README.md](backend/GENAI_README.md) · [backend/ml/README.md](backend/ml/README.md)

---

## Quick Start (Local Development)

### 1. Backend (FastAPI + MongoDB)

```bash
cd backend
cp .env.example .env   # Configure MONGODB_URL, SECRET_KEY, and optional GEMINI_API_KEY
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Seed 50 real products + demo accounts (admin, seller, customer)
python scripts/seed_demo_data.py

# Start API server
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Swagger API Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

- Application URL: `http://localhost:5174`

### 3. PySpark Batch ETL (Requires Java 17)

```bash
cd backend
export JAVA_HOME=$(/usr/libexec/java_home -v 17)
.venv/bin/python -m etl.seed_orders_and_run_spark
```

---

## Automated Verification

```bash
# Backend unit & integration tests (25 tests)
cd backend
SECRET_KEY=test MONGODB_URL=mongodb://localhost:27017 PYTHONPATH=..:. .venv/bin/pytest tests/ app/tests/ etl/test_validator.py etl/test_pandas_etl.py

# Frontend production build
cd frontend
npm run build
```

---

## Environment Variables (`backend/.env`)

| Variable | Description |
|---|---|
| `MONGODB_URL` | MongoDB connection URI (`mongodb://localhost:27017` or Atlas SRV URI) |
| `DATABASE_NAME` | Target database name (default `smartcart_db`) |
| `SECRET_KEY` | JWT signing secret key |
| `GEMINI_API_KEY` | Google AI Studio API key for Gemini features (optional for core CRUD) |
| `GEMINI_MODEL` | Gemini model name (default `gemini-2.5-flash`) |
| `AWS_S3_BUCKET` | Optional S3 bucket name for exporting BI reports |
