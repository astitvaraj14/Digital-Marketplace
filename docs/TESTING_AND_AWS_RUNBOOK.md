# SmartCart AI — Testing Report, AWS Runbook & Live Demo Guide

## 1. Automated Testing & Build Report

### Backend Pytest Results (Observed)
Command:
```bash
cd backend
SECRET_KEY=test MONGODB_URL=mongodb://localhost:27017 PYTHONPATH=..:. .venv/bin/pytest tests/ app/tests/ etl/test_validator.py etl/test_pandas_etl.py
```
Result: **`25 passed` (0 failed)**

| Test Suite | Cases | Coverage |
|---|---|---|
| `backend/tests/test_health.py` | 1 | FastAPI `/health` liveness endpoint |
| `backend/tests/test_api_rbac.py` | 5 | Unauthorized admin route guards (`401/403`), admin user deletion + self-delete guard, seller order listing + status update + customer `403` guard |
| `backend/tests/test_support.py` | 5 | Auth check, customer ticket creation from own order, ownership validation, seller ticket listing, status updates (`Open` → `Resolved`) |
| `backend/app/tests/test_genai_resilience.py` | 8 | SHA-256 caching hit/miss, 429 rate-limit fallbacks, Pydantic copywriter validation, grounded catalog retrieval, review empty state, AI router endpoints |
| `backend/etl/test_validator.py` | 3 | Schema validation, missing/invalid row detection, normalization |
| `backend/etl/test_pandas_etl.py` | 3 | Null handling, deduplication, derived fields, `title` field compatibility |

### Frontend Production Build & CI
- `cd frontend && npm run build` -> **Passed** (`vite build` cleanly bundles 2,199 modules).
- `.github/workflows/ci.yml` runs backend `pytest` + frontend `npm run build` automatically on pushes/PRs to `main`, `phase-2-integration`, and `cloud-devops`.

### Key Defects Identified & Fixed During Integration
| Defect | Root Cause | Resolution Verified |
|---|---|---|
| Seller registration/dashboard login mismatch | AuthContext lacked `register()`, and `SellerDashboard` filtered strictly when sellers had 0 personal listings | Fixed AuthContext error parsing; added **Recent Customer Orders**, status update endpoint (`PATCH /api/v1/orders/{id}/status`), and shared demo catalog order visibility |
| ETL uploaded CSV products caused Pydantic validation failure | `pandas_etl.py` stored `name` while `ProductResponse` required `title`; legacy ETL orders used `product`/`totalAmount` | Normalized `title` in `pandas_etl.py` and added backward-compatible serialization in `_serialize_order` (`cart_orders.py`) |
| Product catalog images repeated `/products/smartwatch.jpg` | Openverse returned HTTP `429` during concurrent seeding; Walmart/Dealmoon CDNs failed `GET` | Added OpenLibrary (books) + Bing image search with `GET` verification in `image_search.py`, deduplicated all 50 India-friendly products (`50/50` unique working URLs), and added `referrerPolicy="no-referrer"` on `<img>` tags |
| AI Assistant window overlapped main page controls | Fixed right panel overlapped filters/cards on desktop | Added dynamic right padding (`lg:pr-[380px]`) in `App.jsx` when assistant drawer is open |

---

## 2. AWS Cloud & Docker Deployment Checklist

Configured repository files:
- `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf` (`/api/v1/` reverse proxy)
- `aws-iam-policy.json` (least-privilege S3 receipt/report bucket + `/smartcart-ai/*` CloudWatch log permissions)
- `cors.json` (S3 CORS rules for `http://localhost` and EC2 `http://54.89.178.22`)
- `lambda/daily_summary_lambda.py` (scheduled Lambda daily summary trigger)

### Verification Steps on AWS EC2 / Console (For Live Submission Proof)
1. **Docker Build & Launch on EC2:**
   ```bash
   docker compose up --build -d
   docker compose ps
   ```
   Verify `http://<EC2_PUBLIC_IP>/` (Frontend) and `http://<EC2_PUBLIC_IP>:8000/docs` (Backend Swagger).
2. **S3 Export Verification:** Configure `AWS_S3_BUCKET` + IAM role in `.env` and run `ReportExporter.export_sales_report_to_s3()`. Capture AWS S3 object screenshot.
3. **CloudWatch & Lambda Verification:** Invoke `lambda/daily_summary_lambda.py` test event in AWS Console and capture `/aws/lambda/*` or `/smartcart-ai/*` CloudWatch Logs screenshot.
4. **AWS Billing / Budget Guardrail:** Verify AWS Budgets zero-spend/threshold alert is active in AWS Billing Console and capture screenshot.

---

## 3. Live Demo Walkthrough Order (Checklist Rows 51–53)
1. **Auth & Roles:** Log in as Admin (`admin@smartcart.demo`), Seller (`seller@smartcart.demo` / `abhi202456@gmail.com`), and Customer (`customer@smartcart.demo`).
2. **Marketplace & CRUD:** Search/filter 50 India-friendly products, compare 2 items, add to cart, checkout, leave a review, and raise a **Help & Support** ticket from the placed order.
3. **Seller Hub:** View the placed order & support ticket in **Seller Dashboard**, update order status (`Confirmed` → `Shipped`), add a new product using **Auto-Detect Image** + **AI Copywriter**, and view **Performance Scorecard (0–100%)**.
4. **Admin, ETL & BI:** Open **Admin Dashboard** (`Users`, `Sellers`, `ETL Dashboard`), upload `backend/sample_data/sample_bulk_catalog.csv` to run Pandas ETL, run `spark_batch_etl` in terminal, and view **ML Recommendations / Sales Forecast / Customer Segmentation** charts.
5. **GenAI Assistant & Executive Report:** Ask the **Ask AI** drawer about real catalog items and generate the Admin **Executive BI Report**.
