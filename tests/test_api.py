"""Integration tests for FastAPI endpoints."""

import io
import json
from fastapi.testclient import TestClient
from PIL import Image
import pytest

from app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "logo-qr-card"


def test_generate_endpoint_validation_error():
    # Missing required name and contact method
    img = Image.new("RGB", (100, 100), (0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    response = client.post(
        "/api/generate",
        files={"logo": ("logo.png", buf, "image/png")},
        data={"company": "Acme Inc"},
    )
    assert response.status_code == 400
    assert "vCard requires a name" in response.json()["detail"]


def test_generate_endpoint_png_output():
    img = Image.new("RGBA", (100, 100), (0, 0, 0, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    response = client.post(
        "/api/generate",
        files={"logo": ("logo.png", buf, "image/png")},
        data={
            "first_name": "Diana",
            "last_name": "Prince",
            "phone": "+1-555-7777",
            "company": "Themyscira Corp",
            "min_resolution": "800",
        },
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert "x-qr-scannable" in response.headers
    assert response.headers["x-qr-scannable"] == "true"
    assert "x-qr-metadata" in response.headers

    metadata = json.loads(response.headers["x-qr-metadata"])
    assert metadata["scannable"] == True
    assert "Diana Prince" in metadata["decoded_text"]


def test_generate_endpoint_json_output():
    img = Image.new("RGBA", (100, 100), (0, 0, 0, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    response = client.post(
        "/api/generate?format=json",
        files={"logo": ("logo.png", buf, "image/png")},
        data={
            "first_name": "Bruce",
            "last_name": "Wayne",
            "email": "bruce@wayne-enterprises.com",
            "min_resolution": "800",
        },
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/json"
    data = response.json()
    assert data["scannable"] == True
    assert "bruce@wayne-enterprises.com" in data["decoded_text"]
    assert "image_png_base64" in data
    assert len(data["image_png_base64"]) > 100
