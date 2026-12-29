import os
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock

import pytest
from httpx import ASGITransport, AsyncClient

os.environ.setdefault("SECRET_KEY", "test-secret-key-for-support")
os.environ.setdefault("MONGODB_URL", "mongodb://localhost:27017")

from app.core.security import get_current_user
from app.db.mongodb import get_database
from app.main import app


def _make_mock_db(order_doc=None, ticket_doc=None, product_doc=None, seller_products=None):
    orders_col = MagicMock()
    orders_col.find_one = AsyncMock(return_value=order_doc)

    products_col = MagicMock()
    products_col.find_one = AsyncMock(return_value=product_doc)
    prod_cursor = MagicMock()
    prod_cursor.to_list = AsyncMock(return_value=seller_products or [])
    products_col.find.return_value = prod_cursor

    tickets_col = MagicMock()
    insert_res = MagicMock()
    insert_res.inserted_id = "ticket-1"
    tickets_col.insert_one = AsyncMock(return_value=insert_res)
    tickets_col.find_one = AsyncMock(return_value=ticket_doc)
    tickets_col.update_one = AsyncMock()

    cursor = MagicMock()
    cursor.sort.return_value = cursor
    cursor.to_list = AsyncMock(return_value=[ticket_doc] if ticket_doc else [])
    tickets_col.find.return_value = cursor

    collections = {
        "orders": orders_col,
        "products": products_col,
        "support_tickets": tickets_col,
    }
    mock_db = MagicMock()
    mock_db.__getitem__.side_effect = lambda name: collections[name]
    return mock_db


@pytest.mark.asyncio
async def test_support_requires_auth():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/v1/support")
        assert res.status_code == 401


