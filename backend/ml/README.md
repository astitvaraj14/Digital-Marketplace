# SmartCart AI — Machine Learning Module (Member 4)

## A. Project Overview

SmartCart AI is an intelligent multi-vendor e-commerce and predictive analytics platform. This Machine Learning module (developed independently on the `machine-learning` branch by Member 4) provides three core predictive capabilities backed by serialized `joblib` pipelines and FastAPI inference endpoints:

1. **Hybrid Product Recommendation Engine** (`TF-IDF` + cosine similarity + row-normalized collaborative co-purchase filtering) with a **popularity-based cold-start fallback**.
2. **Daily Sales & Revenue Forecasting** comparing `LinearRegression` and `RandomForestRegressor` on chronological time-series lag/rolling features.
3. **Customer RFM Segmentation** using `StandardScaler`, `KMeans` clustering selected by Silhouette Score, and median-based business segment labels.

> **Status Note:** All models are currently trained on synthetic training data (`data/ml_products.csv` and `data/ml_transactions.csv`) and served via the standalone `backend/ml_demo.py` application. Full multi-member integration and production deployment are pending.

---

## B. Technology Stack

Runtime: **Python 3.11.5** (isolated in `.venv/`)

Declared in `backend/requirements-ml.txt` with exact verified versions installed in `.venv`:

| Package | Requirement Specifier | Installed Version | Purpose |
|---|---|---|---|
| `numpy` | `>=1.26.4,<2.3` | `2.2.6` | Numerical arrays & matrix operations |
| `pandas` | `>=2.2.2,<3.0` | `2.3.3` | Dataframes, CSV I/O, RFM & time-series features |
| `scikit-learn` | `>=1.5.0,<1.8` | `1.7.2` | TF-IDF, cosine similarity, Linear/RF regressors, K-Means, scaler, metrics |
| `joblib` | `>=1.4.2,<2.0` | `1.6.0` | Model pipeline serialization & loading |
| `fastapi` | `>=0.115.0,<0.116.0` | `0.115.14` | ML inference REST router & OpenAPI docs |
| `pydantic` | `>=2.9.0,<2.11.0` | `2.10.6` | Request schema validation |
| `uvicorn[standard]` | `>=0.30.0,<0.32.0` | `0.31.1` | ASGI server |
| `requests` | `>=2.32.0,<3.0` | `2.34.2` | End-to-end API verification (`demo_verify.py`) |

---

## C. Dataset Details

Synthetic training datasets are generated deterministically (`random.seed(42)`, `np.random.seed(42)`) by `backend/ml/generate_training_data.py`:

- **Products**: `50` records across 5 categories (`Electronics`, `Home & Kitchen`, `Apparel`, `Books`, `Fitness`), prices uniformly sampled in `[10.0, 500.0]`.
- **Transactions**: `2,500` records spanning 180 days across `200` unique customers (`user_id` `1..200`), quantities `[1..5]` with weights `[0.65, 0.20, 0.08, 0.05, 0.02]`.

### CSV Schemas

- **`data/ml_products.csv`** `(50, 5)`: `product_id`, `title`, `category`, `description`, `price`
- **`data/ml_transactions.csv`** `(2500, 6)`: `transaction_id`, `user_id`, `product_id`, `quantity`, `total_amount`, `timestamp` (`%Y-%m-%d %H:%M:%S`)

### Feature Engineering (`backend/ml/preprocess.py`)

- **`load_raw_data()`**: Loads both CSVs and parses `timestamp` as `datetime`.
- **`build_rfm_features()`** → `(200, 4)`: Computes `recency` (days since last purchase relative to `max(timestamp) + 1 day`), `frequency` (transaction count), and `monetary` (sum of `total_amount`) per `user_id`.
- **`build_daily_sales_features()`** → `(166, 12)`: Aggregates daily `total_amount`, `quantity`, and `order_count` on a continuous daily calendar index (`asfreq("D", fill_value=0)`), then computes historical-only features (no current-day leakage): `day_of_week`, `month`, `is_weekend`, `sales_lag_1`, `sales_lag_7`, `sales_lag_14`, `rolling_mean_7` (`shift(1).rolling(7).mean()`), and `rolling_std_7` (`shift(1).rolling(7).std()`).
- **`build_content_text_features()`** → `(50, 6)`: Concatenates `title`, `category`, and `description` into `combined_text`.

---

## D. Hybrid Recommendation Engine

Implemented in `backend/ml/train_recommender.py` and `backend/ml/cold_start.py`; serialized to `backend/ml_artifacts/recommender_pipeline.joblib`.

