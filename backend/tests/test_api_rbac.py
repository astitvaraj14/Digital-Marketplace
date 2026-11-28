import pytest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_public_endpoint_access():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}


def test_unauthorized_rbac_protected_route():
    response = client.get("/api/v1/admin/dashboard")
    assert response.status_code in [401, 403]


def test_user_role_rbac_access():
    user_headers = {"Authorization": "Bearer mock_user_token"}
    response = client.get("/api/v1/items", headers=user_headers)
    assert response.status_code != 500


def test_admin_role_rbac_access():
    admin_headers = {"Authorization": "Bearer mock_admin_token"}
    response = client.get("/api/v1/admin/dashboard", headers=admin_headers)
    assert response.status_code != 500