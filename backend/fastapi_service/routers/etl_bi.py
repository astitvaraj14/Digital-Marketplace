
import os
import tempfile
from datetime import datetime
import math
from bson import ObjectId
from fastapi import APIRouter, HTTPException, UploadFile, File
from dotenv import load_dotenv
from fastapi.responses import FileResponse
try:
    from etl.report_exporter import ReportExporter
    from etl.bi_aggregator import BIAggregator
    from etl.pandas_etl import PandasETL
except ImportError:
    from backend.etl.report_exporter import ReportExporter
    from backend.etl.bi_aggregator import BIAggregator
    from backend.etl.pandas_etl import PandasETL

load_dotenv()

router = APIRouter(
    prefix="/api/v1/etl-bi",
    tags=["ETL and BI"]
)


def serialize_mongo_document(document):
    if isinstance(document, dict):
        return {
            key: serialize_mongo_document(value)
            for key, value in document.items()
            if key != "_id"
        }

    if isinstance(document, list):
        return [
            serialize_mongo_document(item)
            for item in document
        ]

    if isinstance(document, ObjectId):
        return str(document)

    if isinstance(document, datetime):
        return document.isoformat()

    if isinstance(document, float):
        if not math.isfinite(document):
            return None

    return document


@router.post("/trigger-import")
async def trigger_import(file: UploadFile = File(...)):
    filename = os.path.basename(file.filename or "")
    extension = os.path.splitext(filename)[1].lower()

    if extension not in {".csv", ".xlsx"}:
        raise HTTPException(
            status_code=400,
            detail="Only CSV and XLSX files are supported."
        )

    temp_path = None
    etl = None

    try:
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension
        ) as temp_file:
            temp_path = temp_file.name

            while chunk := await file.read(1024 * 1024):
                temp_file.write(chunk)

        etl = PandasETL()
        result = etl.run(temp_path)

        return {
            "status": "SUCCESS",
            "message": "Catalog import completed",
            "metrics": serialize_mongo_document(result)
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"ETL import failed: {str(exc)}"
        )

    finally:
        if etl is not None:
            etl.close()

        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)

        await file.close()


@router.get("/dashboard-kpis")
def dashboard_kpis():
    mongo_uri = os.getenv("MONGO_URI") or os.getenv("MONGODB_URL")
    db_name = os.getenv("DB_NAME") or os.getenv("DATABASE_NAME", "smartcart_member5_dev")

    if not mongo_uri:
        raise HTTPException(
            status_code=500,
            detail="MongoDB configuration is missing."
        )

    aggregator = BIAggregator(mongo_uri, db_name)

    try:
        result = aggregator.compute_daily_kpis()

        return {
            "status": "SUCCESS",
            "data": serialize_mongo_document(result)
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not calculate dashboard KPIs: {str(exc)}"
        )

    finally:
        aggregator.close()

@router.post("/export/{export_format}")
def export_sales_report(export_format: str):
    export_format = export_format.lower().strip()

    if export_format not in {"xlsx", "csv"}:
        raise HTTPException(
            status_code=400,
            detail="Supported formats are xlsx and csv."
        )

    exporter = None

    try:
        exporter = ReportExporter()
        result = exporter.export_sales_report(export_format)

        # S3 export returns a URL
        if result.startswith("https://"):
            return {
                "status": "SUCCESS",
                "message": "Sales report uploaded to S3",
                "download_url": result
            }

        # Local export returns a file path
        return FileResponse(
            path=result,
            filename=os.path.basename(result),
            media_type=(
                "application/vnd.openxmlformats-officedocument."
                "spreadsheetml.sheet"
                if export_format == "xlsx"
                else "text/csv"
            )
        )

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Report export failed: {str(exc)}"
        )

    finally:
        if exporter is not None:
            exporter.close()
