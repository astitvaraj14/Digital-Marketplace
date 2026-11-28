
import datetime
from pymongo import MongoClient


class BIAggregator:
    def __init__(self, mongo_uri: str, db_name: str):
        self.client = MongoClient(mongo_uri)
        self.db = self.client[db_name]

    def compute_daily_kpis(self) -> dict:
        # Aggregate order revenue and volume
        pipeline = [
            {
                "$group": {
                    "_id": None,
                    "total_revenue": {"$sum": "$totalAmount"},
                    "total_orders": {"$sum": 1},
                    "average_order_value": {"$avg": "$totalAmount"}
                }
            }
        ]

        result = list(self.db.orders.aggregate(pipeline))

        stats = result[0] if result else {
            "total_revenue": 0.0,
            "total_orders": 0,
            "average_order_value": 0.0
        }

        # Count catalog products
        product_count = self.db.products.count_documents({})

        # Actual Product collection field is "stock"
        low_stock_count = self.db.products.count_documents({
            "stock": {"$lt": 10}
        })

        now = datetime.datetime.now(datetime.timezone.utc)

        # Construct BI analytics document
        bi_document = {
            "metric_date": now.strftime("%Y-%m-%d"),
            "calculated_at": now,
            "kpis": {
                "gross_revenue": round(
                    stats.get("total_revenue", 0.0), 2
                ),
                "order_volume": stats.get("total_orders", 0),
                "aov": round(
                    stats.get("average_order_value", 0.0), 2
                ),
                "total_catalog_items": product_count,
                "low_stock_alerts": low_stock_count
            }
        }

        # Store or update today's BI analytics
        self.db.bi_analytics.update_one(
            {"metric_date": bi_document["metric_date"]},
            {"$set": bi_document},
            upsert=True
        )

        return bi_document

    def close(self):
        self.client.close()


if __name__ == "__main__":
    import os
    from dotenv import load_dotenv

    load_dotenv()

    aggregator = BIAggregator(
        mongo_uri=os.getenv("MONGO_URI"),
        db_name=os.getenv("DB_NAME", "smartcart_member5_dev")
    )

    try:
        kpis = aggregator.compute_daily_kpis()
        print("BI Aggregation Completed Successfully!")
        print("Aggregated KPIs:")
        print(kpis["kpis"])
    finally:
        aggregator.close()