@pytest.mark.asyncio
async def test_create_support_ticket_from_own_order():
    order_doc = {
        "_id": "ord-1",
        "user_id": "cust-1",
        "items": [{"product_id": "prod-1", "title": "ANC Headphones", "price": 149.99, "quantity": 1}],
    }
    product_doc = {"_id": "prod-1", "seller_id": "seller-1"}
    mock_db = _make_mock_db(order_doc=order_doc, product_doc=product_doc)

    app.dependency_overrides[get_current_user] = lambda: {
        "id": "cust-1",
        "name": "Astitva",
        "email": "cust@example.com",
        "role": "customer",
    }
    app.dependency_overrides[get_database] = lambda: mock_db

    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.post(
                "/api/v1/support",
                json={
                    "order_id": "ord-1",
                    "product_id": "prod-1",
                    "issue_type": "Damaged / Defective",
                    "subject": "Headband cracked",
                    "description": "Arrived with a broken hinge inside the box.",
                },
            )
            assert res.status_code == 201
            body = res.json()
            assert body["product_title"] == "ANC Headphones"
            assert body["seller_id"] == "seller-1"
            assert body["status"] == "Open"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_reject_support_ticket_for_other_users_order():
    order_doc = {
        "_id": "ord-2",
        "user_id": "other-user",
        "items": [{"product_id": "prod-1", "title": "ANC Headphones", "price": 149.99, "quantity": 1}],
    }
    mock_db = _make_mock_db(order_doc=order_doc)

    app.dependency_overrides[get_current_user] = lambda: {
        "id": "cust-1",
        "name": "Astitva",
        "email": "cust@example.com",
        "role": "customer",
    }
    app.dependency_overrides[get_database] = lambda: mock_db

    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.post(
                "/api/v1/support",
                json={
                    "order_id": "ord-2",
                    "product_id": "prod-1",
                    "issue_type": "Item Not Received",
                    "subject": "Not delivered",
                    "description": "Checking another user's order.",
                },
            )
            assert res.status_code == 403
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_admin_can_update_support_ticket():
    now = datetime.now(timezone.utc)
    ticket_doc = {
        "_id": "ticket-1",
        "user_id": "cust-1",
        "user_name": "Astitva",
        "user_email": "cust@example.com",
        "order_id": "ord-1",
        "product_id": "prod-1",
        "product_title": "ANC Headphones",
        "seller_id": "seller-1",
        "issue_type": "Item Not Received",
        "subject": "Delayed delivery",
        "description": "Still waiting after 5 days.",
        "status": "Resolved",
        "admin_note": "Replacement dispatched today.",
        "createdAt": now,
        "updatedAt": now,
    }
    mock_db = _make_mock_db(ticket_doc=ticket_doc)

    app.dependency_overrides[get_current_user] = lambda: {
        "id": "admin-1",
        "name": "Admin",
        "email": "admin@smartcart.demo",
        "role": "admin",
    }
    app.dependency_overrides[get_database] = lambda: mock_db

    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.patch(
                "/api/v1/support/ticket-1",
                json={"status": "Resolved", "admin_note": "Replacement dispatched today."},
            )
            assert res.status_code == 200
            assert res.json()["status"] == "Resolved"
            assert res.json()["admin_note"] == "Replacement dispatched today."
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_seller_can_resolve_own_product_ticket_and_not_others():
    now = datetime.now(timezone.utc)
    ticket_doc = {
        "_id": "ticket-1",
        "user_id": "cust-1",
        "user_name": "Astitva",
        "user_email": "cust@example.com",
        "order_id": "ord-1",
        "product_id": "prod-1",
        "product_title": "ANC Headphones",
        "seller_id": "seller-1",
        "issue_type": "Damaged / Defective",
        "subject": "Cracked earcup",
        "description": "Left cup damaged.",
        "status": "Resolved",
        "admin_note": "Sending replacement unit.",
        "createdAt": now,
        "updatedAt": now,
    }

    # 1. Owning seller succeeds
    mock_db = _make_mock_db(ticket_doc=ticket_doc, seller_products=[{"_id": "prod-1"}])
    app.dependency_overrides[get_current_user] = lambda: {
        "id": "seller-1",
        "name": "Seller One",
        "email": "seller1@example.com",
        "role": "seller",
    }
    app.dependency_overrides[get_database] = lambda: mock_db
    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.patch(
                "/api/v1/support/ticket-1",
                json={"status": "Resolved", "admin_note": "Sending replacement unit."},
            )
            assert res.status_code == 200
            assert res.json()["status"] == "Resolved"
    finally:
        app.dependency_overrides.clear()

    # 2. Other seller is forbidden
    mock_db_other = _make_mock_db(ticket_doc=ticket_doc, seller_products=[])
    app.dependency_overrides[get_current_user] = lambda: {
        "id": "seller-2",
        "name": "Seller Two",
        "email": "seller2@example.com",
        "role": "seller",
    }
    app.dependency_overrides[get_database] = lambda: mock_db_other
    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.patch(
                "/api/v1/support/ticket-1",
                json={"status": "Closed"},
            )
            assert res.status_code == 403
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_seller_without_personal_products_sees_shared_catalog_tickets():
    now = datetime.now(timezone.utc)
    ticket_doc = {
        "_id": "ticket-shared-1",
        "user_id": "cust-1",
        "user_name": "Astitva",
        "user_email": "cust@example.com",
        "order_id": "ord-1",
        "product_id": "prod-seeded-1",
        "product_title": "Laptop Sleeve",
        "seller_id": "legacy-demo-seller",
        "issue_type": "Item Not Received",
        "subject": "Delivery update",
        "description": "Waiting for tracking details.",
        "status": "Open",
        "admin_note": None,
        "createdAt": now,
        "updatedAt": now,
    }
    mock_db = _make_mock_db(ticket_doc=ticket_doc, seller_products=[])
    app.dependency_overrides[get_current_user] = lambda: {
        "id": "abhi-seller",
        "name": "Abhi",
        "email": "abhi202456@gmail.com",
        "role": "seller",
    }
    app.dependency_overrides[get_database] = lambda: mock_db

    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.get("/api/v1/support")
            assert res.status_code == 200
            data = res.json()
            assert len(data) == 1
            assert data[0]["_id"] == "ticket-shared-1"
            mock_db["support_tickets"].find.assert_called_once_with({})
    finally:
        app.dependency_overrides.clear()
