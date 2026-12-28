from pathlib import Path

import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATA_DIR = PROJECT_ROOT / "data"


def load_raw_data(data_dir=DEFAULT_DATA_DIR):
    data_dir = Path(data_dir)

    df_products = pd.read_csv(
        data_dir / "ml_products.csv"
    )

    df_transactions = pd.read_csv(
        data_dir / "ml_transactions.csv"
    )

    df_transactions["timestamp"] = pd.to_datetime(
        df_transactions["timestamp"]
    )

    return df_products, df_transactions


def build_rfm_features(
    df_transactions,
    reference_date=None
):
    if reference_date is None:
        reference_date = (
            df_transactions["timestamp"].max()
            + pd.Timedelta(days=1)
        )

    reference_date = pd.Timestamp(reference_date)

    rfm = df_transactions.groupby(
        "user_id"
    ).agg({
        "timestamp": lambda x: (
            reference_date - x.max()
        ).days,
        "transaction_id": "count",
        "total_amount": "sum"
    }).reset_index()

    rfm.columns = [
        "user_id",
        "recency",
        "frequency",
        "monetary"
    ]

    return rfm


def build_daily_sales_features(df_transactions):
    df_transactions = df_transactions.copy()

    df_transactions["date"] = (
        df_transactions["timestamp"].dt.floor("d")
    )

    daily_sales = df_transactions.groupby(
        "date"
    ).agg({
        "total_amount": "sum",
        "quantity": "sum",
        "transaction_id": "count"
    }).rename(columns={
        "transaction_id": "order_count"
    })

    # Preserve a continuous daily timeline.
    daily_sales = daily_sales.asfreq(
        "D",
        fill_value=0
    ).reset_index()

    daily_sales = daily_sales.sort_values(
        "date"
    ).reset_index(drop=True)

    daily_sales["day_of_week"] = (
        daily_sales["date"].dt.dayofweek
    )

    daily_sales["month"] = (
        daily_sales["date"].dt.month
    )

    daily_sales["is_weekend"] = (
        daily_sales["day_of_week"]
        .isin([5, 6])
        .astype(int)
    )

    for lag in [1, 7, 14]:
        daily_sales[f"sales_lag_{lag}"] = (
            daily_sales["total_amount"].shift(lag)
        )

    daily_sales["rolling_mean_7"] = (
        daily_sales["total_amount"]
        .shift(1)
        .rolling(window=7)
        .mean()
    )

    daily_sales["rolling_std_7"] = (
        daily_sales["total_amount"]
        .shift(1)
        .rolling(window=7)
        .std()
    )

    daily_sales = daily_sales.dropna().reset_index(
        drop=True
    )

    return daily_sales


def build_content_text_features(df_products):
    df_products = df_products.copy()

    df_products["combined_text"] = (
        df_products["title"].fillna("")
        + " "
        + df_products["category"].fillna("")
        + " "
        + df_products["description"].fillna("")
    )

    return df_products


if __name__ == "__main__":
    products, txs = load_raw_data()

    rfm = build_rfm_features(txs)
    sales = build_daily_sales_features(txs)
    content = build_content_text_features(products)

    print("=== RAW DATA ===")
    print("Products:", products.shape)
    print("Transactions:", txs.shape)

    print("\n=== RFM FEATURES ===")
    print(rfm.head())
    print("RFM Shape:", rfm.shape)

    print("\n=== DAILY SALES FEATURES ===")
    print(sales.head())
    print("Sales Features Shape:", sales.shape)

    print("\n=== CONTENT TEXT FEATURES ===")
    print(
        content[
            ["product_id", "combined_text"]
        ].head()
    )

    print("\nPreprocessing Completed Successfully!")
