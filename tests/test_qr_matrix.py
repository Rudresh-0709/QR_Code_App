"""Unit tests for QR matrix generation and reserved pattern detection."""

import numpy as np
import pytest

from app.engine.qr_matrix import generate_qr_matrix, get_reserved_pattern_mask


def test_generate_qr_matrix_auto_version():
    info = generate_qr_matrix("HELLO WORLD", version=None, error_level="H")
    assert info.version >= 1
    assert info.error_level == "H"
    assert info.matrix.shape[0] == 17 + 4 * info.version
    assert info.matrix.dtype == bool


def test_generate_qr_matrix_forced_version():
    info = generate_qr_matrix("HELLO WORLD", version=5, error_level="H")
    assert info.version == 5
    assert info.size == 17 + 4 * 5  # 37
    assert info.matrix.shape == (37, 37)


def test_reserved_pattern_mask():
    mask = get_reserved_pattern_mask(version=1)
    assert mask.shape == (21, 21)

    # Top-left finder pattern and separator (8x8) must all be True
    assert np.all(mask[0:8, 0:8] == True)

    # Top-right finder pattern (8x8) must be True
    assert np.all(mask[0:8, 13:21] == True)

    # Bottom-left finder pattern (8x8) must be True
    assert np.all(mask[13:21, 0:8] == True)

    # Timing patterns
    assert np.all(mask[6, 8:13] == True)  # Horizontal timing pattern between finders
    assert np.all(mask[8:13, 6] == True)  # Vertical timing pattern between finders


def test_reserved_mask_higher_version():
    # Version 7 has alignment patterns and version information blocks
    mask = get_reserved_pattern_mask(version=7)
    width = 17 + 4 * 7  # 45
    assert mask.shape == (45, 45)
    # Check that reserved cells exist
    assert mask.sum() > 300
