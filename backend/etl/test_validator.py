
import pandas as pd

try:
    from etl.validator import IngestValidator
except ImportError:
    from backend.etl.validator import IngestValidator


def test_ingest_validator():

    raw_data = [
        {
            "sku": "SKU-001",
            "title": "Good Item",
            "category": "Tech",
            "price": 99.99,
            "stock_quantity": 10
        },
        {
            "sku": "SKU-002",
            "title": "Bad Price",
            "category": "Tech",
            "price": -10.00,
            "stock_quantity": 5
        },
        {
            "sku": "SKU-003",
            "title": "Bad Stock",
            "category": "Home",
            "price": 15.00,
            "stock_quantity": "invalid"
        }
    ]

    df = pd.DataFrame(raw_data)

    valid, rejected = IngestValidator.validate_dataframe(df)

    assert len(valid) == 1
    assert len(rejected) == 2
    assert valid[0]["sku"] == "SKU-001"


def test_missing_category():

    raw_data = [
        {
            "sku": "SKU-004",
            "title": "Test Product",
            "category": None,
            "price": 50.0,
            "stock_quantity": 10
        }
    ]

    df = pd.DataFrame(raw_data)

    valid, rejected = IngestValidator.validate_dataframe(df)

    assert len(valid) == 1
    assert len(rejected) == 0
    assert valid[0]["category"] == "Uncategorized"


def test_missing_sku_is_rejected():

    raw_data = [
        {
            "sku": None,
            "title": "Missing SKU Product",
            "category": "Books",
            "price": 100.0,
            "stock_quantity": 5
        }
    ]

    df = pd.DataFrame(raw_data)

    valid, rejected = IngestValidator.validate_dataframe(df)

    assert len(valid) == 0
    assert len(rejected) == 1
