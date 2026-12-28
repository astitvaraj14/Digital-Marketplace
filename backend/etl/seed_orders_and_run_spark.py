
import os
import random
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from bson import ObjectId
from pymongo import MongoClient

try:
    from etl.spark_batch_etl import SparkBatchETL
except ImportError:
    from backend.etl.spark_batch_etl import SparkBatchETL

load_dotenv()

random.seed(42)


def seed_demo_orders(db):
    """Create repeatable demo orders in the development database."""

    products = list(db["products"].find({}))

    if not products:
        raise RuntimeError(
            "No products found. Run Pandas ETL first."
        )

    # Remove only orders created by this demo script.
    db["orders"].delete_many({"member5Demo": True})

    demo_customer_ids = [
        ObjectId() for _ in range(5)
    ]

    orders = []

    for index in range(20):
        customer_id = demo_customer_ids[index % 5]

        selected_products = random.sample(
            products,
            min(random.randint(1, 3), len(products))
        )

        items = []

        for product in selected_products:
            items.append({
                "product": product["_id"],
                "seller": ObjectId(),
                "name": product.get("name") or product.get("title", "Demo Product"),
                "price": float(product.get("price", 100)),
                "quantity": random.randint(1, 3)
            })

        total_amount = sum(
            item["price"] * item["quantity"]
            for item in items
        )

        created_at = datetime.now(timezone.utc) - timedelta(
            days=random.randint(0, 30)
        )

        orders.append({
            "customer": customer_id,
            "items": items,
            "totalAmount": round(total_amount, 2),
            "status": random.choice([
                "placed", "confirmed", "shipped", "delivered"
            ]),
            "shippingAddress": "Demo address - Test data",
            "createdAt": created_at,
            "updatedAt": created_at,
            "member5Demo": True
        })

    if orders:
        db["orders"].insert_many(orders)

    print("Demo orders created:", len(orders))
    print("Demo customers:", len(demo_customer_ids))


def main():
    mongo_uri = os.getenv("MONGO_URI") or os.getenv("MONGODB_URL")
    db_name = os.getenv("DB_NAME") or os.getenv("DATABASE_NAME", "smartcart_member5_dev")

    if not mongo_uri:
        raise ValueError("MONGO_URI is missing.")

    client = MongoClient(
        mongo_uri,
        serverSelectionTimeoutMS=10000
    )

    try:
        db = client[db_name]

        seed_demo_orders(db)

        print("\nStarting PySpark analytics...")

        spark_etl = SparkBatchETL()

        try:
            spark_etl.run()
        finally:
            spark_etl.close()

    finally:
        client.close()


if __name__ == "__main__":
    main()
