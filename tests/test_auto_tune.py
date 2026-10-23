"""Unit tests for auto_tune.py optimization engine."""

import numpy as np
from PIL import Image, ImageDraw
import pytest

from app.engine.auto_tune import auto_tune_qr


def test_auto_tune_with_solid_square_mask():
    content = "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Alice Smith\r\nTEL:555-1234\r\nEND:VCARD\r\n"
    # A full solid square mask can scan at high strength
    mask = np.ones((100, 100), dtype=bool)

    result = auto_tune_qr(
        content=content,
        mask=mask,
        initial_shape_strength=1.0,
        min_resolution=800,
    )

    assert result.verification.scannable == True
    assert result.verification.matches_expected == True
    assert result.params_used["shape_strength"] >= 0.0
    assert result.image.size[0] >= 800


def test_auto_tune_with_difficult_sparse_mask():
    content = "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Bob Jones\r\nEMAIL:bob@example.com\r\nEND:VCARD\r\n"
    # Truly sparse pattern across the canvas (dots every 8 pixels)
    mask = np.zeros((100, 100), dtype=bool)
    mask[::8, ::8] = True

    # Initial strength 1.0 cannot scan, auto-tune must reduce strength to ensure it scans
    result = auto_tune_qr(
        content=content,
        mask=mask,
        initial_shape_strength=1.0,
        min_resolution=800,
    )

    assert result.verification.scannable == True
    assert result.verification.matches_expected == True
    assert result.params_used["shape_strength"] < 1.0
