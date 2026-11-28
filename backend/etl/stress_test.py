
import os
import time
from pathlib import Path

from dotenv import load_dotenv

from backend.etl.generate_sample_data import generate_dirty_catalog
from backend.etl.pandas_etl import PandasETL


def run_stress_test(record_count=10000):
    print("=" * 55)
    print(f"SMARTCART - ETL STRESS TEST ({record_count:,} RECORDS)")
    print("=" * 55)

    load_dotenv()

    # Preserve existing environment configuration.
    original_db_name = os.environ.get("DB_NAME")
    original_s3_bucket = os.environ.get("AWS_S3_BUCKET")

    pipeline = None
    test_file = Path("sample_data/stress_test_catalog.csv")

    try:
        # Use an isolated database and avoid S3 uploads during testing.
        os.environ["DB_NAME"] = "smartcart_stress"
        os.environ["AWS_S3_BUCKET"] = ""

        # Step 1: Generate test data.
        print("\n[1] Generating dirty catalog data...")
        start_gen = time.perf_counter()

        df = generate_dirty_catalog(num_rows=record_count)

        generation_time = time.perf_counter() - start_gen

        test_file.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(test_file, index=False)

        print(f"Generated records: {len(df):,}")
        print(f"Generation time: {generation_time:.2f} seconds")
        print(f"Input file: {test_file}")

        # Step 2: Run Pandas ETL.
        print("\n[2] Running Pandas ETL...")
        pipeline = PandasETL()

        start_etl = time.perf_counter()
        metrics = pipeline.run(str(test_file))
        etl_time = time.perf_counter() - start_etl

        total_records = metrics.get("total_records", len(df))
        valid_records = metrics.get("valid_records", 0)
        rejected_records = metrics.get("rejected_records", 0)
        upserted_records = metrics.get("upserted_records", 0)

        # Step 3: Display performance results.
        throughput = (
            total_records / etl_time if etl_time > 0 else 0
        )

        print("\n[3] STRESS TEST RESULTS")
        print("-" * 45)
        print(f"Total input records : {total_records:,}")
        print(f"Valid records       : {valid_records:,}")
        print(f"Rejected records    : {rejected_records:,}")
        print(f"MongoDB upserts     : {upserted_records:,}")
        print(f"Generation time     : {generation_time:.2f} seconds")
        print(f"ETL execution time  : {etl_time:.2f} seconds")
        print(f"Processing speed    : {throughput:.2f} records/second")
        print("-" * 45)

        print("\nStress test completed successfully.")

    except Exception as exc:
        print(f"\nStress test failed: {exc}")
        raise

    finally:
        if pipeline is not None:
            pipeline.close()

        if test_file.exists():
            test_file.unlink()

        # Restore original environment configuration.
        if original_db_name is None:
            os.environ.pop("DB_NAME", None)
        else:
            os.environ["DB_NAME"] = original_db_name

        if original_s3_bucket is None:
            os.environ.pop("AWS_S3_BUCKET", None)
        else:
            os.environ["AWS_S3_BUCKET"] = original_s3_bucket


if __name__ == "__main__":
    run_stress_test(10000)
