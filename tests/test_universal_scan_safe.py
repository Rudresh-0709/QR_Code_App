"""Universal Scan-Safe Artistic QR Mosaic Generator test suite.

Tests shape-independent geometric analysis, scan optimization, 3 generation modes
(artistic, balanced, scan_priority), multiscale/blur scan validation, and zero boundary
violations across 9 distinct shape categories.
"""

from __future__ import annotations

import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import pytest

from app.multi_qr_shape.analysis import ShapeAnalysisResult, ShapeAnalyzer
from app.multi_qr_shape.generator import MultiQRShapeGenerator
from app.multi_qr_shape.models import ShapeQRConfig
from app.multi_qr_shape.optimizer import UniversalScanOptimizer
from app.multi_qr_shape.qr import MiniQRGenerator
from app.multi_qr_shape.validation import QRScanValidator

ROOT = Path(__file__).resolve().parents[1]
SAMPLE_LOTUS = ROOT / "samples" / "multi_qr_shape_lotus_source.png"
PAYLOAD = "https://example.com/scan-safe"


# =============================================================================
# Synthetic Shape Generators
# =============================================================================

def make_solid_circle(size: int = 500, radius: int = 200) -> Image.Image:
    """Category 1: Solid circle / compact convex silhouette."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    cx, cy = size // 2, size // 2
    draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=(30, 30, 30, 255))
    return img


def make_ring_with_hole(size: int = 500, outer_r: int = 220, inner_r: int = 100) -> Image.Image:
    """Category 2: Donut ring with transparent hole."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    cx, cy = size // 2, size // 2
    draw.ellipse((cx - outer_r, cy - outer_r, cx + outer_r, cy + outer_r), fill=(20, 80, 160, 255))
    draw.ellipse((cx - inner_r, cy - inner_r, cx + inner_r, cy + inner_r), fill=(0, 0, 0, 0))
    return img


def make_letter_with_holes(size: int = 500) -> Image.Image:
    """Category 3: Letterform with enclosed holes (like 'B' or '8')."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    # Outer block
    draw.rounded_rectangle((80, 60, 420, 440), radius=60, fill=(180, 40, 40, 255))
    # Two internal holes
    draw.rounded_rectangle((180, 110, 360, 220), radius=30, fill=(0, 0, 0, 0))
    draw.rounded_rectangle((180, 270, 360, 390), radius=30, fill=(0, 0, 0, 0))
    return img


def make_wide_horizontal(width: int = 700, height: int = 250) -> Image.Image:
    """Category 4: Wide horizontal banner silhouette."""
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((30, 25, width - 30, height - 25), radius=35, fill=(40, 120, 60, 255))
    return img


def make_tall_narrow(width: int = 250, height: int = 700) -> Image.Image:
    """Category 5: Tall narrow column silhouette."""
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((25, 30, width - 25, height - 30), radius=35, fill=(120, 40, 100, 255))
    return img


def make_multi_component_islands(size: int = 600) -> Image.Image:
    """Category 6: Multiple disconnected islands."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    # Island 1 (large main island)
    draw.ellipse((60, 60, 340, 340), fill=(50, 50, 120, 255))
    # Island 2 (medium satellite)
    draw.rounded_rectangle((380, 80, 540, 240), radius=20, fill=(50, 50, 120, 255))
    # Island 3 (bottom satellite)
    draw.ellipse((200, 400, 450, 560), fill=(50, 50, 120, 255))
    return img


