# SmartCart AI — Software Requirements Specification (SRS), Architecture & Database Design

## 1. Problem Statement & Objectives
Traditional small and mid-sized digital marketplaces lack unified automation for seller onboarding, inventory tracking, customer issue resolution, predictive demand insights, and catalog-grounded AI assistance. **SmartCart AI** solves this by uniting a multi-role React storefront, a modular FastAPI + MongoDB backend, automated Data Engineering pipelines (Pandas + PySpark), Scikit-Learn predictive models, Google Gemini Generative AI, and AWS cloud deployment tooling in a single platform.

### Core Objectives
1. Provide secure role-based workflows for **Customers**, **Sellers**, and **Admins**.
2. Deliver full CRUD operations across products, carts, orders, reviews, and support tickets with sub-second API responses.
3. Clean, validate, and aggregate bulk CSV/Excel catalogs and order logs via **Pandas** and **PySpark**, with optional **AWS S3** export.
4. Surface live ML insights (**Hybrid Recommendations**, **Daily Sales Forecasting**, **Customer RFM Segmentation**).
5. Offer hallucination-guarded **Generative AI** tools grounded directly in live MongoDB data.

---

## 2. Functional Requirements (SRS)

| ID | Role | Functional Requirement | Implemented Endpoint / Module |
|---|---|---|---|
| FR-01 | All Users | Register, log in, and authenticate via JWT Bearer tokens | `POST /api/v1/auth/register`, `POST /api/v1/auth/login` |
| FR-02 | Customer | Browse catalog, search by text, filter by category/price, sort, compare products | `GET /api/v1/products`, `Marketplace.jsx`, `CompareModel.jsx` |
| FR-03 | Customer | Manage persistent shopping cart and place orders with stock deduction | `GET/PUT /api/v1/cart`, `POST /api/v1/orders` |
| FR-04 | Customer | View order history, submit product ratings/reviews, and raise support queries per ordered item | `GET /api/v1/orders`, `POST /api/v1/reviews`, `POST /api/v1/support` |
| FR-05 | Customer | Interact with catalog-grounded AI Shopping Assistant | `POST /api/ai/chat`, `POST /api/v1/ai/chat` |
| FR-06 | Seller | Create/edit/delete product listings with automatic web image detection & AI copywriter | `POST/PUT/DELETE /api/v1/products`, `GET /api/v1/products/detect-image`, `POST /api/ai/generate-description` |
| FR-07 | Seller | Monitor store health (0–100%), recent customer orders, update fulfillment status, and resolve product support tickets | `GET /api/v1/orders`, `PATCH /api/v1/orders/{id}/status`, `PATCH /api/v1/support/{id}` |
| FR-08 | Admin | Manage users/sellers (approve/delete), view platform KPIs (0–100% scorecard), update global order status, run CSV/Excel ETL, and generate AI Executive Reports | `/api/v1/admin/*`, `/api/v1/etl-bi/*`, `GET /api/ai/executive-report` |

## 3. Non-Functional Requirements (SRS)
- **Security & RBAC:** Passwords hashed using `passlib[bcrypt]`; stateless HS256 JWT tokens; endpoint authorization enforced via `RoleChecker` (`admin`, `seller`, `customer`). Secrets kept outside Git via `.gitignore` and `.env.example`.
- **Reliability & Resilience:** GenAI services implement MongoDB SHA-256 response caching (`ai_cache`) and graceful HTTP 429 fallbacks; React app wraps routes in `ErrorBoundary.jsx`.
- **Scalability & Performance:** Async `motor` MongoDB driver for non-blocking I/O; Spark batch job (`spark_batch_etl.py`) for large transaction aggregations; Nginx reverse-proxy in Docker deployment.
- **Maintainability:** Modular FastAPI routers (`backend/app/routers/`), Pydantic v2 schema validation (`backend/app/models/schemas.py`), and automated `pytest` CI pipeline (`.github/workflows/ci.yml`).

---

## 4. System Architecture

```mermaid
flowchart LR
    U["Users (Customer / Seller / Admin)"] --> FE["React + Vite + Tailwind Frontend"]
    FE -->|"REST JSON + JWT"| NX["Nginx / FastAPI Gateway (:8000)"]
    NX --> AUTH["Auth & RBAC (JWT + bcrypt)"]
    NX --> CRUD["Marketplace Routers (Products, Cart, Orders, Reviews, Support, Admin)"]
    NX --> ML["ML Router (/api/v1/ml, /api/ml)"]
    NX --> GENAI["GenAI Router (/api/ai, /api/v1/ai)"]
    NX --> ETL["ETL & BI Router (/api/v1/etl-bi)"]

    CRUD --> MDB[("MongoDB Atlas / Local DB")]
    ML --> ART["Joblib Artifacts (Recommender, Forecaster, RFM)"]
    GENAI --> GEM["Google Gemini 2.5 Flash"]
    GENAI --> MDB
    ETL --> PD["Pandas Validator & Transformer"]
    ETL --> SPK["PySpark Batch ETL"]
    PD --> MDB
    SPK --> MDB
    PD --> S3["AWS S3 Report Bucket"]
    NX --> CW["AWS CloudWatch Logs"]
    LAM["AWS Lambda Daily Summary"] --> NX
```

---

## 5. Database Design & ER / Document Model

MongoDB (`smartcart_db`) uses 7 core collections defined and validated via `backend/app/models/schemas.py`:

```mermaid
erDiagram
    USERS ||--o{ PRODUCTS : "lists (seller_id)"
    USERS ||--|| CARTS : "owns (user_id)"
    USERS ||--o{ ORDERS : "places (user_id)"
    USERS ||--o{ REVIEWS : "writes (user_id)"
    USERS ||--o{ SUPPORT_TICKETS : "submits (user_id)"
    PRODUCTS ||--o{ REVIEWS : "receives (product_id)"
    ORDERS ||--o{ SUPPORT_TICKETS : "references (order_id)"
    PRODUCTS ||--o{ SUPPORT_TICKETS : "referenced in (product_id)"

    USERS {
        ObjectId _id PK
        string name
        string email
        string password
        string role
        datetime createdAt
    }

    PRODUCTS {
        ObjectId _id PK
        string title
        string description
        float price
        string category
        int stock
        string seller_id FK
        string imageUrl
        float rating
        int numReviews
        datetime createdAt
    }

    CARTS {
        ObjectId _id PK
        string user_id FK
        array items
        datetime updatedAt
    }

    ORDERS {
        ObjectId _id PK
        string user_id FK
        array seller_ids
        array items
        float total_amount
        string shipping_address
        string payment_method
        string status
        datetime createdAt
    }

    REVIEWS {
        ObjectId _id PK
        string product_id FK
        string user_id FK
        string user_name
        int rating
        string comment
        datetime createdAt
    }

    SUPPORT_TICKETS {
        ObjectId _id PK
        string user_id FK
        string order_id FK
        string product_id FK
        string seller_id FK
        string issue_type
        string subject
        string description
        string status
        string admin_note
        datetime createdAt
        datetime updatedAt
    }

    AI_CACHE {
        ObjectId _id PK
        string cache_key
        string service
        string response
        datetime createdAt
    }
```
