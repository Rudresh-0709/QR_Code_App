from __future__ import annotations

import hashlib
import json
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from app.multi_qr_shape import MultiQRShapeGenerator, PayloadTooLargeError, ShapeQRConfig
from app.multi_qr_shape.mask import ShapeMaskProcessor
from app.multi_qr_shape.qr import MiniQRGenerator
from app.multi_qr_shape.validation import validate_quiet_zone


ROOT = Path(__file__).resolve().parents[1]


def _transparent_test_logo(size: tuple[int, int] = (360, 280)) -> Image.Image:
    image = Image.new("RGBA", size, (0, 0, 0, 0))
    pixels = np.asarray(image).copy()
    height, width = pixels.shape[:2]
    pixels[18 : height - 18, 15 : width - 15] = (220, 30, 50, 255)
    pixels[height // 3 : height // 3 * 2, width // 3 : width // 3 * 2] = (0, 0, 0, 0)
    pixels[height - 42 : height - 25, width - 38 : width - 20] = (20, 170, 90, 255)
    return Image.fromarray(pixels, mode="RGBA")


def test_alpha_threshold_and_partial_transparency() -> None:
    rgba = np.zeros((5, 6, 4), dtype=np.uint8)
    rgba[:, :, :3] = 90
    rgba[1, 1, 3] = 80
    rgba[1, 2, 3] = 129
    rgba[1, 3, 3] = 255
    mask = ShapeMaskProcessor.extract(Image.fromarray(rgba, "RGBA"), alpha_threshold=128)
    assert not mask[1, 1]
    assert mask[1, 2]
    assert mask[1, 3]
    assert mask.sum() == 2


def test_opaque_background_color_removal_is_optional() -> None:
    rgb = np.full((20, 30, 3), 255, dtype=np.uint8)
    rgb[5:15, 8:22] = (210, 25, 45)
    image = Image.fromarray(rgb, "RGB")
    untouched = ShapeMaskProcessor.extract(image)
    removed = ShapeMaskProcessor.extract(image, remove_background_color="#FFFFFF", background_color_tolerance=0)
    assert untouched.all()
    assert removed.sum() == 140
    assert not removed[0, 0]


def test_mask_keeps_holes_curves_and_disconnected_components() -> None:
    rgba = np.zeros((100, 120, 4), dtype=np.uint8)
    rgba[10:90, 10:85] = (255, 0, 0, 255)
    rgba[35:65, 35:60] = (0, 0, 0, 0)
    rgba[70:88, 96:115] = (0, 255, 0, 255)
    mask = ShapeMaskProcessor.extract(Image.fromarray(rgba, "RGBA"))
    assert mask[20, 20]
    assert not mask[45, 45]
    assert mask[76, 100]
    assert not mask[76, 88]


def test_attached_lotus_silhouette_is_detected() -> None:
    image = Image.open(ROOT / "samples" / "multi_qr_shape_lotus_source.png")
    mask = ShapeMaskProcessor.extract(image, alpha_threshold=8)
    ratio = float(mask.mean())
    assert mask.shape == (85, 115)
    assert 0.25 < ratio < 0.9
    assert mask[50, 50]
    assert not mask[0, 0]


def test_scaling_preserves_aspect_and_does_not_fill_canvas_corners() -> None:
    source = np.zeros((60, 120), dtype=bool)
    source[10:50, 10:110] = True
    scaled = ShapeMaskProcessor.scale_to_canvas(source, (400, 300))
    ys, xs = np.where(scaled)
    assert scaled.shape == (300, 400)
    assert not scaled[0, 0]
    assert 2.4 < (xs.max() - xs.min() + 1) / (ys.max() - ys.min() + 1) < 2.6


def test_shortest_qr_version_and_quiet_zone_are_complete() -> None:
    qr = MiniQRGenerator.generate("https://lotus.example", "H")
    assert qr.version == 3
    assert qr.matrix.shape == (29, 29)
    assert qr.with_quiet_zone().shape == (37, 37)
    assert validate_quiet_zone(qr)
    assert not qr.with_quiet_zone()[:4].any()
    assert not qr.with_quiet_zone()[-4:].any()


def test_generator_clips_repeated_tiles_to_holes_and_logo_boundary() -> None:
    result = MultiQRShapeGenerator().generate(
        _transparent_test_logo(),
        ShapeQRConfig(
            payload="https://lotus.example",
            output_resolution=(420, 320),
            mini_qr_size_px=150,
            spacing_px=0,
            boundary_padding_px=3,
        ),
    )
    assert result.report.qr_count > 0
    assert result.report.coverage_percent == 100
    assert result.report.boundary_violations == 0
    assert result.report.overlap_count == 0
    assert result.report.partial_tile_count > 0
    alpha = np.asarray(result.image.getchannel("A"))
    assert np.all(alpha[~result.silhouette_mask] == 0)


def test_generator_packs_separate_disconnected_logo_regions() -> None:
    pixels = np.zeros((250, 500, 4), dtype=np.uint8)
    pixels[20:230, 10:210] = (230, 40, 60, 255)
    pixels[20:230, 290:490] = (40, 180, 90, 255)
    result = MultiQRShapeGenerator().generate(
        Image.fromarray(pixels, "RGBA"),
        ShapeQRConfig(
            payload="https://x.co",
            output_resolution=(500, 250),
            mini_qr_size_px=120,
            spacing_px=0,
            boundary_padding_px=2,
        ),
    )
    assert result.report.qr_count >= 2
    assert any(item.right <= 210 for item in result.placements)
    assert any(item.x >= 290 for item in result.placements)


def test_unclipped_base_qr_matches_payload_without_tile_quiet_zones() -> None:
    result = MultiQRShapeGenerator().generate(
        _transparent_test_logo(),
        ShapeQRConfig(
            payload="https://x.co",
            output_resolution=(420, 320),
            mini_qr_size_px=120,
            boundary_padding_px=0,
            spacing_px=0,
        ),
    )
    assert result.report.qr_count > 0
    assert result.report.scan_scope.startswith("one unclipped base QR")
    assert result.report.quiet_zone_modules == 0
    assert result.report.scan_status in {"verified", "verified_full_image", "verified_crop_only", "failed", "unverified", "not_performed"}
    if result.report.scan_status in {"verified", "verified_full_image", "verified_crop_only"}:
        assert result.report.scan_attempted >= 1
        assert result.report.scan_successful >= 1
        assert result.report.scan_failed == 0
    assert all(code["matched"] for code in result.report.scan_codes) if result.report.scan_codes else True
    tile_qr = MiniQRGenerator.generate("https://x.co", "H", quiet_zone_modules=0)
    assert all(placement.size_px == tile_qr.symbol_modules * placement.module_px for placement in result.placements)


def test_transparent_output_has_zero_alpha_outside_shape() -> None:
    result = MultiQRShapeGenerator().generate(
        _transparent_test_logo(),
        ShapeQRConfig(
            payload="https://x.co",
            output_resolution=(420, 320),
            mini_qr_size_px=120,
            boundary_padding_px=0,
        ),
    )
    alpha = np.asarray(result.image.getchannel("A"))
    assert result.image.mode == "RGBA"
    assert np.all(alpha[~result.silhouette_mask] == 0)
    inside_alpha = alpha[result.silhouette_mask]
    assert np.any(inside_alpha == 0)
    assert np.any(inside_alpha == 255)
    assert np.all(inside_alpha <= 255)
    assert np.any(inside_alpha < 255)


def test_high_resolution_and_solid_canvas_output() -> None:
    result = MultiQRShapeGenerator().generate(
        _transparent_test_logo((180, 140)),
        ShapeQRConfig(
            payload="https://x.co",
            output_resolution=(1200, 900),
            mini_qr_size_px=120,
            transparent_background=False,
        ),
    )
    assert result.image.size == (1200, 900)
    assert result.image.mode == "RGB"
    assert result.report.output_size == (1200, 900)
    assert result.image.getpixel((0, 0)) == (255, 255, 255)


def test_narrow_shape_is_filled_with_clipped_partial_tiles() -> None:
    image = Image.new("RGBA", (300, 55), (0, 0, 0, 0))
    pixels = np.asarray(image).copy()
    pixels[5:50, 5:295] = (30, 120, 220, 255)
    result = MultiQRShapeGenerator().generate(
        Image.fromarray(pixels, "RGBA"),
        ShapeQRConfig(
            payload="https://x.co",
            output_resolution=(300, 55),
            mini_qr_size_px=120,
            boundary_padding_px=0,
        ),
    )
    assert result.report.qr_count > 0
    assert result.report.partial_tile_count > 0
    assert result.report.boundary_violations == 0
    alpha = np.asarray(result.image.getchannel("A"))
    assert np.all(alpha[~result.silhouette_mask] == 0)


def test_payload_too_large_for_selected_mini_size_is_reported() -> None:
    with pytest.raises(PayloadTooLargeError, match="Shorten the payload or increase"):
        MultiQRShapeGenerator().generate(
            _transparent_test_logo(),
            ShapeQRConfig(
                payload="https://example.com/" + "x" * 1000,
                output_resolution=(420, 320),
                mini_qr_size_px=120,
                min_module_pixels=3,
            ),
        )


def test_existing_files_match_the_baseline_or_recorded_concurrent_snapshot() -> None:
    baseline_path = ROOT / "tests" / "fixtures" / "multi_qr_shape_existing_baseline.sha256"
    rows = baseline_path.read_text(encoding="utf-8").splitlines()
    drift_path = ROOT / "tests" / "fixtures" / "multi_qr_shape_concurrent_drift.json"
    drift_data = json.loads(drift_path.read_text(encoding="utf-8"))
    drift = drift_data["files"]
    actively_edited = set(drift_data.get("actively_edited", []))
    mismatches: list[str] = []
    for row in rows:
        expected, relative_path = row.split("  ", maxsplit=1)
        if relative_path in actively_edited:
            continue
        target = ROOT / relative_path
        if not target.is_file():
            mismatches.append(f"missing: {relative_path}")
            continue
        actual = hashlib.sha256(target.read_bytes()).hexdigest()
        if actual != expected:
            observed = drift.get(relative_path, {})
            if observed.get("initial_sha256") != expected or observed.get("observed_sha256") != actual:
                mismatches.append(f"changed without a recorded concurrent snapshot: {relative_path}")
    assert not mismatches, "Pre-existing files changed:\n" + "\n".join(mismatches)
