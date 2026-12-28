
import os
from pprint import pprint

from dotenv import load_dotenv
from pymongo import MongoClient

from backend.etl.generate_sample_data import generate_dirty_catalog
from backend.etl.pandas_etl import PandasETL
from backend.etl.seed_orders_and_run_spark import seed_demo_orders
from backend.etl.spark_batch_etl import SparkBatchETL
from backend.etl.bi_aggregator import BIAggregator
from backend.etl.report_exporter import ReportExporter


def execute_live_demo():
    load_dotenv()

    print("=" * 60)
    print("       SMARTCART AI - MEMBER 5 ETL/BI DEMO")
    print("=" * 60)

    mongo_uri = os.getenv("MONGO_URI")

    if not mongo_uri:
        raise ValueError("MONGO_URI is missing.")

    # Use an isolated database for this demonstration.
    original_db_name = os.environ.get("DB_NAME")
    original_s3_bucket = os.environ.get("AWS_S3_BUCKET")

    os.environ["DB_NAME"] = "smartcart_demo"
    os.environ["AWS_S3_BUCKET"] = ""

    pipeline = None
    client = None
    spark_etl = None
    aggregator = None
    exporter = None

    try:
        # STEP 1: Generate sample catalog.
        print("\n[STEP 1] Generating sample catalog...")

        df = generate_dirty_catalog(num_rows=100)

        print(f"Generated records: {len(df)}")

        # STEP 2: Run Pandas ETL.
        print("\n[STEP 2] Running Pandas ETL...")

        pipeline = PandasETL()

        etl_metrics = pipeline.run(
            "sample_data/sample_bulk_catalog.csv"
        )

        print("\nPandas ETL results:")
        pprint(etl_metrics)

        # STEP 3: Seed demonstration orders.
        print("\n[STEP 3] Creating demonstration orders...")

        client = MongoClient(
            mongo_uri,
            serverSelectionTimeoutMS=10000
        )

        db = client["smartcart_demo"]

        seed_demo_orders(db)

        client.close()
        client = None

        # STEP 4: Run PySpark batch analytics.
        print("\n[STEP 4] Running PySpark analytics...")

        spark_etl = SparkBatchETL()

        spark_results = spark_etl.run()

        if spark_results is None:
            raise RuntimeError(
                "Spark analytics returned no results."
            )

        print("\nPySpark analytics completed.")

        spark_etl.close()
        spark_etl = None

        # STEP 5: Calculate BI KPIs.
        print("\n[STEP 5] Calculating BI dashboard KPIs...")

        aggregator = BIAggregator(
            mongo_uri=mongo_uri,
            db_name="smartcart_demo"
        )

        kpi_results = aggregator.compute_daily_kpis()

        print("\nBI KPI results:")
        pprint(kpi_results)

        # STEP 6: Export Excel report.
        print("\n[STEP 6] Exporting Excel sales report...")

        exporter = ReportExporter(
            mongo_uri=mongo_uri,
            db_name="smartcart_demo",
            s3_bucket=""
        )

        report_path = exporter.export_sales_report(
            export_format="xlsx"
        )

        print("\nExcel report generated:")
        print(report_path)

        print("\n" + "=" * 60)
        print("       LIVE DEMONSTRATION COMPLETED")
        print("=" * 60)

    except Exception as exc:
        print("\nDEMONSTRATION FAILED:")
        print(str(exc))
        raise

    finally:
        if pipeline is not None:
            pipeline.close()

        if client is not None:
            client.close()

        if spark_etl is not None:
            spark_etl.close()

        if aggregator is not None:
            aggregator.close()

        if exporter is not None:
            exporter.close()

        # Restore previous environment settings.
        if original_db_name is None:
            os.environ.pop("DB_NAME", None)
        else:
            os.environ["DB_NAME"] = original_db_name

        if original_s3_bucket is None:
            os.environ.pop("AWS_S3_BUCKET", None)
        else:
            os.environ["AWS_S3_BUCKET"] = original_s3_bucket


if __name__ == "__main__":
    execute_live_demo()
