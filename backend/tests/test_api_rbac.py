import os
from fastapi.testclient import TestClient

os.environ.setdefault("SECRET_KEY", "test-secret-key-for-rbac")
os.environ.setdefault("MONGODB_URL", "mongodb://localhost:27017")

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
