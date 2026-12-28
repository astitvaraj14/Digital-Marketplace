
import os
import io
from datetime import datetime, timezone

import boto3
import pandas as pd
from bson import ObjectId
from dotenv import load_dotenv
from pymongo import MongoClient


load_dotenv()


class ReportExporter:
    def __init__(self, mongo_uri=None, db_name=None, s3_bucket=None):
        mongo_uri = mongo_uri or os.getenv("MONGO_URI") or os.getenv("MONGODB_URL")
        db_name = db_name or os.getenv(
            "DB_NAME"
        ) or os.getenv("DATABASE_NAME", "smartcart_member5_dev")
        s3_bucket = s3_bucket or os.getenv("AWS_S3_BUCKET")

        if not mongo_uri:
            raise ValueError("MONGO_URI is not configured.")

        self.client = MongoClient(mongo_uri)
        self.db = self.client[db_name]

        self.s3_bucket = s3_bucket
        self.s3_client = boto3.client("s3") if s3_bucket else None

    def _prepare_sales_dataframe(self):
        orders = list(self.db.orders.find({}))

        columns = [
            "order_id",
            "customer_id",
            "total_amount",
            "status",
            "created_at",
            "item_count"
        ]

        if not orders:
            return pd.DataFrame(columns=columns)

        records = []

        for order in orders:
            order_id = order.get("_id")
            customer_id = order.get("customer")

            if isinstance(order_id, ObjectId):
                order_id = str(order_id)

            if isinstance(customer_id, ObjectId):
                customer_id = str(customer_id)

            created_at = order.get("createdAt")

            if isinstance(created_at, datetime):
                created_at = created_at.isoformat()

            items = order.get("items", [])

            records.append({
                "order_id": order_id,
                "customer_id": customer_id,
                "total_amount": order.get("totalAmount", 0),
                "status": order.get("status", "Unknown"),
                "created_at": created_at,
                "item_count": sum(
                    int(item.get("quantity", 0))
                    for item in items
                )
            })

        return pd.DataFrame(records, columns=columns)

    def export_sales_report(self, export_format="xlsx"):
        export_format = export_format.lower().strip()

        if export_format not in {"xlsx", "csv"}:
            raise ValueError(
                "Unsupported format. Choose 'xlsx' or 'csv'."
            )

        df = self._prepare_sales_dataframe()

        timestamp = datetime.now(
            timezone.utc
        ).strftime("%Y%m%d_%H%M%S")

        file_name = f"sales_report_{timestamp}.{export_format}"

        buffer = io.BytesIO()

        if export_format == "xlsx":
            with pd.ExcelWriter(
                buffer,
                engine="openpyxl"
            ) as writer:
                df.to_excel(
                    writer,
                    index=False,
                    sheet_name="Sales Summary"
                )

            mime_type = (
                "application/vnd.openxmlformats-officedocument."
                "spreadsheetml.sheet"
            )

        else:
            buffer.write(
                df.to_csv(index=False).encode("utf-8")
            )
            mime_type = "text/csv"

        buffer.seek(0)

        if self.s3_bucket and self.s3_client:
            s3_key = f"reports/{file_name}"

            self.s3_client.put_object(
                Bucket=self.s3_bucket,
                Key=s3_key,
                Body=buffer.getvalue(),
                ContentType=mime_type
            )

            return (
                f"https://{self.s3_bucket}.s3.amazonaws.com/"
                f"{s3_key}"
            )

        os.makedirs("exports", exist_ok=True)

        local_path = os.path.join("exports", file_name)

        with open(local_path, "wb") as file:
            file.write(buffer.getvalue())

        return local_path

    def close(self):
        self.client.close()
