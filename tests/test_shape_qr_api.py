"""Tests for Shape QR API endpoints."""

from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

ROOT = Path(__file__).resolve().parents[1]
SAMPLE_LOTUS = ROOT / "samples" / "multi_qr_shape_lotus_source.png"


def test_shape_qr_health():
    res = client.get("/api/shape-qr/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["service"] == "multi-qr-shape"


def test_shape_qr_sample_logo():
    res = client.get("/api/shape-qr/sample-logo")
    assert res.status_code == 200
    assert res.headers["content-type"] == "image/png"
    assert len(res.content) > 1000

    res_json = client.get("/api/shape-qr/sample-logo?format=json")
    assert res_json.status_code == 200
    data = res_json.json()
    assert "image_base64" in data
    assert data["image_base64"].startswith("data:image/png;base64,")


def test_shape_qr_generate_json_format():
    with open(SAMPLE_LOTUS, "rb") as f:
        file_bytes = f.read()

    response = client.post(
        "/api/shape-qr/generate?format=json",
        files={"logo": ("lotus.png", file_bytes, "image/png")},
        data={
            "payload": "https://lotus.example",
            "tile_size": "80",
            "output_resolution": "600",
            "smoothing": "true",
            "gradient_enabled": "true",
            "gradient_color_start": "#A71550",
            "gradient_color_end": "#145A3A",
            "transparent_background": "true",
            "edge_smoothing": "true",
            "style": "rounded",
            "round_finder_patterns": "true",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "image_base64" in data
    assert "debug_image_base64" in data
    assert "report" in data
    assert data["report"]["coverage_percent"] > 0
    assert data["report"]["qr_count"] > 0
    assert "generation_time_ms" in data


def test_shape_qr_generate_png_format():
    with open(SAMPLE_LOTUS, "rb") as f:
        file_bytes = f.read()

    response = client.post(
        "/api/shape-qr/generate?format=png",
        files={"logo": ("lotus.png", file_bytes, "image/png")},
        data={
            "payload": "https://lotus.example",
            "tile_size": "80",
            "output_resolution": "600",
            "transparent_background": "true",
        },
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert "x-qr-coverage" in response.headers
    assert "x-qr-tile-size" in response.headers


def test_shape_qr_generate_empty_payload_error():
    with open(SAMPLE_LOTUS, "rb") as f:
        file_bytes = f.read()

    response = client.post(
        "/api/shape-qr/generate",
        files={"logo": ("lotus.png", file_bytes, "image/png")},
        data={"payload": ""},
    )
    assert response.status_code == 400
    assert "payload cannot be empty" in response.json()["detail"].lower()


def test_shape_qr_limits():
    res = client.get("/api/shape-qr/limits?payload=https://lotus.example&output_resolution=1000")
    assert res.status_code == 200
    data = res.json()
    assert "min_tile_size" in data
    assert "max_tile_size" in data
    assert "recommended_tile_size" in data
    assert data["min_tile_size"] < data["max_tile_size"]
    assert data["recommended_tile_size"] >= data["min_tile_size"]


def test_multi_qr_shape_alias_route():
    res = client.get("/api/multi-qr-shape/health")
    assert res.status_code == 200
    assert res.json()["service"] == "multi-qr-shape"


def test_frontend_root_served():
    res = client.get("/")
    assert res.status_code == 200
    assert "text/html" in res.headers["content-type"]
    assert "QR Logo Studio" in res.text or "<div id=\"root\">" in res.text


def test_shape_qr_generate_artistic_styles_and_original_color_mode():
    with open(SAMPLE_LOTUS, "rb") as f:
        file_bytes = f.read()

    # Test custom shapes and stops
    response = client.post(
        "/api/shape-qr/generate?format=json",
        files={"logo": ("lotus.png", file_bytes, "image/png")},
        data={
            "payload": "https://lotus.example",
            "tile_size": "80",
            "output_resolution": "600",
            "body_style": "dots",
            "body_rounding": "0.35",
            "eye_frame_style": "circle",
            "eye_ball_style": "diamond",
            "color_mode": "custom",
            "custom_color_type": "gradient",
            "gradient_type": "radial",
            "gradient_stops_json": '[{"offset": 0.0, "color": "#FF0080"}, {"offset": 1.0, "color": "#00FF80"}]',
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["report"]["body_style"] == "dots"
    assert data["report"]["eye_frame_style"] == "circle"
    assert data["report"]["eye_ball_style"] == "diamond"

    # Test Mode 1: original image colors
    response_orig = client.post(
        "/api/shape-qr/generate?format=json",
        files={"logo": ("lotus.png", file_bytes, "image/png")},
        data={
            "payload": "https://lotus.example",
            "tile_size": "80",
            "output_resolution": "600",
            "color_mode": "original_image",
            "original_color_saturation": "1.2",
            "original_color_brightness": "1.0",
            "original_color_contrast": "1.1",
            "original_color_smoothing": "0.2",
        },
    )
    assert response_orig.status_code == 200
    data_orig = response_orig.json()
    assert data_orig["success"] is True
    assert data_orig["report"]["color_mode"] == "original_image"


def test_artistic_shape_qr_zxing_decodability():
    import zxingcpp
    from PIL import Image
    import io
    from app.multi_qr_shape.qr import MiniQRGenerator, render_qr_tile

    qr = MiniQRGenerator.generate("https://lotus.example", "H", quiet_zone_modules=4)
    for body in ["rounded", "dots", "connected", "classy"]:
        for eye_frame in ["rounded", "circle", "rounded_octagon"]:
            for eye_ball in ["rounded", "circle", "diamond"]:
                img = render_qr_tile(
                    qr,
                    4,
                    "#000000",
                    "#FFFFFF",
                    body_style=body,
                    eye_frame_style=eye_frame,
                    eye_ball_style=eye_ball,
                )
                decoded = zxingcpp.read_barcodes(img)
                assert len(decoded) > 0, f"Failed decode with {body}, {eye_frame}, {eye_ball}"
                assert decoded[0].text == "https://lotus.example"


def test_shape_qr_sample_vcard():
    res = client.get("/api/shape-qr/sample-vcard")
    assert res.status_code == 200
    data = res.json()
    assert "vcard_text" in data
    assert "BEGIN:VCARD" in data["vcard_text"]
    assert "first_name" in data
    assert data["first_name"] == "Lotus"


def test_shape_qr_generate_vcard():
    with open(SAMPLE_LOTUS, "rb") as f:
        file_bytes = f.read()

    res = client.post(
        "/api/shape-qr/generate?format=json",
        files={"logo": ("lotus.png", file_bytes, "image/png")},
        data={
            "payload_mode": "vcard",
            "first_name": "Jane",
            "last_name": "Smith",
            "phone": "+1 555-432-1098",
            "email": "jane.smith@design.com",
            "company": "Smith & Co",
            "job_title": "Art Director",
            "tile_size": "95",
            "output_resolution": "600",
            "skip_scan_validation": "true",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert "BEGIN:VCARD" in data["report"]["payload"]
    assert "FN:Jane Smith" in data["report"]["payload"]




