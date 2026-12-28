from pathlib import Path

import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[2]

DEFAULT_DATA_DIR = PROJECT_ROOT / "data"


def get_cold_start_recommendations(
    data_dir=DEFAULT_DATA_DIR,
    top_n=5,
    category=None
):
    if top_n < 1:
        return []

    data_dir = Path(data_dir)

    products_path = (
        data_dir / "ml_products.csv"
    )

    tx_path = (
        data_dir / "ml_transactions.csv"
    )

    if (
        not products_path.exists()
        or not tx_path.exists()
    ):
        return []

    df_products = pd.read_csv(
        products_path
    )

    df_tx = pd.read_csv(
        tx_path
    )

    if category:
        df_products = df_products[
            df_products["category"]
            .str.strip()
            .str.lower()
            == category.strip().lower()
        ]

    if df_products.empty:
        return []

    pop_scores = df_tx.groupby(
        "product_id"
    ).agg({
        "quantity": "sum",
        "transaction_id": "count"
    }).reset_index()

    pop_scores["score"] = (
        pop_scores["quantity"] * 0.6
        + pop_scores["transaction_id"] * 0.4
    )

    merged = pd.merge(
        df_products,
        pop_scores,
        on="product_id",
        how="left"
    )

    score_columns = [
        "quantity",
        "transaction_id",
        "score"
    ]

    merged[score_columns] = (
        merged[score_columns].fillna(0)
    )

    top_items = merged.sort_values(
        by=["score", "product_id"],
        ascending=[False, True]
    ).head(top_n)

    return top_items[
        [
            "product_id",
            "title",
            "category",
            "price"
        ]
    ].to_dict(orient="records")


if __name__ == "__main__":
    print(
        "=== Popular Cold-Start Products ==="
    )

    recommendations = (
        get_cold_start_recommendations(
            top_n=5
        )
    )

    for rank, product in enumerate(
        recommendations,
        start=1
    ):
        print(f"{rank}. {product}")

    print(
        "\n=== Popular Electronics Products ==="
    )

    electronics = (
        get_cold_start_recommendations(
            top_n=3,
            category="Electronics"
        )
    )

    for rank, product in enumerate(
        electronics,
        start=1
    ):
        print(f"{rank}. {product}")
