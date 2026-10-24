"""Integration tests for FastAPI endpoints."""

import io
import json
from fastapi.testclient import TestClient
from PIL import Image
from PIL import ImageDraw

from app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "logo-qr-card"


def test_generate_endpoint_validation_error():
    img = Image.new("RGB", (100, 100), (0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    response = client.post(
        "/api/generate",
        files={"logo": ("logo.png", buf, "image/png")},
        data={"payload_mode": "vcard", "company": "Acme Inc"},
    )
    assert response.status_code == 400
    assert "vCard requires a name" in response.json()["detail"]


def test_generate_endpoint_default_url_png():
    img = Image.new("RGBA", (100, 100), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse([20, 20, 80, 80], fill=(0, 0, 0, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    response = client.post(
        "/api/generate",
        files={"logo": ("logo.png", buf, "image/png")},
        data={"payload_mode": "url", "url": "https://example.com/c/abc123", "min_resolution": "800"},
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert response.headers["x-qr-scannable"] == "true"
    assert "x-qr-shape-visibility" in response.headers
    assert "x-qr-metadata" in response.headers
    metadata = json.loads(response.headers["x-qr-metadata"])
    assert metadata["scannable"] is True
    assert metadata["squint_iou"] == metadata["shape_visibility"]
    assert 0.0 <= metadata["squint_iou"] <= 1.0
    assert "https://example.com/c/abc123" in metadata["decoded_text"]


def test_generate_endpoint_vcard_json_output():
    img = Image.new("RGBA", (100, 100), (0, 0, 0, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    response = client.post(
        "/api/generate?format=json",
        files={"logo": ("logo.png", buf, "image/png")},
        data={"payload_mode": "vcard", "first_name": "Bruce", "last_name": "Wayne",
              "email": "bruce@wayne-enterprises.com", "min_resolution": "800"},
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/json"
    data = response.json()
    assert data["scannable"] is True
    assert "bruce@wayne-enterprises.com" in data["decoded_text"]
    assert "image_png_base64" in data
    assert len(data["image_png_base64"]) > 100
