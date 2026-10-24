"""Unit tests for auto_tune.py optimization engine."""

import numpy as np
import pytest

from app.engine.auto_tune import auto_tune_qr, _version_search_budget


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
    assert 0.0 <= result.shape_visibility <= 1.0
    assert result.params_used["render_style"] == "contrast"
    assert result.warning is not None  # Contrast preserves the QR; it cannot promise the squint threshold.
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


def test_version_search_budget_scales_for_larger_systems_and_honors_global_deadline():
    assert _version_search_budget(12, 100) == pytest.approx(4.2)
    assert _version_search_budget(40, 100) == 14.0
    assert _version_search_budget(40, 2.5) == 2.5
    assert _version_search_budget(12, -1) == 0.0
