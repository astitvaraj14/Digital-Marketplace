import os
from unittest.mock import AsyncMock, MagicMock
from fastapi.testclient import TestClient

os.environ.setdefault("SECRET_KEY", "test-secret-key-for-rbac")
os.environ.setdefault("MONGODB_URL", "mongodb://localhost:27017")

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.main import app

client = TestClient(app)


def test_public_endpoint_access():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_unauthorized_rbac_protected_route():
    response = client.get("/api/v1/admin/stats")
    assert response.status_code in [401, 403]


def test_unauthorized_admin_users_route():
    response = client.get("/api/v1/admin/users")
    assert response.status_code in [401, 403]


def test_admin_delete_user_and_guards():
    users_col = MagicMock()
    users_col.find_one = AsyncMock(
        return_value={"_id": "seller-1", "name": "Demo Seller", "role": "seller"}
    )
    users_col.delete_one = AsyncMock()
    carts_col = MagicMock()
    carts_col.delete_many = AsyncMock()
    products_col = MagicMock()
    products_col.delete_many = AsyncMock()

    mock_db = MagicMock()
    mock_db.__getitem__.side_effect = lambda name: {
        "users": users_col,
        "carts": carts_col,
        "products": products_col,
    }[name]

    app.dependency_overrides[get_current_user] = lambda: {
        "id": "admin-1",
        "role": "admin",
    }
    app.dependency_overrides[get_database] = lambda: mock_db

    try:
        # Cannot delete self
        self_res = client.delete("/api/v1/admin/users/admin-1")
        assert self_res.status_code == 400

        # Delete seller removes user, cart, and seller's products
        ok_res = client.delete("/api/v1/admin/users/seller-1")
        assert ok_res.status_code == 200
        assert ok_res.json()["status"] == "deleted"
        users_col.delete_one.assert_awaited_once()
        carts_col.delete_many.assert_awaited_once()
        products_col.delete_many.assert_awaited_once()
    finally:
        app.dependency_overrides.clear()


def test_seller_list_and_update_order_status():
    users_col = MagicMock()
    users_col.find_one = AsyncMock(return_value={"_id": "demo-seller-1"})

    products_col = MagicMock()
    prod_cursor = MagicMock()
    prod_cursor.to_list = AsyncMock(return_value=[{"_id": "prod-1"}])
    products_col.find.return_value = prod_cursor

    order_doc = {
        "_id": "ord-1",
        "user_id": "cust-1",
        "items": [{"product_id": "prod-1", "title": "boAt Headphones", "price": 1999.0, "quantity": 1}],
        "total_amount": 1999.0,
        "shipping_address": "Bengaluru",
        "payment_method": "UPI",
        "status": "Confirmed",
    }
    updated_doc = {**order_doc, "status": "Shipped"}

    orders_col = MagicMock()
    orders_cursor = MagicMock()
    orders_cursor.sort.return_value = orders_cursor
    orders_cursor.to_list = AsyncMock(return_value=[order_doc])
    orders_col.find.return_value = orders_cursor
    orders_col.find_one = AsyncMock(side_effect=[order_doc, order_doc, updated_doc])
    orders_col.update_one = AsyncMock()

    mock_db = MagicMock()
    mock_db.__getitem__.side_effect = lambda name: {
        "users": users_col,
        "products": products_col,
        "orders": orders_col,
    }[name]

    app.dependency_overrides[get_current_user] = lambda: {
        "id": "abhi-seller",
        "role": "seller",
    }
    app.dependency_overrides[get_database] = lambda: mock_db

    try:
        list_res = client.get("/api/v1/orders")
        assert list_res.status_code == 200
        data = list_res.json()
        assert len(data) == 1
        assert data[0]["items"][0]["title"] == "boAt Headphones"

        patch_res = client.patch("/api/v1/orders/ord-1/status", json={"status": "Shipped"})
        assert patch_res.status_code == 200
        assert patch_res.json()["status"] == "Shipped"

        # Customer cannot update order status
        app.dependency_overrides[get_current_user] = lambda: {
            "id": "cust-1",
            "role": "customer",
        }
        forbid_res = client.patch("/api/v1/orders/ord-1/status", json={"status": "Delivered"})
        assert forbid_res.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_seller_without_matched_products_falls_back_to_shared_orders():
    users_col = MagicMock()
    users_col.find_one = AsyncMock(return_value=None)

    products_col = MagicMock()
    prod_cursor = MagicMock()
    prod_cursor.to_list = AsyncMock(return_value=[])
    products_col.find.return_value = prod_cursor

    order_doc = {
        "_id": "ord-shared-1",
        "user_id": "cust-1",
        "items": [{"product_id": "prod-seeded-1", "title": "Laptop Sleeve", "price": 799.0, "quantity": 1}],
        "total_amount": 799.0,
        "shipping_address": "Bengaluru",
        "payment_method": "UPI",
        "status": "Confirmed",
    }
    orders_col = MagicMock()
    orders_cursor = MagicMock()
    orders_cursor.sort.return_value = orders_cursor
    orders_cursor.to_list = AsyncMock(return_value=[order_doc])
    orders_col.find.return_value = orders_cursor

    mock_db = MagicMock()
    mock_db.__getitem__.side_effect = lambda name: {
        "users": users_col,
        "products": products_col,
        "orders": orders_col,
    }[name]

    app.dependency_overrides[get_current_user] = lambda: {
        "id": "abhi-seller",
        "role": "seller",
    }
    app.dependency_overrides[get_database] = lambda: mock_db

    try:
        res = client.get("/api/v1/orders")
        assert res.status_code == 200
        data = res.json()
        assert len(data) == 1
        assert data[0]["_id"] == "ord-shared-1"
        orders_col.find.assert_called_once_with({})
    finally:
        app.dependency_overrides.clear()
