"""API tests for center-logo endpoints."""

import io
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw
from app.main import app

client = TestClient(app)


def test_format_payload_api():
    resp = client.post(
        "/api/center-logo/format-payload",
        json={"content_type": "wifi", "data": {"ssid": "FastFiber", "password": "pass"}},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "WIFI:T:WPA;S:FastFiber" in data["formatted_payload"]


def test_generate_center_logo_api_direct():
    resp = client.post(
        "/api/center-logo/generate",
        data={
            "payload": "https://brand.com",
            "center_style": "badge",
            "body_style": "rounded",
            "eye_frame_style": "circle",
            "eye_ball_style": "circle",
            "eye_frame_color": "#008751",
            "eye_ball_color": "#008751",
            "cta_frame_style": "bottom_badge",
            "cta_text": "VISIT US",
        },
        params={"format": "json"},
    )
    assert resp.status_code == 200
    res = resp.json()
    assert "image_base64" in res
    assert res["report"]["cta_frame"] == "bottom_badge"
    assert res["report"]["scannable"] is True


def test_generate_center_logo_api_with_uploaded_file():
    # Create small dummy logo file
    img = Image.new("RGBA", (80, 80), (255, 0, 0, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    resp = client.post(
        "/api/center-logo/generate",
        data={
            "payload": "https://sample.org",
            "center_style": "watermark_dots",
            "eye_frame_color": "#4D148C",
            "eye_ball_color": "#FF6600",
        },
        files={"logo": ("logo.png", buf, "image/png")},
        params={"format": "json"},
    )
    assert resp.status_code == 200
    res = resp.json()
    assert res["report"]["has_logo"] is True
    assert res["report"]["scannable"] is True
