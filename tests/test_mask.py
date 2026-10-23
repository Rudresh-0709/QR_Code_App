"""Unit tests for logo loading and mask processing."""

import io
import numpy as np
from PIL import Image, ImageDraw
import pytest

from app.engine.mask import load_image_from_bytes, process_logo_mask


def test_load_png_bytes():
    img = Image.new("RGBA", (50, 50), (255, 0, 0, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    loaded = load_image_from_bytes(buf.getvalue(), "test.png")
    assert loaded.size == (50, 50)


def test_load_svg_bytes():
    svg_data = b'<svg width="100" height="100"><circle cx="50" cy="50" r="40" fill="black"/></svg>'
    loaded = load_image_from_bytes(svg_data, "test.svg")
    assert loaded.size == (100, 100)
    assert loaded.mode == "RGBA"


def test_mask_alpha_channel():
    # Square with transparent border
    img = Image.new("RGBA", (100, 100), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rectangle([25, 25, 75, 75], fill=(0, 0, 0, 255))

    mask = process_logo_mask(img, use_alpha=True)
    assert mask.shape == (100, 100)
    assert mask[50, 50] == True
    assert mask[10, 10] == False


def test_mask_grayscale_otsu():
    # Black circle on white background (no alpha)
    img = Image.new("RGB", (100, 100), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.ellipse([20, 20, 80, 80], fill=(0, 0, 0))

    mask = process_logo_mask(img)
    assert mask[50, 50] == True
    assert mask[5, 5] == False


def test_mask_invert():
    img = Image.new("RGB", (100, 100), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([25, 25, 75, 75], fill=(0, 0, 0))

    normal_mask = process_logo_mask(img, invert=False)
    inverted_mask = process_logo_mask(img, invert=True)

    assert normal_mask[50, 50] == True
    assert inverted_mask[50, 50] == False
    assert normal_mask[5, 5] == False
    assert inverted_mask[5, 5] == True


def test_mask_speck_removal():
    # Single tiny speck (3x3 pixels) + main shape
    img = Image.new("RGB", (100, 100), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([30, 30, 70, 70], fill=(0, 0, 0))
    draw.rectangle([5, 5, 6, 6], fill=(0, 0, 0))  # 4 pixels speck

    mask = process_logo_mask(img, min_speck_size=10)
    assert mask[50, 50] == True
    assert mask[5, 5] == False  # Speck removed
