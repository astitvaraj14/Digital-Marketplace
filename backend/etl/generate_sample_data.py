
import os
import random
import pandas as pd


def generate_dirty_catalog(num_rows: int = 500) -> pd.DataFrame:
    random.seed(42)

    categories = [
        "Electronics",
        "Home & Kitchen",
        "Apparel",
        "Books",
        "Beauty",
        None,
        "",
        "electronics",
        " HOME & KITCHEN "
    ]

    data = []

    for i in range(1, num_rows + 1):

        # Introduce duplicate SKUs
        is_duplicate = random.random() < 0.05
        sku_id = f"PROD-{(i - 1 if is_duplicate else i):04d}"

        # Introduce missing SKUs
        if random.random() < 0.03:
            sku_id = None

        # Introduce invalid prices
        raw_price = random.choice([
            round(random.uniform(5.0, 500.0), 2),
            -15.00,
            "INVALID_PRICE",
            None
        ])

        # Introduce missing and inconsistent categories
        category = random.choice(categories)

        # Introduce invalid stock quantities
        stock = random.choice([
            random.randint(0, 200),
            -5,
            "OUT_OF_STOCK"
        ])

        data.append({
            "sku": sku_id,
            "title": f"Sample Product {i}",
            "category": category,
            "price": raw_price,
            "stock_quantity": stock,
            "description": (
                f"Description for product {i} "
                "with optional extra parameters."
            )
        })

    df = pd.DataFrame(data)

    # Create output directory
    os.makedirs("sample_data", exist_ok=True)

    # Generate CSV and Excel files
    df.to_csv(
        "sample_data/sample_bulk_catalog.csv",
        index=False
    )

    df.to_excel(
        "sample_data/sample_bulk_catalog.xlsx",
        index=False
    )

    print(f"Successfully generated {num_rows} catalog records.")
    print("CSV: sample_data/sample_bulk_catalog.csv")
    print("Excel: sample_data/sample_bulk_catalog.xlsx")

    print("\nFirst five records:")
    print(df.head())

    return df


if __name__ == "__main__":
    generate_dirty_catalog()
