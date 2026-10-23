"""Unit tests for grid fitting, composition with shape_strength, and high-res rendering."""

import numpy as np
from PIL import Image
import pytest

from app.engine.qr_matrix import generate_qr_matrix
from app.engine.compose import (
    fit_mask_to_grid,
    compose_qr_grid,
    render_high_res_qr,
    export_svg,
    parse_color,
)


def test_parse_color():
    assert parse_color("#000000") == (0, 0, 0)
    assert parse_color("#ffffff") == (255, 255, 255)
    assert parse_color("#f00") == (255, 0, 0)
    assert parse_color((10, 20, 30)) == (10, 20, 30)
    assert parse_color("black") == (0, 0, 0)


def test_fit_mask_to_grid():
    mask = np.zeros((100, 100), dtype=bool)
    mask[25:75, 25:75] = True  # Center square

    # With crop_to_content=False, outer edges remain False
    fitted = fit_mask_to_grid(mask, grid_size=33, crop_to_content=False)
    assert fitted.shape == (33, 33)
    assert fitted[16, 16] == True
    assert fitted[0, 0] == False


def test_compose_qr_grid_strength_0():
    qr = generate_qr_matrix("TEST DATA", version=2, error_level="H")
    mask = np.zeros((50, 50), dtype=bool)  # Empty mask

    # At strength 0.0, output should match original QR matrix exactly
    composed, _ = compose_qr_grid(qr, mask, shape_strength=0.0)
    assert np.array_equal(composed, qr.matrix)


def test_compose_qr_grid_reserved_patterns_preserved():
    qr = generate_qr_matrix("TEST DATA", version=2, error_level="H")
    mask = np.zeros((50, 50), dtype=bool)  # Empty mask

    # At strength 1.0 with empty mask, data cells are False, but reserved patterns MUST match
    composed, _ = compose_qr_grid(qr, mask, shape_strength=1.0)

    # For every reserved module, composed must match original
    assert np.array_equal(composed[qr.reserved_mask], qr.matrix[qr.reserved_mask])


def test_render_high_res_qr():
    grid = np.zeros((25, 25), dtype=bool)
    grid[0, 0] = True

    img = render_high_res_qr(
        grid,
        quiet_zone=4,
        min_resolution=1500,
        module_color="#000000",
        background_color="#FFFFFF",
    )

    # Output dimensions must be at least 1500x1500px
    assert img.size[0] >= 1500
    assert img.size[1] >= 1500
    assert img.size[0] == img.size[1]  # Square
    assert img.mode == "RGB"


def test_export_svg():
    grid = np.zeros((21, 21), dtype=bool)
    grid[0, 0] = True
    svg_str = export_svg(grid, quiet_zone=4)
    assert "<svg" in svg_str
    assert "</svg>" in svg_str
    assert "<rect" in svg_str
