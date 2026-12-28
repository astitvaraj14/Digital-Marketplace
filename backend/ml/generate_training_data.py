import os
import random
from pathlib import Path
from datetime import datetime, timedelta

import numpy as np
import pandas as pd


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATA_DIR = PROJECT_ROOT / "data"


def generate_datasets(
    data_dir=DEFAULT_DATA_DIR,
    num_products=50,
    num_users=200,
    num_transactions=2500
):
    os.makedirs(data_dir, exist_ok=True)

    random.seed(42)
    np.random.seed(42)

    categories = [
        "Electronics",
        "Home & Kitchen",
        "Apparel",
        "Books",
        "Fitness"
    ]

    adjectives = [
        "Smart",
        "Eco",
        "Pro",
        "Ultra",
        "Compact",
        "Ergonomic",
        "Wireless"
    ]

    nouns = [
        "Gadget",
        "Hub",
        "Wear",
        "Device",
        "Pack",
        "System",
        "Station"
    ]

    products = []

    for pid in range(1, num_products + 1):
        cat = random.choice(categories)

        title = (
            f"{random.choice(adjectives)} "
            f"{random.choice(nouns)} {pid}"
        )

        desc = (
            f"High-quality {title} belonging to "
            f"the {cat} category with advanced "
            "SmartCart AI integration."
        )

        price = round(random.uniform(10.0, 500.0), 2)

        products.append({
            "product_id": pid,
            "title": title,
            "category": cat,
            "description": desc,
            "price": price
        })

    df_products = pd.DataFrame(products)

    products_csv = os.path.join(
        data_dir,
        "ml_products.csv"
    )

    df_products.to_csv(
        products_csv,
        index=False
    )

    start_date = (
        datetime.now().replace(
            hour=0,
            minute=0,
            second=0,
            microsecond=0
        )
        - timedelta(days=180)
    )

    transactions = []

    for tid in range(1, num_transactions + 1):
        user_id = random.randint(1, num_users)

        product_id = random.randint(
            1, num_products
        )

        quantity = random.choices(
            [1, 2, 3, 4, 5],
            weights=[
                0.65, 0.20, 0.08, 0.05, 0.02
            ]
        )[0]

        unit_price = df_products.loc[
            df_products["product_id"] == product_id,
            "price"
        ].values[0]

        total_amount = round(
            quantity * unit_price,
            2
        )

        days_offset = random.randint(0, 179)

        timestamp = start_date + timedelta(
            days=days_offset,
            minutes=random.randint(0, 1439)
        )

        transactions.append({
            "transaction_id": tid,
            "user_id": user_id,
            "product_id": product_id,
            "quantity": quantity,
            "total_amount": total_amount,
            "timestamp": timestamp.strftime(
                "%Y-%m-%d %H:%M:%S"
            )
        })

    df_transactions = pd.DataFrame(
        transactions
    )

    transactions_csv = os.path.join(
        data_dir,
        "ml_transactions.csv"
    )

    df_transactions.to_csv(
        transactions_csv,
        index=False
    )

    print("Data Generation Complete!")
    print(f"Products: {len(df_products)}")
    print(f"Transactions: {len(df_transactions)}")
    print(
        "Unique Customers:",
        df_transactions["user_id"].nunique()
    )
    print(f"Products CSV: {products_csv}")
    print(f"Transactions CSV: {transactions_csv}")


if __name__ == "__main__":
    generate_datasets()
