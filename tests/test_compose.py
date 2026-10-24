"""Unit tests for grid fitting, composition with shape_strength, contrast rendering, and shape visibility."""

import numpy as np
from PIL import Image
import pytest

from app.engine.qr_matrix import generate_qr_matrix
from app.engine.compose import (
    fit_mask_to_grid,
    compose_qr_grid,
    render_contrast_qr,
    render_high_res_qr,
    calculate_shape_visibility,
    calculate_squint_metrics,
    export_svg,
    parse_color,
    blend_tint_color,
)


def test_parse_color():
    assert parse_color("#000000") == (0, 0, 0)
    assert parse_color("#ffffff") == (255, 255, 255)
    assert parse_color("#f00") == (255, 0, 0)
    assert parse_color((10, 20, 30)) == (10, 20, 30)
    assert parse_color("black") == (0, 0, 0)


def test_blend_tint_color():
    tint = blend_tint_color((0, 0, 0), (255, 255, 255), alpha=0.5)
    assert 120 <= tint[0] <= 135
    assert tint[0] == tint[1] == tint[2]


def test_fit_mask_to_grid():
    mask = np.zeros((100, 100), dtype=bool)
    mask[25:75, 25:75] = True  # Center square

    fitted = fit_mask_to_grid(mask, grid_size=33, crop_to_content=False, coverage_threshold=0.50)
    assert fitted.shape == (33, 33)
    assert fitted[16, 16] == True
    assert fitted[0, 0] == False


def test_compose_qr_grid_strength_0():
    qr = generate_qr_matrix("TEST DATA", version=2, error_level="H")
    mask = np.zeros((50, 50), dtype=bool)

    composed, _ = compose_qr_grid(qr, mask, shape_strength=0.0)
    assert np.array_equal(composed, qr.matrix)


def test_compose_qr_grid_reserved_patterns_preserved():
    qr = generate_qr_matrix("TEST DATA", version=2, error_level="H")
    mask = np.zeros((50, 50), dtype=bool)

    composed, _ = compose_qr_grid(qr, mask, shape_strength=1.0)
    assert np.array_equal(composed[qr.reserved_mask], qr.matrix[qr.reserved_mask])


def test_render_contrast_qr_dots():
    qr = generate_qr_matrix("https://example.com/c/abc123", version=4, error_level="H")
    grid_mask = np.zeros((qr.size, qr.size), dtype=bool)
    grid_mask[10:20, 10:20] = True

    img = render_contrast_qr(
        qr_info=qr,
        grid_mask=grid_mask,
        bg_style="dots",
        bg_module_scale=0.45,
        min_resolution=1500,
    )

    assert img.size[0] >= 1500
    assert img.size[1] >= 1500
    assert img.mode == "RGB"


def test_render_contrast_qr_tint():
    qr = generate_qr_matrix("https://example.com/c/abc123", version=4, error_level="H")
    grid_mask = np.zeros((qr.size, qr.size), dtype=bool)
    grid_mask[10:20, 10:20] = True

    img = render_contrast_qr(
        qr_info=qr,
        grid_mask=grid_mask,
        bg_style="tint",
        min_resolution=1500,
    )

    assert img.size[0] >= 1500
    assert img.size[1] >= 1500
    assert img.mode == "RGB"


def test_calculate_shape_visibility():
    qr = generate_qr_matrix("https://example.com/c/abc123", version=4, error_level="H")
    grid_mask = np.zeros((qr.size, qr.size), dtype=bool)
    grid_mask[8:25, 8:25] = True

    # The squint metric is a silhouette IoU, not the prior density correlation.
    contrast_img = render_contrast_qr(
        qr_info=qr,
        grid_mask=grid_mask,
        bg_style="dots",
        bg_module_scale=0.45,
        min_resolution=800,
    )
    vis = calculate_shape_visibility(contrast_img, grid_mask, reserved_mask=qr.reserved_mask)
    assert 0.0 <= vis <= 1.0
    assert calculate_squint_metrics(contrast_img, grid_mask)["iou"] == vis


def test_export_svg_contrast():
    qr = generate_qr_matrix("TEST DATA", version=2, error_level="H")
    grid_mask = np.zeros((qr.size, qr.size), dtype=bool)
    grid_mask[10:15, 10:15] = True

    svg_str = export_svg(
        composed_grid=qr.matrix,
        quiet_zone=4,
        grid_mask=grid_mask,
        render_style="contrast",
        bg_module_scale=0.45,
    )
    assert "<svg" in svg_str
    assert "</svg>" in svg_str
    assert "<rect" in svg_str


def test_gradient_and_caption_rendering_for_png_and_svg():
    qr = generate_qr_matrix("TEST DATA", version=2, error_level="H")
    png = render_high_res_qr(qr.matrix, quiet_zone=4, min_resolution=500,
                             module_gradient=("#102030", "#30a0d0"), caption="Logo QR")
    assert png.width >= 500
    assert png.height > png.width
    svg = export_svg(qr.matrix, module_gradient=("#102030", "#30a0d0"), caption="Logo QR")
    assert "module-gradient" in svg
    assert "Logo QR" in svg


def test_alignment_pattern_accent_color_is_rendered_in_png_and_svg():
    matrix = np.ones((3, 3), dtype=bool)
    alignment = np.zeros_like(matrix)
    alignment[1, 1] = True
    png = render_high_res_qr(matrix, quiet_zone=1, min_resolution=40,
        alignment_pattern_mask=alignment, pattern_accent_color="#00aa44")
    module_px = png.width // 5
    center = png.getpixel((2 * module_px + module_px // 2, 2 * module_px + module_px // 2))
    assert center == (0, 170, 68)
    svg = export_svg(matrix, quiet_zone=1, alignment_pattern_mask=alignment,
        pattern_accent_color="#00aa44")
    assert "#00aa44" in svg


def test_squint_iou_can_compare_negative_space_cutout_to_logo():
    logo = np.zeros((16, 16), dtype=bool)
    logo[4:12, 5:11] = True
    dark_plate = ~logo
    image = render_high_res_qr(dark_plate, quiet_zone=0, min_resolution=160)
    metrics = calculate_squint_metrics(image, logo, quiet_zone=0,
        inverse_observed_for_iou=True, iou_valid_mask=np.ones_like(logo))
    assert metrics["iou"] == pytest.approx(1.0)