def make_star_shape(size: int = 500, points: int = 8, outer_r: int = 220, inner_r: int = 120) -> Image.Image:
    """Category 7: Star with sharp points and concave arms."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    cx, cy = size / 2.0, size / 2.0
    poly = []
    angle_step = math.pi / points
    for i in range(2 * points):
        r = outer_r if (i % 2 == 0) else inner_r
        ang = i * angle_step - math.pi / 2
        poly.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))
    draw.polygon(poly, fill=(210, 140, 20, 255))
    return img


def load_lotus_image() -> Image.Image:
    """Category 8: Complex organic silhouette (Lotus sample)."""
    return Image.open(SAMPLE_LOTUS).convert("RGBA")


def make_too_thin_shape(width: int = 400, height: int = 300, thickness: int = 14) -> Image.Image:
    """Category 9: Deliberately too-thin shape that cannot fit any functional QR."""
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    # Narrow diagonal ribbon or thin horizontal strip
    y = height // 2 - thickness // 2
    draw.rectangle((20, y, width - 20, y + thickness), fill=(100, 100, 100, 255))
    return img


# =============================================================================
# Shape Analyzer Unit Tests
# =============================================================================

def test_shape_analyzer_detects_holes_and_components():
    ring = make_ring_with_hole(500, outer_r=200, inner_r=80)
    alpha = np.asarray(ring.getchannel("A"))
    analysis = ShapeAnalyzer.analyze(alpha > 0)

    assert analysis.num_holes >= 1
    assert analysis.shape_category in {"hollow_ring", "compact_silhouette"}
    assert analysis.max_thickness_px > 0
    assert analysis.max_inscribed_square_size > 0


def test_shape_analyzer_detects_multi_component():
    islands = make_multi_component_islands(600)
    alpha = np.asarray(islands.getchannel("A"))
    analysis = ShapeAnalyzer.analyze(alpha > 0)

    assert analysis.num_connected_components >= 3
    assert analysis.shape_category == "multi_component"
    assert len(analysis.candidate_regions) >= 1


def test_shape_analyzer_detects_elongated_aspects():
    wide = make_wide_horizontal(700, 200)
    wide_analysis = ShapeAnalyzer.analyze(np.asarray(wide.getchannel("A")) > 0)
    assert wide_analysis.aspect_ratio > 2.0

    tall = make_tall_narrow(200, 700)
    tall_analysis = ShapeAnalyzer.analyze(np.asarray(tall.getchannel("A")) > 0)
    assert tall_analysis.aspect_ratio < 0.5


# =============================================================================
# Universal Scan-Safe Generation Across the 9 Categories
# =============================================================================

@pytest.mark.parametrize("shape_fn,category_name", [
    (make_solid_circle, "solid_circle"),
    (make_ring_with_hole, "ring_with_hole"),
    (make_letter_with_holes, "letter_with_holes"),
    (make_wide_horizontal, "wide_horizontal"),
    (make_tall_narrow, "tall_narrow"),
    (make_multi_component_islands, "multi_component_islands"),
    (make_star_shape, "star_with_points"),
    (load_lotus_image, "irregular_lotus"),
])
def test_scan_priority_mode_scannable_and_zero_boundary_violations(shape_fn, category_name):
    logo = shape_fn()
    gen = MultiQRShapeGenerator()
    config = ShapeQRConfig(
        payload=PAYLOAD,
        output_resolution=600,
        tile_size_px=75,
        generation_mode="scan_priority",
        transparent_background=True,
    )
    result = gen.generate(logo, config)

    # 1. Zero boundary violations
    assert result.report.boundary_violations == 0, f"Boundary violations in {category_name}"

    # 2. Functional region placed
    assert len(result.report.functional_regions) >= 1
    assert result.report.functional_regions[0]["size_px"] > 0

    # 3. Scan verification: verified full image or crop
    assert result.report.scan_status in {"verified_full_image", "verified_crop_only"}
    assert result.report.whole_image_scannable or result.report.crop_scannable

    # 4. Report details
    assert result.report.generation_mode == "scan_priority"
    assert result.report.shape_analysis["canvas_size"] == (600, 600) or result.report.shape_analysis["canvas_size"] == result.report.output_size


def test_artistic_mode_pure_seamless_mosaic():
    logo = make_solid_circle(500)
    gen = MultiQRShapeGenerator()
    config = ShapeQRConfig(
        payload=PAYLOAD,
        output_resolution=500,
        tile_size_px=70,
        generation_mode="artistic",
        transparent_background=True,
    )
    result = gen.generate(logo, config)

    # In artistic mode, no functional region cutout is forced
    assert result.report.generation_mode == "artistic"
    assert len(result.report.functional_regions) == 0
    assert result.report.boundary_violations == 0
    assert result.report.coverage_percent > 0


def test_balanced_mode_adaptively_places_functional_qr():
    logo = make_solid_circle(600)
    gen = MultiQRShapeGenerator()
    config = ShapeQRConfig(
        payload=PAYLOAD,
        output_resolution=600,
        tile_size_px=80,
        generation_mode="balanced",
        transparent_background=True,
    )
    result = gen.generate(logo, config)

    assert result.report.generation_mode == "balanced"
    assert result.report.boundary_violations == 0
    assert result.report.scan_status in {"verified_full_image", "verified_crop_only"}
    assert len(result.report.functional_regions) == 1


def test_too_thin_shape_category_graceful_limitation_reporting():
    """Category 9: Too-thin shape where QR cannot fit must gracefully report unverified without crashing."""
    thin_logo = make_too_thin_shape(400, 300, thickness=12)
    gen = MultiQRShapeGenerator()
    config = ShapeQRConfig(
        payload=PAYLOAD,
        output_resolution=(400, 300),
        tile_size_px=60,
        generation_mode="balanced",
        transparent_background=True,
    )
    result = gen.generate(thin_logo, config)

    # Must complete safely without error
    assert result.image is not None
    assert result.report.boundary_violations == 0
    # Functional QR cannot fit in a 12px strip
    assert len(result.report.functional_regions) == 0
    # Report contains clear diagnostic adjustment note
    assert any("too narrow" in adj.lower() for adj in result.report.reported_adjustments)


def test_scan_validator_multiscale_and_blur():
    """Verify QRScanValidator tests multiscale downsampling and optical blur resilience."""
    logo = make_solid_circle(600)
    gen = MultiQRShapeGenerator()
    config = ShapeQRConfig(
        payload="https://scan.test",
        output_resolution=600,
        tile_size_px=80,
        generation_mode="scan_priority",
    )
    result = gen.generate(logo, config)

    validator = QRScanValidator()
    if validator.decoder_names:
        report = validator.verify_rendered_artwork(
            result.image,
            "https://scan.test",
            functional_box=(
                result.report.functional_regions[0]["x"],
                result.report.functional_regions[0]["y"],
                result.report.functional_regions[0]["size_px"],
                result.report.functional_regions[0]["size_px"],
            ),
        )
        assert report.scan_status in {"verified_full_image", "verified_crop_only"}
        assert report.robustness_score > 0.0
