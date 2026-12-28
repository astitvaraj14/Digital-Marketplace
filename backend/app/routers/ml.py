import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from fastapi import (
    APIRouter,
    HTTPException,
    Query
)

from pydantic import (
    BaseModel,
    ConfigDict,
    Field
)

try:
    from ml.cold_start import get_cold_start_recommendations
except ImportError:
    from backend.ml.cold_start import get_cold_start_recommendations


router = APIRouter(
    prefix="/ml",
    tags=["Machine Learning"]
)

BACKEND_DIR = Path(
    __file__
).resolve().parents[2]

PROJECT_ROOT = BACKEND_DIR.parent

ARTIFACT_DIR = (
    BACKEND_DIR / "ml_artifacts"
)

DATA_DIR = PROJECT_ROOT / "data"

RECOMMENDER_PATH = (
    ARTIFACT_DIR
    / "recommender_pipeline.joblib"
)

FORECASTER_PATH = (
    ARTIFACT_DIR
    / "forecaster_pipeline.joblib"
)

SEGMENTATION_PATH = (
    ARTIFACT_DIR
    / "segmentation_pipeline.joblib"
)


class ForecastInput(BaseModel):

    model_config = ConfigDict(
        allow_inf_nan=False
    )

    day_of_week: int = Field(
        ge=0,
        le=6
    )

    month: int = Field(
        ge=1,
        le=12
    )

    is_weekend: int = Field(
        ge=0,
        le=1
    )

    sales_lag_1: float = Field(ge=0)

    sales_lag_7: float = Field(ge=0)

    sales_lag_14: float = Field(ge=0)

    rolling_mean_7: float = Field(ge=0)

    rolling_std_7: float = Field(ge=0)


class RFMInput(BaseModel):

    model_config = ConfigDict(
        allow_inf_nan=False
    )

    recency: float = Field(ge=0)

    frequency: float = Field(ge=0)

    monetary: float = Field(ge=0)


def load_artifact(path):

    if not path.exists():
        raise HTTPException(
            status_code=503,
            detail=f"Model artifact not found: {path.name}"
        )

    try:
        return joblib.load(path)

    except Exception:
        raise HTTPException(
            status_code=503,
            detail=f"Unable to load model: {path.name}"
        )


@router.get("/recommend/{product_id}")
def recommend(
    product_id: int,
    top_n: int = Query(
        default=5,
        ge=1,
        le=20
    )
):

    if not RECOMMENDER_PATH.exists():

        return {
            "source": "cold_start",
            "recommendations":
                get_cold_start_recommendations(
                    data_dir=str(DATA_DIR),
                    top_n=top_n
                )
        }

    rec_data = load_artifact(
        RECOMMENDER_PATH
    )

    pid_to_idx = rec_data["pid_to_idx"]

    idx_to_pid = rec_data["idx_to_pid"]

    hybrid_matrix = rec_data[
        "hybrid_matrix"
    ]

    df_products = rec_data[
        "df_products"
    ]

    if product_id not in pid_to_idx:

        return {
            "source": "cold_start_fallback",
            "recommendations":
                get_cold_start_recommendations(
                    data_dir=str(DATA_DIR),
                    top_n=top_n
                )
        }

    idx = pid_to_idx[product_id]

    scores = [
        (i, float(score))
        for i, score in
        enumerate(hybrid_matrix[idx])
        if i != idx
    ]

    scores = sorted(
        scores,
        key=lambda item: item[1],
        reverse=True
    )[:top_n]

    rec_ids = [
        idx_to_pid[i]
        for i, _ in scores
    ]

    columns = [
        "product_id",
        "title",
        "category",
        "price"
    ]

    products = (
        df_products
        .set_index("product_id")
        .loc[rec_ids]
        .reset_index()
    )

    recommendations = products[
        columns
    ].to_dict(orient="records")

    return {
        "source": "hybrid_model",
        "product_id": product_id,
        "recommendations": recommendations
    }


@router.post("/forecast")
def forecast_sales(
    payload: ForecastInput
):

    pipeline = load_artifact(
        FORECASTER_PATH
    )

    model = pipeline["model"]

    feature_cols = pipeline[
        "feature_cols"
    ]

    df_input = pd.DataFrame([
        payload.model_dump()
    ])[feature_cols]

    prediction = float(
        model.predict(df_input)[0]
    )

    if not np.isfinite(prediction):
        raise HTTPException(
            status_code=503,
            detail="Model returned an invalid prediction."
        )

    return {
        "predicted_sales": round(
            prediction,
            2
        ),
        "model_used": pipeline[
            "metrics"
        ]["selected_model"]
    }


@router.post("/segment")
def segment_customer(
    payload: RFMInput
):

    pipeline = load_artifact(
        SEGMENTATION_PATH
    )

    scaler = pipeline["scaler"]

    kmeans = pipeline["kmeans"]

    segment_map = pipeline[
        "segment_map"
    ]

    X = pd.DataFrame([
        payload.model_dump()
    ])[pipeline["features"]]

    X_scaled = scaler.transform(X)

    cluster = int(
        kmeans.predict(X_scaled)[0]
    )

    return {
        "cluster_id": cluster,
        "segment_label": segment_map.get(
            cluster,
            "Standard Customer"
        )
    }


@router.get("/metrics")
def get_model_metrics():
    metrics_path = ARTIFACT_DIR / "model_metrics.json"
    if not metrics_path.exists():
        raise HTTPException(
            status_code=404,
            detail="model_metrics.json not found",
        )
    with open(metrics_path, encoding="utf-8") as fh:
        return json.load(fh)

