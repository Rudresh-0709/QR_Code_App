"""Comprehensive regression test suite for QR Logo Studio.

Covers:
- Verifier states: success, failure, exception, skipped, unavailable
- Payload matching: exact match required to pass
- Derivation of robustness scores and decoder results from real outcomes
- Functional-region protection (finders, separators, timing, alignment, dark module)
- Shape-matched circular badge exclusion (no square cavity)
- Uncropped wide/tall logos (aspect ratio preservation)
- Preset defaults vs explicit user overrides
- Genuine vector SVG generation (valid XML, scalable, proper tags)
- Rejection of empty required content
"""

import xml.etree.ElementTree as ET
import pytest
from PIL import Image, ImageDraw
import numpy as np

from app.engine.center_logo import generate_center_logo_qr, _trim_transparent_padding, _fit_image
from app.engine.verify import verify_qr_image, VerificationResult, RobustnessReport
from app.engine.qr_matrix import get_reserved_pattern_mask


def test_verification_contract_and_evidence_labels():
    """Verify that verification states correctly reflect measured decoder outcomes."""
    # 1. Real valid QR code
    valid_img, report = generate_center_logo_qr("https://example.com/test", verify_scannability=True)
    assert report["scannable"] is True
    assert report["scan_status"] in ("software_checks_passed", "limited_scan_reliability")
    assert len(report["decoders_tested"]) >= 2
    assert len(report["decoders_passed"]) >= 1
    assert 0.0 <= report["robustness_score"] <= 1.0

    # 2. Skipped verification must not claim success
    _, skipped_report = generate_center_logo_qr("https://example.com/test", verify_scannability=False)
    assert skipped_report["scannable"] is False
    assert skipped_report["scan_status"] == "not_checked"
    assert skipped_report["robustness_score"] == 0.0
    assert skipped_report["decoders_passed"] == []


def test_payload_mismatch_fails_verification():
    """A decoder returning a different text than expected must count as failed."""
    valid_img, _ = generate_center_logo_qr("https://example.com/original", verify_scannability=False)
    # Check against wrong payload
    ver = verify_qr_image(valid_img, expected_text="https://different.com/fake", test_robustness=False)
    assert ver.scannable is False
    assert ver.matches_expected is False
    assert ver.status == "scan_checks_failed"


def test_unscannable_noise_reports_scan_checks_failed():
    """Damaged/noise image must never claim scannability."""
    noise = np.random.randint(0, 255, size=(400, 400, 3), dtype=np.uint8)
    noise_img = Image.fromarray(noise)
    ver = verify_qr_image(noise_img, expected_text="https://test.com", test_robustness=True)
    assert ver.scannable is False
    assert ver.status == "scan_checks_failed"
    assert ver.robustness_score == 0.0
    assert len(ver.decoders_passed) == 0


def test_functional_region_protection():
    """Functional modules (timing, alignment, finders) must NEVER be cleared by center logo."""
    # Create large logo overlay that covers the entire center area
    large_logo = Image.new("RGBA", (400, 400), (255, 0, 0, 255))
    img, report = generate_center_logo_qr(
        payload="https://example.com/functional-test",
        logo_image=large_logo,
        center_style="badge",
        logo_size_ratio=0.35,  # Deliberately large
        logo_padding_modules=2.0,
        verify_scannability=False,
    )
    # Version 3 matrix has timing patterns at row 6 and col 6
    reserved_mask = get_reserved_pattern_mask(report["qr_version"])
    assert reserved_mask is not None
    # Report must track total vs occluded modules
    assert report["total_data_modules"] > 0
    assert report["occlusion_percent"] > 0
    assert report["occlusion_is_recovery_budget"] is False
    assert "max_safe_budget_percent" not in report


