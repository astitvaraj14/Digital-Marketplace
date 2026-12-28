
import os
import pytest
from dotenv import load_dotenv

try:
    from etl.bi_aggregator import BIAggregator
except ImportError:
    from backend.etl.bi_aggregator import BIAggregator

load_dotenv()

pytestmark = pytest.mark.skipif(
    not os.getenv("MONGO_URI"),
    reason="Requires live MONGO_URI with seeded demo data",
)


def test_bi_aggregator():
    mongo_uri = os.getenv("MONGO_URI")
    db_name = os.getenv("DB_NAME", "smartcart_member5_dev")

    aggregator = BIAggregator(
        mongo_uri=mongo_uri,
        db_name=db_name
    )

    try:
        metrics = aggregator.compute_daily_kpis()

        assert "kpis" in metrics

        kpis = metrics["kpis"]

        assert "gross_revenue" in kpis
        assert "order_volume" in kpis
        assert "aov" in kpis
        assert "total_catalog_items" in kpis
        assert "low_stock_alerts" in kpis

        assert kpis["gross_revenue"] >= 0
        assert kpis["order_volume"] >= 0
        assert kpis["aov"] >= 0
        assert kpis["total_catalog_items"] >= 0
        assert kpis["low_stock_alerts"] >= 0

    finally:
        aggregator.close()


def test_bi_metrics_match_demo_data():
    mongo_uri = os.getenv("MONGO_URI")
    db_name = os.getenv("DB_NAME", "smartcart_member5_dev")

    aggregator = BIAggregator(mongo_uri, db_name)

    try:
        metrics = aggregator.compute_daily_kpis()
        kpis = metrics["kpis"]

        assert kpis["order_volume"] == 20
        assert kpis["total_catalog_items"] == 41
        assert kpis["gross_revenue"] == pytest.approx(20431.97)
        assert kpis["aov"] == pytest.approx(1021.60)

    finally:
        aggregator.close()