1. **Content-Based Filtering**: `TfidfVectorizer(stop_words="english", max_features=500)` transforms `combined_text` into a `(50, 68)` TF-IDF matrix, producing a `(50, 50)` cosine similarity matrix $C$.
2. **Collaborative Co-Purchase Matrix**: Counts unique co-purchased product pairs per customer across `200` customers and applies row-sum normalization (zero rows guarded with `1.0`) to produce a `(50, 50)` matrix $P$.
3. **Hybrid Weighting**:
   $$H = 0.6\,C + 0.4\,P$$
   with `alpha = 0.6` (content weight `0.6`, collaborative weight `0.4`) and the diagonal zeroed (`np.fill_diagonal(hybrid_matrix, 0.0)`) to prevent self-recommendations.
4. **Ranked Retrieval**: Excludes the requested `product_id`, sorts remaining products by descending hybrid score, and returns the top-$N$ unique products.
5. **Cold-Start Fallback** (`backend/ml/cold_start.py`): Ranks products by popularity score:
   $$\text{score} = (\text{quantity} \times 0.6) + (\text{transaction\_count} \times 0.4)$$
   supporting optional case-insensitive category filtering and graceful empty fallback if datasets are missing.
6. **Held-Out Evaluation** (`evaluate_precision_at_k` on each customer's last chronologically distinct product):
   - **Precision@5**: `0.028` (`0.028000000000000004`)
   - **Hit Rate@5**: `0.14`
   - **Evaluated Customers**: `200`

*(Evaluation reflects held-out interactions on synthetic uniform data and does not establish real-world recommendation quality.)*

---

## E. Sales Forecasting

Implemented in `backend/ml/train_forecaster.py`; serialized to `backend/ml_artifacts/forecaster_pipeline.joblib`.

- **Input Features (8)**: `day_of_week`, `month`, `is_weekend`, `sales_lag_1`, `sales_lag_7`, `sales_lag_14`, `rolling_mean_7`, `rolling_std_7` (target: `total_amount`).
- **Chronological Split**: 80:20 without shuffling (`132` training records, `34` testing records on `166` consecutive daily records).
- **Candidate Models**: `LinearRegression` and `RandomForestRegressor(n_estimators=100, random_state=42)`.
- **Selection Criterion**: Lowest test RMSE.

### Verified Metrics (`model_metrics.json`)

| Model | RMSE | MAE | R² |
|---|---:|---:|---:|
| Linear Regression | `2323.6284` | `1661.6869` | `-0.0102` |
| Random Forest | `2455.6496` | `1784.5991` | `-0.1283` |

- **Selected Model**: `LinearRegression`
- **Interpretation**: Negative $R^2$ values indicate weak predictive signal on the uniformly sampled synthetic daily transactions (worse than predicting the test-set mean). Additionally, because the same chronological split is used to compare and select the model, this is not an independent final holdout evaluation.

---

## F. Customer Segmentation

Implemented in `backend/ml/train_segmentation.py`; serialized to `backend/ml_artifacts/segmentation_pipeline.joblib`.

- **Features**: `recency`, `frequency`, `monetary` across `200` customers (`(200, 3)`), standardized via `StandardScaler`.
- **Clustering**: `KMeans(n_clusters=K, random_state=42, n_init=10)` evaluated for $K \in \{3, 4, 5\}$; best $K$ selected by highest Silhouette Score:
  - $K = 3$: `0.3523` (Selected)
  - $K = 4$: `0.2980`
  - $K = 5$: `0.3064`
- **Business Segment Labeling (Median-Based Rules)**:
  - `VIP / High Value`: cluster `avg_monetary > median_monetary` **and** `avg_recency < median_recency` (`80` customers, cluster `0`)
  - `At-Risk / Inactive`: cluster `avg_recency > median_recency` (`30` customers, cluster `1`)
  - `Regular Customer`: all remaining clusters (`90` customers, cluster `2`)

---

## G. Installation and Execution (Windows PowerShell)

1. **Create virtual environment (select Python 3.11)**:
   ```powershell
   python -m venv .venv
   ```
   *(If multiple Python versions are installed, invoke Python 3.11 explicitly, e.g. `py -3.11 -m venv .venv` or `& "<path-to-python3.11>\python.exe" -m venv .venv`.)*

2. **Install ML dependencies**:
   ```powershell
   .\.venv\Scripts\python.exe -m pip install -r backend/requirements-ml.txt
   ```

3. **Train all models reusing existing datasets**:
   ```powershell
   .\.venv\Scripts\python.exe backend/ml/run_all_training.py --reuse-data
   ```

4. **Generate fresh synthetic datasets and retrain all models**:
   ```powershell
   .\.venv\Scripts\python.exe backend/ml/run_all_training.py
   ```
   > **Warning:** Running `run_all_training.py` without `--reuse-data` overwrites `data/ml_products.csv`, `data/ml_transactions.csv`, all `.joblib` files in `backend/ml_artifacts/`, and `model_metrics.json`.

5. **Start standalone ML FastAPI server**:
   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn ml_demo:app --app-dir backend --host 127.0.0.1 --port 8001
   ```

6. **Run end-to-end API verification**:
   ```powershell
   .\.venv\Scripts\python.exe backend/ml/demo_verify.py --base-url http://127.0.0.1:8001/api/ml
   ```

---

## H. API Documentation

- **Swagger UI**: `http://127.0.0.1:8001/docs`
- **Health Root**: `GET http://127.0.0.1:8001/` → `{"status": "Online", "system": "SmartCart AI", "service": "Machine Learning"}`

### 1. Product Recommendations — `GET /api/ml/recommend/{product_id}?top_n=5`
- **Path / Query Params**: `product_id: int`, `top_n: int` (default `5`, constraints `1 <= top_n <= 20`; invalid values return `422`).
- **Response (`200`, known `product_id=3`, `top_n=3`)**:
  ```json
  {
    "source": "hybrid_model",
    "product_id": 3,
    "recommendations": [
      {"product_id": 5, "title": "Smart Pack 5", "category": "Fitness", "price": 107.43},
      {"product_id": 13, "title": "Smart Pack 13", "category": "Books", "price": 153.66},
      {"product_id": 1, "title": "Smart System 1", "category": "Electronics", "price": 144.76}
    ]
  }
  ```
- **Response (`200`, unknown `product_id=999999`, `top_n=3`)**:
  ```json
  {
    "source": "cold_start_fallback",
    "recommendations": [
      {"product_id": 42, "title": "Compact Station 42", "category": "Home & Kitchen", "price": 461.99},
      {"product_id": 8, "title": "Ergonomic Device 8", "category": "Home & Kitchen", "price": 176.72},
      {"product_id": 10, "title": "Ultra Gadget 10", "category": "Electronics", "price": 185.9}
    ]
  }
  ```
- **Errors**: `422` (invalid types or `top_n` outside `[1, 20]`), `503` (corrupt/unreadable model artifact).

### 2. Daily Sales Forecast — `POST /api/ml/forecast`
- **Validation Rules** (`ForecastInput`, `allow_inf_nan=False`):
  - `day_of_week: int` (`0..6`), `month: int` (`1..12`), `is_weekend: int` (`0..1`)
  - `sales_lag_1`, `sales_lag_7`, `sales_lag_14`, `rolling_mean_7`, `rolling_std_7`: `float >= 0`
- **Request Example**:
  ```json
  {
    "day_of_week": 2,
    "month": 11,
    "is_weekend": 0,
    "sales_lag_1": 1550.50,
    "sales_lag_7": 1420.00,
    "sales_lag_14": 1380.25,
    "rolling_mean_7": 1490.10,
    "rolling_std_7": 85.50
  }
  ```
- **Response (`200`)**:
  ```json
  {
    "predicted_sales": 5798.3,
    "model_used": "LinearRegression"
  }
  ```
- **Errors**: `422` (missing fields, `NaN`/`Inf`, or out-of-range values), `503` (missing/invalid artifact or non-finite prediction).

### 3. Customer RFM Segmentation — `POST /api/ml/segment`
- **Validation Rules** (`RFMInput`, `allow_inf_nan=False`):
  - `recency: float >= 0`, `frequency: float >= 0`, `monetary: float >= 0`
- **Request Example**:
  ```json
  {
    "recency": 5.0,
    "frequency": 12.0,
    "monetary": 1450.0
  }
  ```
- **Response (`200`)**:
  ```json
  {
    "cluster_id": 2,
    "segment_label": "Regular Customer"
  }
  ```
- **Errors**: `422` (missing fields, negative values, or `NaN`/`Inf`), `503` (missing/invalid artifact).

---

## I. Integration Instructions for Member 2 (Python Backend)

The shared FastAPI backend resides on the `python-backend` branch. After merging branches, register `backend/app/routers/ml.py` in Member 2's `backend/app/main.py` without replacing `main.py`:

```python
from app.routers import ml

app.include_router(
    ml.router,
    prefix="/api"
)
```

- If the shared app mounts routers under `/api/v1` (as currently configured in `python-backend`), coordinate with Member 1 so `prefix` matches the frontend base URL without creating duplicate `/api/api/...` prefixes.
- Preserve all existing authentication, CORS, database lifespan hooks, and routers.
- Merge the ML dependencies from `backend/requirements-ml.txt` into the shared `backend/requirements.txt`.
- Ensure `backend/` is on `PYTHONPATH` (or `--app-dir backend`) so `from ml.cold_start import get_cold_start_recommendations` resolves, and ensure `backend/ml_artifacts/` and `data/` are present at runtime.
- Apply JWT auth / `RoleChecker` guards in the integrated app where appropriate (e.g., restricting `/forecast` and `/segment` to `seller`/`admin` roles). Note that standalone `ml_demo.py` has **no authentication** and is for isolated ML verification only.

---

## J. Integration Instructions for Member 1 (Frontend)

- **Product Details / Related Products**: Call `GET /api/ml/recommend/{product_id}?top_n=5` and render `response.data.recommendations` (`product_id`, `title`, `category`, `price`). Note that `origin/frontend-development`'s `RecommendedProducts.jsx` currently calls `/ml/recommendations` without a `product_id` and expects `id` — align either the component path/key (`product_id`) or add an integration wrapper.
- **Seller / Admin Sales Analytics**: Call `POST /api/ml/forecast` with the 8 historical lag/rolling features derived from recent sales records and display `predicted_sales` and `model_used` (replacing static mock series in `MLAnalyticsSection.jsx`).
- **Admin / Customer Analytics**: Call `POST /api/ml/segment` with customer `{ recency, frequency, monetary }` metrics and display `segment_label` / `cluster_id`.

---

## K. Deployment Instructions for Member 6 (Cloud / DevOps)

- **Python Runtime**: Python `3.11` (tested with `3.11.5`).
- **Dependency File**: `backend/requirements-ml.txt` (compatible with `fastapi>=0.115.0,<0.116.0`, `pydantic>=2.9.0,<2.11.0`, `uvicorn[standard]>=0.30.0,<0.32.0`).
- **Required Runtime Files**:
  - `backend/ml_artifacts/recommender_pipeline.joblib`
  - `backend/ml_artifacts/forecaster_pipeline.joblib`
  - `backend/ml_artifacts/segmentation_pipeline.joblib`
  - `backend/ml_artifacts/model_metrics.json`
  - `data/ml_products.csv`, `data/ml_transactions.csv`
- **Entrypoints**:
  - Standalone ML service: `uvicorn ml_demo:app --app-dir backend --host 0.0.0.0 --port 8001`
  - Integrated service: Member 2's `backend/app/main.py` once `ml.router` is registered.
- **Verification Command**: `python backend/ml/demo_verify.py --base-url http://<host>:<port>/api/ml`
- **Security Note**: `joblib.load()` executes pickle deserialization; load only locally generated, trusted artifacts inside `backend/ml_artifacts/`.

---

## L. Current Limitations

- **Synthetic Training Data**: All training and evaluation use synthetic CSVs (`50` products, `2,500` transactions, `200` users).
- **Low Recommendation Accuracy**: Held-out `Precision@5` (`0.028`) and `Hit Rate@5` (`0.14`) reflect random synthetic interactions and do **not** establish real-world recommendation quality.
- **Negative Forecasting $R^2$**: Both `LinearRegression` (`-0.0102`) and `RandomForestRegressor` (`-0.1283`) yield negative $R^2$ on the synthetic test split; additionally, unconstrained `LinearRegression` can produce negative predictions on extreme inputs.
- **Modest Cluster Separation**: K-Means achieved a Silhouette Score of `0.3523` at $K = 3$ on synthetic RFM distributions.
- **Catalog ID Mismatch**: Synthetic integer `product_id` values (`1..50`) must be mapped to MongoDB `ObjectId` product IDs (or models must be retrained on the live marketplace catalog) before production recommendations.
- **Feature Derivation Required in Production**: `/api/ml/forecast` requires callers/backend services to supply historical lag/rolling features, and `/api/ml/segment` requires pre-computed customer RFM metrics from real order history.
- **Retraining & Integration Pending**: Models must be retrained on real marketplace transactions once collected; full multi-member backend/frontend integration is pending, and the standalone ML service is not deployed publicly or production-ready.
