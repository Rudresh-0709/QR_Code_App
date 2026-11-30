"""Tests for Background Removal Middleware."""

import numpy as np
from PIL import Image, ImageDraw
from app.services.bg_removal import auto_detect_background_color, remove_background


def test_auto_detect_white_background():
    img = Image.new("RGB", (100, 100), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([25, 25, 75, 75], fill=(31, 77, 58))  # Dark green logo in center

    bg_color = auto_detect_background_color(img)
    assert bg_color == (255, 255, 255)


def test_remove_white_background_preserves_center():
    # White background with dark square, containing an internal white circle
    img = Image.new("RGB", (100, 100), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, 80, 80], fill=(0, 0, 0))
    draw.ellipse([40, 40, 60, 60], fill=(255, 255, 255))  # Internal white eye

    out_img, mask = remove_background(img, target_color="auto", tolerance=20)
    assert out_img.mode == "RGBA"

    # Exterior corners should be background (mask=False)
    assert not mask[5, 5]
    assert not mask[95, 95]

    # Outer dark rectangle should be foreground (mask=True)
    assert mask[25, 25]

    # Internal white circle should be preserved as foreground because it's not connected to perimeter!
    assert mask[50, 50]


def test_invert_background_removal():
    img = Image.new("RGB", (60, 60), (0, 0, 0))  # Black background
    draw = ImageDraw.Draw(img)
    draw.rectangle([15, 15, 45, 45], fill=(255, 255, 255))  # White logo

    _, mask_normal = remove_background(img, target_color="#000000", tolerance=15, invert=False)
    assert mask_normal[30, 30]
    assert not mask_normal[0, 0]

    _, mask_inverted = remove_background(img, target_color="#000000", tolerance=15, invert=True)
    assert not mask_inverted[30, 30]
    assert mask_inverted[0, 0]
