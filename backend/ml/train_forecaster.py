from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor

from sklearn.metrics import (
    mean_squared_error,
    mean_absolute_error,
    r2_score
)

if __package__:
    from .preprocess import (
        load_raw_data,
        build_daily_sales_features
    )
else:
    from preprocess import (
        load_raw_data,
        build_daily_sales_features
    )


PROJECT_ROOT = Path(__file__).resolve().parents[2]

DEFAULT_DATA_DIR = PROJECT_ROOT / "data"

DEFAULT_ARTIFACT_DIR = (
    PROJECT_ROOT / "backend" / "ml_artifacts"
)


def calculate_metrics(y_actual, y_predicted):
    return {
        "rmse": float(
            np.sqrt(
                mean_squared_error(
                    y_actual,
                    y_predicted
                )
            )
        ),
        "mae": float(
            mean_absolute_error(
                y_actual,
                y_predicted
            )
        ),
        "r2": float(
            r2_score(
                y_actual,
                y_predicted
            )
        )
    }


def train_forecaster_pipeline(
    data_dir=DEFAULT_DATA_DIR,
    artifact_dir=DEFAULT_ARTIFACT_DIR
):
    artifact_dir = Path(artifact_dir)

    artifact_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    _, df_transactions = load_raw_data(
        data_dir
    )

    df_sales = (
        build_daily_sales_features(
            df_transactions.copy()
        )
        .sort_values("date")
        .reset_index(drop=True)
    )

    feature_cols = [
        "day_of_week",
        "month",
        "is_weekend",
        "sales_lag_1",
        "sales_lag_7",
        "sales_lag_14",
        "rolling_mean_7",
        "rolling_std_7"
    ]

    X = df_sales[feature_cols]

    y = df_sales["total_amount"]

    # Chronological 80:20 split.

    split_idx = int(len(df_sales) * 0.8)

    X_train = X.iloc[:split_idx]
    X_test = X.iloc[split_idx:]

    y_train = y.iloc[:split_idx]
    y_test = y.iloc[split_idx:]

    if len(X_train) < 2 or len(X_test) < 2:
        raise ValueError(
            "Insufficient forecasting data."
        )

    # Model 1: Linear Regression.

    lr = LinearRegression()

    lr.fit(X_train, y_train)

    lr_preds = lr.predict(X_test)

    # Model 2: Random Forest Regression.

    rf = RandomForestRegressor(
        n_estimators=100,
        random_state=42
    )

    rf.fit(X_train, y_train)

    rf_preds = rf.predict(X_test)

    # Evaluate both models.

    lr_metrics = calculate_metrics(
        y_test,
        lr_preds
    )

    rf_metrics = calculate_metrics(
        y_test,
        rf_preds
    )

    lr_rmse = lr_metrics["rmse"]

    rf_rmse = rf_metrics["rmse"]

    # Select the best model.

    if rf_rmse <= lr_rmse:
        best_model = rf
        best_name = "RandomForestRegressor"
    else:
        best_model = lr
        best_name = "LinearRegression"

    metrics = {
        "linear_regression": lr_metrics,
        "random_forest": rf_metrics,
        "selected_model": best_name
    }

    pipeline = {
        "model": best_model,
        "feature_cols": feature_cols,
        "metrics": metrics
    }

    artifact_path = (
        artifact_dir
        / "forecaster_pipeline.joblib"
    )

    joblib.dump(
        pipeline,
        artifact_path
    )

    print("=== Sales Forecasting Results ===")

    print(
        "Total Feature Records:",
        len(df_sales)
    )

    print(
        "Training Records:",
        len(X_train)
    )

    print(
        "Testing Records:",
        len(X_test)
    )

    print(
        "Training Date Range:",
        df_sales["date"].iloc[0],
        "to",
        df_sales["date"].iloc[split_idx - 1]
    )

    print(
        "Testing Date Range:",
        df_sales["date"].iloc[split_idx],
        "to",
        df_sales["date"].iloc[-1]
    )

    comparison = pd.DataFrame({
        "Linear Regression": lr_metrics,
        "Random Forest": rf_metrics
    }).T

    print("\nModel Comparison:")

    print(comparison.round(4))

    print("\nSelected Model:", best_name)

    best_predictions = (
        rf_preds
        if best_name == "RandomForestRegressor"
        else lr_preds
    )

    results = pd.DataFrame({
        "date": df_sales["date"]
        .iloc[split_idx:]
        .to_numpy(),
        "actual_sales": y_test.to_numpy(),
        "predicted_sales": best_predictions
    })

    print("\nActual vs Predicted Sales:")

    print(
        results.head(10)
        .round(2)
        .to_string(index=False)
    )

    print("\nArtifact Saved:", artifact_path)

    return metrics


def predict_sales(
    input_features,
    artifact_dir=DEFAULT_ARTIFACT_DIR
):
    artifact_path = (
        Path(artifact_dir)
        / "forecaster_pipeline.joblib"
    )

    if not artifact_path.exists():
        raise FileNotFoundError(
            "Forecaster artifact not found."
        )

    pipeline = joblib.load(
        artifact_path
    )

    feature_cols = pipeline["feature_cols"]

    missing = [
        feature
        for feature in feature_cols
        if feature not in input_features
    ]

    if missing:
        raise ValueError(
            f"Missing input features: {missing}"
        )

    df_input = pd.DataFrame([
        input_features
    ])[feature_cols]

    prediction = pipeline["model"].predict(
        df_input
    )[0]

    return {
        "predicted_sales": round(
            float(prediction),
            2
        ),
        "model_used": pipeline[
            "metrics"
        ]["selected_model"]
    }


if __name__ == "__main__":
    train_forecaster_pipeline()

    sample_input = {
        "day_of_week": 2,
        "month": 11,
        "is_weekend": 0,
        "sales_lag_1": 1550.50,
        "sales_lag_7": 1420.00,
        "sales_lag_14": 1380.25,
        "rolling_mean_7": 1490.10,
        "rolling_std_7": 85.50
    }

    print("\n=== Sample Sales Prediction ===")

    print("Input:", sample_input)

    print(
        "Prediction:",
        predict_sales(sample_input)
    )
