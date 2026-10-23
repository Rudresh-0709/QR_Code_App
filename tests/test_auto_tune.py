"""Unit tests for auto_tune.py optimization engine."""

import numpy as np
import pytest

from app.engine.auto_tune import auto_tune_qr


def test_auto_tune_contrast_style():
    content = "https://example.com/c/abc123"
    # Circular logo shape with foreground and background
    mask = np.zeros((100, 100), dtype=bool)
    for y in range(100):
        for x in range(100):
            if (x - 50) ** 2 + (y - 50) ** 2 < 35 ** 2:
                mask[y, x] = True

    result = auto_tune_qr(
        content=content,
        mask=mask,
        render_style="contrast",
        bg_style="dots",
        initial_bg_scale=0.45,
        min_resolution=800,
    )

    assert result.verification.scannable == True
    assert result.verification.matches_expected == True
    assert result.shape_visibility >= 0.60
    assert result.params_used["render_style"] == "contrast"
    assert result.verification.robustness.scale_300px == True
    assert result.verification.robustness.phone_camera == True


def test_auto_tune_cutout_style_fallback_or_warning():
    content = "https://example.com/c/abc123"
    # Extremely sparse mask that cannot scan at high shape visibility
    mask = np.zeros((100, 100), dtype=bool)
    mask[::15, ::15] = True

    result = auto_tune_qr(
        content=content,
        mask=mask,
        render_style="cutout",
        initial_shape_strength=1.0,
        min_resolution=800,
    )

    # In cutout mode, if visibility >= 0.6 cannot scan, warning is issued
    assert result.image is not None
    assert result.params_used["render_style"] == "cutout"
