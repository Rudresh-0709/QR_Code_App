"""Tests for Center-Logo QR code generation and verification."""

import pytest
from PIL import Image, ImageDraw
from app.engine.center_logo import generate_center_logo_qr
from app.engine.cta_frame import render_cta_frame


def _create_dummy_logo(color: str = "#E50914", size: int = 120) -> Image.Image:
    """Create a sample circular icon logo."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse((4, 4, size - 4, size - 4), fill=color)
    # Draw simple letter M or emblem
    draw.rectangle((size // 4, size // 4, size * 3 // 4, size * 3 // 4), fill="#FFFFFF")
    return img


def test_generate_badge_center_logo():
    logo = _create_dummy_logo("#DA291C", 140)
    img, report = generate_center_logo_qr(
        payload="https://mcdonalds.com",
        logo_image=logo,
        center_style="badge",
        body_style="square",
        eye_frame_style="rounded",
        eye_ball_style="rounded",
        eye_frame_color="#DA291C",
        eye_ball_color="#DA291C",
        logo_shape="circle",
        logo_size_ratio=0.20,
        verify_scannability=True,
    )
    assert img is not None
    assert img.width >= 600
    assert report["has_logo"] is True
    assert report["scannable"] is True
    assert report["error_correction"] == "H"


def test_generate_watermark_dots_concentric_eyes():
    logo = _create_dummy_logo("#4D148C", 140)
    img, report = generate_center_logo_qr(
        payload="https://fedex.com",
        logo_image=logo,
        center_style="watermark_dots",
        eye_frame_color="#4D148C",  # FedEx Purple
        eye_ball_color="#FF6600",  # FedEx Orange
        logo_shape="rounded_rect",
        verify_scannability=True,
    )
    assert img is not None
    assert report["body_style"] == "dots"
    assert report["eye_frame_style"] == "concentric_circle"
    assert report["scannable"] is True


def test_cta_frame_rendering():
    qr = Image.new("RGBA", (400, 400), (255, 255, 255, 255))
    draw = ImageDraw.Draw(qr)
    draw.rectangle((50, 50, 350, 350), fill=(0, 0, 0, 255))

    framed = render_cta_frame(
        qr,
        cta_text="SCAN ME",
        frame_style="bottom_badge",
        text_color="#FFFFFF",
        frame_bg_color="#000000",
    )
    assert framed.height > qr.height
    assert framed.width > qr.width
