
import os
from pathlib import Path
import pytest

try:
    from etl.report_exporter import ReportExporter
except ImportError:
    from backend.etl.report_exporter import ReportExporter

pytestmark = pytest.mark.skipif(
    not os.getenv("MONGO_URI"),
    reason="Requires live MONGO_URI with seeded order data",
)


def test_report_exports():
    exporter = ReportExporter()

    try:
        xlsx_path = exporter.export_sales_report("xlsx")
        csv_path = exporter.export_sales_report("csv")

        assert Path(xlsx_path).exists()
        assert Path(csv_path).exists()

        assert Path(xlsx_path).stat().st_size > 0
        assert Path(csv_path).stat().st_size > 0

        print("Excel report:", xlsx_path)
        print("CSV report:", csv_path)

        print("Excel size:", Path(xlsx_path).stat().st_size, "bytes")
        print("CSV size:", Path(csv_path).stat().st_size, "bytes")

    finally:
        exporter.close()


if __name__ == "__main__":
    test_report_exports()
