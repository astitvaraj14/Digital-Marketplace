
import os
import uuid
from datetime import datetime, timezone

import boto3
import pandas as pd
from dotenv import load_dotenv
from pymongo import MongoClient, UpdateOne

try:
    from etl.validator import IngestValidator
except ImportError:
    from backend.etl.validator import IngestValidator

load_dotenv()


class PandasETL:
    """Batch catalog ETL: validate, clean, archive and upsert products."""

    def __init__(self):
        self.mongo_uri = os.getenv("MONGO_URI") or os.getenv("MONGODB_URL")
        self.db_name = os.getenv("DB_NAME") or os.getenv("DATABASE_NAME", "smartcart_member5_dev")
        self.s3_bucket = os.getenv("AWS_S3_BUCKET")

        self.client = None
        self.db = None

        if self.mongo_uri:
            self.client = MongoClient(
                self.mongo_uri,
                serverSelectionTimeoutMS=10000
            )
            self.db = self.client[self.db_name]

    def read_file(self, file_path):
        """Read CSV or Excel catalog."""
        extension = os.path.splitext(file_path)[1].lower()

        if extension == ".csv":
            return pd.read_csv(file_path)

        if extension in [".xlsx", ".xls"]:
            return pd.read_excel(file_path)

        raise ValueError("Only CSV and Excel files are supported.")

    def archive_to_s3(self, file_path, run_id):
        """Archive the original input to S3 when configured."""
        if not self.s3_bucket:
            return {"archived": False, "reason": "S3 not configured"}

        s3 = boto3.client("s3")
        file_name = os.path.basename(file_path)
        key = f"raw-catalog/{run_id}/{file_name}"

        s3.upload_file(file_path, self.s3_bucket, key)

        return {
            "archived": True,
            "bucket": self.s3_bucket,
            "key": key
        }

    @staticmethod
    def transform_records(records):
        """Map ingestion fields to the existing marketplace Product fields."""
        products = []

        for record in records:
            clean_title = str(record["title"]).strip()
            products.append({
                "sku": str(record["sku"]).strip(),
                "title": clean_title,
                "name": clean_title,
                "category": str(record["category"]).strip(),
                "price": float(record["price"]),
                "stock": int(record["stock_quantity"]),
                "description": str(record.get("description") or ""),
                "isActive": True,
                "status": "active"
            })

        return products

    def upsert_products(self, products):
        """Insert new products or update existing products by SKU."""
        if self.db is None:
            raise RuntimeError("MongoDB is not configured.")

        if not products:
            return 0

        collection = self.db["products"]

        operations = [
            UpdateOne(
                {"sku": product["sku"]},
                {"$set": product},
                upsert=True
            )
            for product in products
        ]

        result = collection.bulk_write(operations, ordered=False)

        return result.upserted_count + result.modified_count

    def run(self, file_path):
        """Execute one complete batch ETL run."""
        run_id = str(uuid.uuid4())
        started_at = datetime.now(timezone.utc)

        raw_df = self.read_file(file_path)
        total_records = len(raw_df)

        # Remove duplicate SKUs, keeping the first occurrence.
        if "sku" in raw_df.columns:
            raw_df = raw_df.drop_duplicates(
                subset=["sku"],
                keep="first"
            )

        valid_records, rejected_records = (
            IngestValidator.validate_dataframe(raw_df)
        )

        products = self.transform_records(valid_records)

        archive_result = self.archive_to_s3(file_path, run_id)
        upserted_count = self.upsert_products(products)

        completed_at = datetime.now(timezone.utc)

        metrics = {
            "run_id": run_id,
            "source_file": os.path.basename(file_path),
            "total_records": total_records,
            "records_after_deduplication": len(raw_df),
            "valid_records": len(valid_records),
            "rejected_records": len(rejected_records),
            "upserted_records": upserted_count,
            "started_at": started_at,
            "completed_at": completed_at,
            "status": "completed",
            "s3_archive": archive_result,
            "rejected_data": rejected_records
        }

        self.db["etl_runs"].insert_one(metrics)

        return metrics

    def close(self):
        if self.client:
            self.client.close()


if __name__ == "__main__":
    etl = PandasETL()

    try:
        result = etl.run("sample_data/sample_bulk_catalog.csv")

        print("\nETL RUN COMPLETED")
        for key, value in result.items():
            if key != "rejected_data":
                print(f"{key}: {value}")

    finally:
        etl.close()
