from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

if __package__:
    from .preprocess import (
        load_raw_data,
        build_content_text_features
    )
else:
    from preprocess import (
        load_raw_data,
        build_content_text_features
    )


PROJECT_ROOT = Path(__file__).resolve().parents[2]

DEFAULT_DATA_DIR = PROJECT_ROOT / "data"

DEFAULT_ARTIFACT_DIR = (
    PROJECT_ROOT / "backend" / "ml_artifacts"
)


def build_co_purchase_matrix(
    df_transactions,
    pid_to_idx
):
    n_products = len(pid_to_idx)

    co_matrix = np.zeros(
        (n_products, n_products),
        dtype=float
    )

    user_groups = df_transactions.groupby(
        "user_id"
    )["product_id"].apply(set)

    for p_set in user_groups:
        p_list = sorted(
            p for p in p_set
            if p in pid_to_idx
        )

        for i in range(len(p_list)):
            for j in range(i + 1, len(p_list)):
                idx1 = pid_to_idx[p_list[i]]
                idx2 = pid_to_idx[p_list[j]]

                co_matrix[idx1, idx2] += 1
                co_matrix[idx2, idx1] += 1

    row_sums = co_matrix.sum(
        axis=1,
        keepdims=True
    )

    row_sums[row_sums == 0] = 1.0

    return co_matrix / row_sums


def evaluate_precision_at_k(
    df_transactions,
    content_cosine_sim,
    pid_to_idx,
    alpha=0.6,
    k=5
):
    if k < 1:
        raise ValueError("k must be positive.")

    train_indices = []
    test_cases = []

    for user_id, group in df_transactions.groupby(
        "user_id"
    ):
        group = group.sort_values(
            ["timestamp", "transaction_id"]
        )

        unique_products = list(
            dict.fromkeys(
                group["product_id"].tolist()
            )
        )

        if len(unique_products) < 2:
            train_indices.extend(
                group.index.tolist()
            )
            continue

        held_out_product = unique_products[-1]

        cutoff = group.loc[
            group["product_id"] == held_out_product,
            "timestamp"
        ].min()

        history = group[
            group["timestamp"] < cutoff
        ]

        if history.empty:
            train_indices.extend(
                group.index.tolist()
            )
            continue

        train_indices.extend(
            history.index.tolist()
        )

        seen_products = set(
            history["product_id"]
        )

        anchor_product = history.iloc[-1][
            "product_id"
        ]

        test_cases.append((
            anchor_product,
            held_out_product,
            seen_products
        ))

    if not test_cases:
        return {
            "precision_at_5": None,
            "hit_rate_at_5": None,
            "evaluated_users": 0
        }

    train_transactions = df_transactions.loc[
        train_indices
    ]

    co_matrix = build_co_purchase_matrix(
        train_transactions,
        pid_to_idx
    )

    evaluation_matrix = (
        alpha * content_cosine_sim
        + (1 - alpha) * co_matrix
    )

    idx_to_pid = {
        idx: pid
        for pid, idx in pid_to_idx.items()
    }

    precision_scores = []
    hit_scores = []

    for anchor, actual, seen in test_cases:
        if anchor not in pid_to_idx:
            continue

        if actual not in pid_to_idx:
            continue

        scores = evaluation_matrix[
            pid_to_idx[anchor]
        ]

        ranked_indices = np.argsort(
            -scores,
            kind="stable"
        )

        recommendations = [
            idx_to_pid[int(idx)]
            for idx in ranked_indices
            if idx_to_pid[int(idx)] not in seen
        ][:k]

        if not recommendations:
            continue

        hit = int(
            actual in recommendations
        )

        precision_scores.append(
            hit / k
        )

        hit_scores.append(hit)

    return {
        f"precision_at_{k}": (
            float(np.mean(precision_scores))
            if precision_scores else None
        ),
        f"hit_rate_at_{k}": (
            float(np.mean(hit_scores))
            if hit_scores else None
        ),
        "evaluated_users": len(hit_scores)
    }


