"""Unit tests for logo loading and mask processing."""

import io
import numpy as np
from PIL import Image, ImageDraw
import pytest

from app.engine.mask import load_image_from_bytes, process_logo_mask, crop_mask_to_content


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
    img = Image.new("RGBA", (100, 100), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rectangle([25, 25, 75, 75], fill=(0, 0, 0, 255))

    mask = process_logo_mask(img, use_alpha=True, crop_margin=None)
    assert mask.shape == (100, 100)
    assert mask[50, 50] == True
    assert mask[10, 10] == False


def test_mask_grayscale_otsu():
    img = Image.new("RGB", (100, 100), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.ellipse([20, 20, 80, 80], fill=(0, 0, 0))

    mask = process_logo_mask(img, crop_margin=None)
    assert mask[50, 50] == True
    assert mask[5, 5] == False


def test_mask_invert():
    img = Image.new("RGB", (100, 100), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([25, 25, 75, 75], fill=(0, 0, 0))

    normal_mask = process_logo_mask(img, invert=False, crop_margin=None)
    inverted_mask = process_logo_mask(img, invert=True, crop_margin=None)

    assert normal_mask[50, 50] == True
    assert inverted_mask[50, 50] == False
    assert normal_mask[5, 5] == False
    assert inverted_mask[5, 5] == True


def test_mask_speck_removal():
    img = Image.new("RGB", (100, 100), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([30, 30, 70, 70], fill=(0, 0, 0))
    draw.rectangle([5, 5, 6, 6], fill=(0, 0, 0))  # 4 pixels speck

    mask = process_logo_mask(img, min_speck_size=10, crop_margin=None)
    assert mask[50, 50] == True
    assert mask[5, 5] == False  # Speck removed


def test_crop_mask_to_content():
    raw_mask = np.zeros((100, 100), dtype=bool)
    raw_mask[40:60, 40:60] = True  # 20x20 in the center
    # 8% of 20 = ~2 px margin
    cropped = crop_mask_to_content(raw_mask, margin_ratio=0.08)
    assert cropped.shape[0] < 30
    assert cropped.shape[1] < 30
    assert cropped[cropped.shape[0] // 2, cropped.shape[1] // 2] == True


def test_mask_thicken_dilation():
    img = Image.new("RGBA", (100, 100), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    # Draw a 1-pixel thin vertical line
    draw.line([(50, 20), (50, 80)], fill=(0, 0, 0, 255), width=1)

    thin_mask = process_logo_mask(img, thicken_pixels=0, crop_margin=None)
    thick_mask = process_logo_mask(img, thicken_pixels=3, crop_margin=None)

    assert thick_mask.sum() > thin_mask.sum() * 3
