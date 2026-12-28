# SmartCart AI — Data Engineering, Data Dictionary & EDA

## 1. Datasets & Data Sources

| Dataset / Collection | Location / Source | Records | Description |
|---|---|---|---|
| Synthetic Catalog CSV | `data/ml_products.csv` | 50 rows, 5 cols | Product catalog used for ML training (`generate_training_data.py`). |
| Synthetic Transactions CSV | `data/ml_transactions.csv` | 2,500 rows, 6 cols | 180-day synthetic order log across 200 users for ML forecasting & RFM. |
| Bulk Seller Upload CSV / XLSX | `backend/sample_data/sample_bulk_catalog.csv` | 500 rows, 6 cols | Sample seller inventory feed validated and cleaned by Pandas ETL. |
| Live MongoDB Collections | `smartcart_db` (`products`, `orders`, `users`, `reviews`, `support_tickets`) | 50 products, 29 orders, 5 users | Live marketplace database seeded by `backend/scripts/seed_demo_data.py` and updated via UI. |

---

## 2. Data Dictionary

### A. `data/ml_products.csv`
| Column | Type | Constraints / Range | Description |
|---|---|---|---|
| `product_id` | Integer | Unique, `1..50` | Surrogate product identifier |
| `title` | String | Non-empty | Product name |
| `category` | String | `Electronics`, `Fitness`, `Home & Kitchen`, `Apparel`, `Books` | Product category |
| `description` | String | Text | Item feature summary used for TF-IDF vectorization |
| `price` | Float | `13.18 – 486.83` | Product unit price |

### B. `data/ml_transactions.csv`
| Column | Type | Constraints / Range | Description |
|---|---|---|---|
| `transaction_id` | String/Int | Unique (`1..2500`) | Transaction identifier |
| `user_id` | Integer | `1..200` | Customer identifier |
| `product_id` | Integer | Foreign key to `ml_products` | Purchased item ID |
| `quantity` | Integer | `1..5` | Units purchased |
| `total_amount` | Float | `> 0` | Order line value (`price * quantity`) |
| `timestamp` | Datetime | `2026-06-03` to `2026-11-29` | Transaction UTC timestamp |

### C. `backend/sample_data/sample_bulk_catalog.csv` (Bulk Upload Schema)
| Column | Type | Validation Rules (`backend/etl/validator.py`) | Description |
|---|---|---|---|
| `sku` | String | Required, deduplicated | Stock keeping unit code |
| `title` | String | Required, stripped & title-normalized | Product listing title |
| `category` | String | Standardized (`Electronics`, `Home & Kitchen`, etc.) | Catalog category |
| `price` | Float | Coerced numeric, `> 0` (invalid rows dropped/flagged) | Listing price |
| `stock_quantity` | Integer | Non-negative (`>= 0`), nulls filled cleanly | Available inventory units |
| `description` | String | Optional text (defaulted if blank) | Listing description |

---

## 3. ETL Pipeline Architecture
1. **Extract:** Accepts CSV/XLSX upload via `POST /api/v1/etl-bi/upload-csv` (`backend/app/routers/etl_bi.py` / `backend/fastapi_service/routers/etl_bi.py`) or reads MongoDB `orders` & `products`.
2. **Validate & Clean (`backend/etl/validator.py` & `pandas_etl.py`):**
   - Drops/reports rows with missing required identifiers or non-positive prices.
   - Removes duplicate SKUs/records.
   - Standardizes category names and fills safe defaults for missing numeric fields.
   - Computes derived fields (`inventory_value = price * stock`, `order_value`, item counts).
3. **Load:** Inserts/upserts cleaned records into MongoDB (`products` / `etl_runs`) and exports CSV/BI snapshots optionally to AWS S3 (`backend/etl/report_exporter.py`).
4. **PySpark Batch Aggregation (`backend/etl/spark_batch_etl.py` & `seed_orders_and_run_spark.py`):**
   - Reads MongoDB orders & products into Spark DataFrames (run with Java 17).
   - Computes **Category-Wise Revenue** (`total_revenue`, `total_units_sold`, `order_count`) and **User Purchase Patterns**.

---

## 4. Exploratory Data Analysis (EDA) Summary

### ML Training Datasets (Measured from `data/ml_products.csv` & `data/ml_transactions.csv`)
- **Catalog Distribution (`50` products across 5 categories):**
  - `Electronics`: 14 (28%)
  - `Fitness`: 11 (22%)
  - `Home & Kitchen`: 10 (20%)
  - `Apparel`: 9 (18%)
  - `Books`: 6 (12%)
- **Price Statistics:** Min `13.18`, Mean `233.69`, Max `486.83`
- **Transaction Volume (`2,500` records, 180-day window):**
  - Unique Customers: `200` · Unique Products: `50`
  - Gross Synthetic Revenue: `930,019.98` · Mean Transaction Value: `372.01`

### Live Marketplace Catalog (Measured from `smartcart_db`)
- **Total Active Products:** `50` real India-friendly products across **6 categories**:
  - `Electronics`: 10 · `Home & Kitchen`: 8 · `Apparel`: 8 · `Fitness`: 8 · `Accessories`: 8 · `Books`: 8
- **Dashboard Aggregations (`GET /api/v1/etl-bi/dashboard-kpis` & `PerformanceScorecard.jsx`):**
  - Computes real-time Stock Health %, Order Fulfillment %, Customer Rating %, Support SLA %, and 100%-normalized Catalog Share by Category.