def train_recommender_pipeline(
    data_dir=DEFAULT_DATA_DIR,
    artifact_dir=DEFAULT_ARTIFACT_DIR
):
    artifact_dir = Path(artifact_dir)

    artifact_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    df_products, df_transactions = (
        load_raw_data(data_dir)
    )

    df_products = (
        build_content_text_features(df_products)
        .sort_values("product_id")
        .reset_index(drop=True)
    )

    # 1. Content-Based TF-IDF Model

    tfidf = TfidfVectorizer(
        stop_words="english",
        max_features=500
    )

    tfidf_matrix = tfidf.fit_transform(
        df_products["combined_text"]
    )

    content_cosine_sim = cosine_similarity(
        tfidf_matrix,
        tfidf_matrix
    )

    # 2. Collaborative Co-Purchase Matrix

    product_ids = (
        df_products["product_id"].tolist()
    )

    pid_to_idx = {
        pid: idx
        for idx, pid in enumerate(product_ids)
    }

    co_matrix_norm = build_co_purchase_matrix(
        df_transactions,
        pid_to_idx
    )

    # 3. Hybrid Recommendation Matrix

    alpha = 0.6

    hybrid_matrix = (
        alpha * content_cosine_sim
        + (1 - alpha) * co_matrix_norm
    )

    # Exclude self-recommendation.

    np.fill_diagonal(
        hybrid_matrix,
        0.0
    )

    # 4. Recommendation Evaluation

    metrics = evaluate_precision_at_k(
        df_transactions,
        content_cosine_sim,
        pid_to_idx,
        alpha=alpha,
        k=5
    )

    # 5. Model Artifact

    artifacts = {
        "df_products": df_products,
        "pid_to_idx": pid_to_idx,
        "idx_to_pid": {
            idx: pid
            for pid, idx in pid_to_idx.items()
        },
        "tfidf_vectorizer": tfidf,
        "hybrid_matrix": hybrid_matrix,
        "alpha": alpha,
        "metrics": metrics
    }

    artifact_path = (
        artifact_dir
        / "recommender_pipeline.joblib"
    )

    joblib.dump(
        artifacts,
        artifact_path
    )

    print("=== Hybrid Recommender Trained ===")

    print(
        "Total Products:",
        len(product_ids)
    )

    print(
        "TF-IDF Matrix Shape:",
        tfidf_matrix.shape
    )

    print(
        "Content Similarity Shape:",
        content_cosine_sim.shape
    )

    print(
        "Co-Purchase Matrix Shape:",
        co_matrix_norm.shape
    )

    print(
        "Hybrid Matrix Shape:",
        hybrid_matrix.shape
    )

    print("Content Weight:", alpha)

    print(
        "Collaborative Weight:",
        round(1 - alpha, 2)
    )

    print("Evaluation Metrics:", metrics)

    print(
        "Artifact Saved:",
        artifact_path
    )

    return artifacts


def get_hybrid_recommendations(
    product_id,
    top_n=5,
    artifact_dir=DEFAULT_ARTIFACT_DIR
):
    if top_n < 1:
        return []

    artifact_path = (
        Path(artifact_dir)
        / "recommender_pipeline.joblib"
    )

    if not artifact_path.exists():
        return []

    artifacts = joblib.load(
        artifact_path
    )

    df_products = artifacts["df_products"]

    pid_to_idx = artifacts["pid_to_idx"]

    idx_to_pid = artifacts["idx_to_pid"]

    hybrid_matrix = artifacts["hybrid_matrix"]

    if product_id not in pid_to_idx:
        return []

    product_idx = pid_to_idx[product_id]

    scores = hybrid_matrix[product_idx]

    ranked_indices = np.argsort(
        -scores,
        kind="stable"
    )

    product_lookup = df_products.set_index(
        "product_id"
    )

    recommendations = []

    for idx in ranked_indices:
        idx = int(idx)

        if idx == product_idx:
            continue

        pid = idx_to_pid[idx]

        product = product_lookup.loc[pid]

        recommendations.append({
            "product_id": int(pid),
            "title": str(product["title"]),
            "category": str(product["category"]),
            "price": float(product["price"])
        })

        if len(recommendations) >= top_n:
            break

    return recommendations


if __name__ == "__main__":
    train_recommender_pipeline()

    print(
        "\n=== Sample Recommendations "
        "for Product ID 3 ==="
    )

    recommendations = (
        get_hybrid_recommendations(
            product_id=3,
            top_n=5
        )
    )

    for rank, product in enumerate(
        recommendations,
        start=1
    ):
        print(f"{rank}. {product}")