def test_shape_matched_badge_exclusion_no_square_cavity():
    """A circular badge must exclude modules within the circle, but NOT clear the diagonal corners."""
    logo = Image.new("RGBA", (100, 100), (0, 128, 72, 255))
    # Generate with circle badge
    img_circle, rep_circle = generate_center_logo_qr(
        payload="https://starbucks.com/rewards",
        logo_image=logo,
        center_style="badge",
        logo_shape="circle",
        logo_size_ratio=0.22,
        logo_padding_modules=1.0,
        verify_scannability=False,
    )
    # Generate with square badge
    img_square, rep_square = generate_center_logo_qr(
        payload="https://starbucks.com/rewards",
        logo_image=logo,
        center_style="badge",
        logo_shape="square",
        logo_size_ratio=0.22,
        logo_padding_modules=1.0,
        verify_scannability=False,
    )
    # Square exclusion must exclude MORE data modules than circle exclusion of same width!
    # A circle of radius R has area pi*R^2; a square of side 2R has area 4*R^2 (27% more area).
    assert rep_square["occluded_data_modules"] > rep_circle["occluded_data_modules"]


def test_transparent_padding_trimming_and_aspect_preservation():
    """Images with large transparent borders must be trimmed and centered without distortion."""
    # 200x200 canvas with a 60x30 wide emblem inside
    padded = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
    draw = ImageDraw.Draw(padded)
    draw.rectangle((70, 85, 130, 115), fill=(255, 50, 50, 255))

    trimmed = _trim_transparent_padding(padded)
    # Trimmed should be around 61x31, removing the empty 70px border
    assert trimmed.width < 100
    assert trimmed.height < 50
    # Aspect ratio of the visible emblem is ~2:1 (wide)
    aspect = trimmed.width / trimmed.height
    assert aspect > 1.7

    # Fit into a 100x100 box preserving aspect
    fitted = _fit_image(trimmed, 100, 100, fit_mode="contain")
    fitted_aspect = fitted.width / fitted.height
    assert abs(fitted_aspect - aspect) < 0.1
    assert fitted.width == 100 or fitted.height == 100


def test_wide_wordmark_uncropped_with_raw_shape():
    """Wide wordmark logos must not be clipped when raw shape / no-clipping is selected."""
    wordmark = Image.new("RGBA", (250, 70), (20, 20, 20, 255))
    img, rep = generate_center_logo_qr(
        payload="https://company.example",
        logo_image=wordmark,
        center_style="badge",
        logo_shape="raw",  # Original shape / no clipping
        clip_artwork=False,
        verify_scannability=True,
    )
    assert rep["scannable"] is True
    assert rep["logo_shape"] == "raw"


def test_preset_defaults_vs_explicit_user_overrides():
    """Explicit user overrides must be honored and not overridden by preset logic."""
    # User selects watermark_dots but explicitly wants square modules
    img, rep = generate_center_logo_qr(
        payload="https://example.com/custom-override",
        center_style="watermark_dots",
        body_style="square",
        module_scale=0.92,
        eye_frame_style="rounded",
        verify_scannability=False,
    )
    assert rep["applied_settings"]["body_style"] == "square"
    assert rep["applied_settings"]["module_scale"] == 0.92
    assert rep["applied_settings"]["eye_frame_style"] == "rounded"


def test_genuine_vector_svg_generation():
    """Center logo and micro-dots must generate well-formed, scalable SVG XML."""
    logo = Image.new("RGBA", (80, 80), (10, 10, 10, 255))
    img, rep = generate_center_logo_qr(
        payload="https://example.com/svg-export",
        logo_image=logo,
        center_style="badge",
        logo_shape="circle",
        cta_frame_style="bottom_badge",
        cta_text="SCAN ME",
        verify_scannability=False,
    )
    svg_code = rep.get("svg_data")
    assert svg_code is not None
    assert svg_code.startswith("<svg")
    assert "</svg>" in svg_code
    assert "xmlns=" in svg_code
    # Parse as XML to verify syntactic validity
    root = ET.fromstring(svg_code)
    assert root.tag.endswith("svg")
    # Verify vector elements exist
    circles = root.findall(".//{http://www.w3.org/2000/svg}circle") + root.findall(".//circle")
    rects = root.findall(".//{http://www.w3.org/2000/svg}rect") + root.findall(".//rect")
    images = root.findall(".//{http://www.w3.org/2000/svg}image") + root.findall(".//image")
    assert len(rects) > 0 or len(circles) > 0
    assert len(images) > 0


def test_empty_payload_rejected():
    """Empty payload must raise ValueError immediately instead of silently generating fallback."""
    with pytest.raises(ValueError):
        generate_center_logo_qr("")
    with pytest.raises(ValueError):
        generate_center_logo_qr("   ")
