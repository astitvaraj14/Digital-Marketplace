
import pandas as pd
import pytest

try:
    from etl.pandas_etl import PandasETL
except ImportError:
    from backend.etl.pandas_etl import PandasETL


def test_read_csv(tmp_path):
    file_path = tmp_path / "products.csv"

    pd.DataFrame({
        "sku": ["SKU001"],
        "title": ["Laptop"],
        "category": ["Electronics"],
        "price": [50000],
        "stock_quantity": [10],
        "description": ["Test product"]
    }).to_csv(file_path, index=False)

    etl = PandasETL()
    result = etl.read_file(str(file_path))

    assert len(result) == 1
    assert result.iloc[0]["title"] == "Laptop"
    etl.close()


def test_transform_records():
    records = [{
        "sku": "SKU001",
        "title": "Laptop",
        "category": "Electronics",
        "price": 50000,
        "stock_quantity": 10,
        "description": "Test product"
    }]

    result = PandasETL.transform_records(records)

    assert result[0]["name"] == "Laptop"
    assert result[0]["stock"] == 10
    assert result[0]["price"] == 50000
    assert result[0]["sku"] == "SKU001"


def test_unsupported_file():
    etl = PandasETL()

    with pytest.raises(ValueError):
        etl.read_file("products.txt")

    etl.close()
