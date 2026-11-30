from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

if __package__:
    from .preprocess import (
        load_raw_data,
        build_rfm_features
    )
else:
    from preprocess import (
        load_raw_data,
        build_rfm_features
    )


PROJECT_ROOT = Path(__file__).resolve().parents[2]

DEFAULT_DATA_DIR = PROJECT_ROOT / "data"

DEFAULT_ARTIFACT_DIR = (
    PROJECT_ROOT / "backend" / "ml_artifacts"
)


def train_segmentation_pipeline(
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

    rfm = build_rfm_features(
        df_transactions
    )

    features = [
        "recency",
        "frequency",
        "monetary"
    ]

    X = rfm[features]

    # Scale RFM features.

    scaler = StandardScaler()

    X_scaled = scaler.fit_transform(X)

    # Find the best number of clusters.

    best_k = None
    best_score = -np.inf
    best_kmeans = None

    silhouette_scores = {}

    for k in range(3, 6):
        if len(X_scaled) <= k:
            continue

        kmeans = KMeans(
            n_clusters=k,
            random_state=42,
            n_init=10
        )

        labels = kmeans.fit_predict(
            X_scaled
        )

        unique_labels = len(
            np.unique(labels)
        )

        if (
            unique_labels < 2
            or unique_labels >= len(X_scaled)
        ):
            continue

        score = float(
            silhouette_score(
                X_scaled,
                labels
            )
        )

        silhouette_scores[k] = score

        if score > best_score:
            best_score = score
            best_k = k
            best_kmeans = kmeans

    if best_kmeans is None:
        raise ValueError(
            "Unable to train a valid KMeans model."
        )

    # Assign clusters.

    rfm["cluster"] = best_kmeans.labels_

    cluster_summary = (
        rfm.groupby("cluster")[features]
        .mean()
        .to_dict(orient="index")
    )

    median_monetary = rfm[
        "monetary"
    ].median()

    median_recency = rfm[
        "recency"
    ].median()

    # Assign business-friendly labels.

    segment_map = {}

    for cid, stats in cluster_summary.items():

        if (
            stats["monetary"] > median_monetary
            and stats["recency"] < median_recency
        ):
            segment_map[int(cid)] = (
                "VIP / High Value"
            )

        elif stats["recency"] > median_recency:
            segment_map[int(cid)] = (
                "At-Risk / Inactive"
            )

        else:
            segment_map[int(cid)] = (
                "Regular Customer"
            )

    rfm["segment_label"] = rfm[
        "cluster"
    ].map(segment_map)

    # Serialize the segmentation pipeline.

    pipeline = {
        "scaler": scaler,
        "kmeans": best_kmeans,
        "segment_map": segment_map,
        "features": features,
        "silhouette_score": float(best_score),
        "silhouette_scores": silhouette_scores,
        "selected_k": int(best_k)
    }

    artifact_path = (
        artifact_dir
        / "segmentation_pipeline.joblib"
    )

    joblib.dump(
        pipeline,
        artifact_path
    )

    print(
        "=== Customer Segmentation Results ==="
    )

    print(
        "Total Customers:",
        len(rfm)
    )

    print(
        "RFM Feature Shape:",
        X.shape
    )

    print(
        "Scaled Feature Shape:",
        X_scaled.shape
    )

    print("\nSilhouette Score Comparison:")

    for k, score in silhouette_scores.items():
        print(f"K = {k}: {score:.4f}")

    print("\nSelected K:", best_k)

    print(
        "Best Silhouette Score:",
        round(best_score, 4)
    )

    print("\nCluster Summary:")

    summary = rfm.groupby("cluster").agg(
        customers=("user_id", "count"),
        avg_recency=("recency", "mean"),
        avg_frequency=("frequency", "mean"),
        avg_monetary=("monetary", "mean")
    )

    summary["segment_label"] = [
        segment_map[int(cid)]
        for cid in summary.index
    ]

    print(summary.round(2))

    print("\nCustomer Segment Distribution:")

    print(
        rfm["segment_label"].value_counts()
    )

    print("\nSample Customer Segments:")

    print(
        rfm.head(10)
        .to_string(index=False)
    )

    print("\nArtifact Saved:", artifact_path)

    return pipeline


def predict_customer_segment(
    recency,
    frequency,
    monetary,
    artifact_dir=DEFAULT_ARTIFACT_DIR
):
    artifact_path = (
        Path(artifact_dir)
        / "segmentation_pipeline.joblib"
    )

    if not artifact_path.exists():
        raise FileNotFoundError(
            "Segmentation artifact not found."
        )

    pipeline = joblib.load(
        artifact_path
    )

    X = pd.DataFrame(
        [[recency, frequency, monetary]],
        columns=pipeline["features"]
    )

    X_scaled = pipeline["scaler"].transform(
        X
    )

    cluster = int(
        pipeline["kmeans"].predict(
            X_scaled
        )[0]
    )

    return {
        "cluster_id": cluster,
        "segment_label": pipeline[
            "segment_map"
        ].get(
            cluster,
            "Standard Customer"
        )
    }


if __name__ == "__main__":
    train_segmentation_pipeline()

    print("\n=== Sample Customer Prediction ===")

    sample_customer = {
        "recency": 5.0,
        "frequency": 12.0,
        "monetary": 1450.0
    }

    print("Input:", sample_customer)

    print(
        "Prediction:",
        predict_customer_segment(
            **sample_customer
        )
    )
