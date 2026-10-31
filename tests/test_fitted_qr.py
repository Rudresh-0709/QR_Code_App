"""Comprehensive Tests for Fitted Single QR Generator & Background Removal Middleware."""

import io
import numpy as np
from PIL import Image, ImageDraw

from app.multi_qr_shape.models import ShapeQRConfig
from app.engine.fitted_qr import FittedQRGenerator
from app.engine.verify import verify_qr_image
from app.services.bg_removal import auto_detect_background_color, remove_background
from app.multi_qr_shape.api import preview_mask
from fastapi import UploadFile


def create_sample_logo(size: int = 500) -> Image.Image:
    """Create a circular logo silhouette on white background."""
    img = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.ellipse([50, 50, size - 50, size - 50], fill=(31, 77, 58, 255))
    return img


def test_fitted_qr_generation():
    logo = create_sample_logo(400)
    config = ShapeQRConfig(
        payload="https://antigravity.dev",
        mode="fitted_single_qr",
        output_resolution=400,
        fit_position_x=0.5,
        fit_position_y=0.5,
        fit_scale=0.5,
        fit_quiet_zone=4,
        filler_density=0.45,
        filler_opacity=0.85,
        auto_remove_background=True,
    )

    result = FittedQRGenerator.generate(logo, config)

    assert result.image is not None
    assert result.report.qr_count == 1
    assert result.report.mode == "fitted_single_qr"
    assert len(result.placements) == 1
    assert result.report.decorative_fill_enabled is True
    assert result.report.decorative_fill_pixels > 0

    # Optical verification should pass because single QR has clean quiet zone
    assert result.report.scan_status == "verified"
    verification = verify_qr_image(result.image, "https://antigravity.dev")
    assert verification.scannable is True


def test_fitted_qr_position_controls():
    logo = create_sample_logo(600)
    # Left positioned QR
    config_left = ShapeQRConfig(
        payload="https://antigravity.dev",
        mode="fitted_single_qr",
        output_resolution=600,
        fit_position_x=0.25,
        fit_position_y=0.5,
        fit_scale=0.4,
        auto_remove_background=True,
    )
    result_left = FittedQRGenerator.generate(logo, config_left)
    pos_x_left = result_left.placements[0].x

    # Right positioned QR
    config_right = ShapeQRConfig(
        payload="https://antigravity.dev",
        mode="fitted_single_qr",
        output_resolution=600,
        fit_position_x=0.75,
        fit_position_y=0.5,
        fit_scale=0.4,
        auto_remove_background=True,
    )
    result_right = FittedQRGenerator.generate(logo, config_right)
    pos_x_right = result_right.placements[0].x

    # Right placed QR should have strictly higher X position than left placed QR
    assert pos_x_right > pos_x_left


def test_fitted_qr_styles_and_gradients():
    logo = create_sample_logo(400)
    config = ShapeQRConfig(
        payload="https://antigravity.dev/custom",
        mode="fitted_single_qr",
        output_resolution=400,
        body_style="dots",
        body_rounding=0.4,
        eye_frame_style="rounded",
        eye_ball_style="rounded",
        gradient_enabled=True,
        gradient_colors=("#A71550", "#145A3A"),
        gradient_background_colors=("#FFF0F6", "#EDF7EF"),
        fit_scale=0.55,
        filler_density=0.5,
        filler_opacity=0.75,
        auto_remove_background=True,
    )

    result = FittedQRGenerator.generate(logo, config)
    assert result.image is not None
    assert result.report.body_style == "dots"
    assert result.report.gradient_enabled is True
    assert result.report.scan_status == "verified"


def test_preview_mask_function_and_endpoint():
    logo = create_sample_logo(200)
    buf = io.BytesIO()
    logo.save(buf, format="PNG")
    buf.seek(0)

    upload_file = UploadFile(file=buf, filename="sample.png")
    response = preview_mask(
        logo=upload_file,
        target_color="auto",
        tolerance=24,
        invert=False,
    )
    assert response.status_code == 200
    import json
    data = json.loads(response.body.decode())
    assert data["success"] is True
    assert "cleaned_image_base64" in data
    assert data["coverage_percent"] > 0


def test_tight_border_and_quiet_zone_settings():
    logo = create_sample_logo(300)
    config = ShapeQRConfig(
        payload="https://qr.tejasdarji.com/tight",
        mode="fitted_single_qr",
        output_resolution=500,
        fit_quiet_zone=1,
        tight_border=True,
        fit_scale=0.65,
        filler_density=0.45,
    )

    result = FittedQRGenerator.generate(logo, config)
    assert result.image is not None
    assert result.report.functional_regions[0]["quiet_zone_modules"] == 1
    assert result.report.scan_status == "verified"
    # When tight_border is active, image size conforms tightly to silhouette bounds + pad
    assert result.image.width <= 500 and result.image.height <= 500

