"""Module for automatically tuning shape_strength and QR version to ensure reliable scanning."""

from dataclasses import dataclass
from typing import Optional, Dict, Any, Union, Tuple
import numpy as np
from PIL import Image

from app.engine.qr_matrix import generate_qr_matrix, QRMatrixInfo
from app.engine.compose import compose_qr_grid, render_high_res_qr
from app.engine.verify import verify_qr_image, VerificationResult


@dataclass
class AutoTuneResult:
    image: Image.Image
    composed_grid: np.ndarray
    grid_mask: np.ndarray
    verification: VerificationResult
    params_used: Dict[str, Any]


def auto_tune_qr(
    content: str,
    mask: np.ndarray,
    initial_shape_strength: float = 1.0,
    min_shape_strength: float = 0.0,
    strength_step: float = 0.1,
    version: Optional[int] = None,
    max_version_boost: int = 4,
    coverage_threshold: float = 0.35,
    min_resolution: int = 1500,
    module_color: Union[str, Tuple[int, int, int]] = (0, 0, 0),
    background_color: Union[str, Tuple[int, int, int]] = (255, 255, 255),
    quiet_zone: int = 4,
) -> AutoTuneResult:
    """Generate and automatically tune a logo-shaped QR code until it scans reliably.

    If the initial configuration fails verification, shape_strength is reduced
    (and QR version optionally increased) in steps until verification passes.
    """
    # 1. Determine baseline version
    base_qr = generate_qr_matrix(content, version=version, error_level="H")
    base_version = base_qr.version

    # Candidates for version: base, base + 2, base + 4 (up to 40)
    version_candidates = [base_version]
    for boost in range(2, max_version_boost + 1, 2):
        cand = base_version + boost
        if cand <= 40 and cand not in version_candidates:
            version_candidates.append(cand)

    # Candidate strengths from initial down to min
    strengths = []
    curr = initial_shape_strength
    while curr >= (min_shape_strength - 1e-5):
        strengths.append(round(curr, 3))
        curr -= strength_step
    if 0.0 not in strengths:
        strengths.append(0.0)

    # Search space: Prioritize highest shape strength first, then try version candidates
    search_space = []
    for s in strengths:
        for v in version_candidates:
            search_space.append((s, v))

    cache_qr: Dict[int, QRMatrixInfo] = {base_version: base_qr}

    winning_params = None
    winning_composed = None
    winning_mask = None
    iteration = 0

    for s, v in search_space:
        iteration += 1
        if v not in cache_qr:
            cache_qr[v] = generate_qr_matrix(content, version=v, error_level="H")
        qr_info = cache_qr[v]

        composed, grid_mask = compose_qr_grid(
            qr_info=qr_info,
            mask=mask,
            shape_strength=s,
            coverage_threshold=coverage_threshold,
        )

        # Fast verification at 600px without robustness tests during candidate search
        preview_img = render_high_res_qr(
            composed_grid=composed,
            quiet_zone=quiet_zone,
            min_resolution=600,
            module_color=module_color,
            background_color=background_color,
        )

        preview_ver = verify_qr_image(preview_img, expected_text=content, test_robustness=False)

        if preview_ver.scannable and preview_ver.matches_expected:
            winning_params = (s, v)
            winning_composed = composed
            winning_mask = grid_mask
            break

    # If no combination succeeded (e.g. at min_strength > 0), fallback to standard QR (strength=0.0)
    if winning_params is None:
        winning_params = (0.0, base_version)
        qr_info = cache_qr[base_version]
        winning_composed, winning_mask = compose_qr_grid(
            qr_info=qr_info,
            mask=mask,
            shape_strength=0.0,
        )
        fallback_used = True
    else:
        fallback_used = False

    final_strength, final_version = winning_params

    # Render final high-resolution image (>= min_resolution, default 1500px)
    final_img = render_high_res_qr(
        composed_grid=winning_composed,
        quiet_zone=quiet_zone,
        min_resolution=min_resolution,
        module_color=module_color,
        background_color=background_color,
    )

    # Full robustness verification on the final high-resolution deliverable
    final_verification = verify_qr_image(final_img, expected_text=content, test_robustness=True)

    params_used = {
        "version": final_version,
        "shape_strength": final_strength,
        "error_level": "H",
        "coverage_threshold": coverage_threshold,
        "resolution": final_img.size,
        "iterations": iteration,
    }
    if fallback_used:
        params_used["fallback_used"] = True

    return AutoTuneResult(
        image=final_img,
        composed_grid=winning_composed,
        grid_mask=winning_mask,
        verification=final_verification,
        params_used=params_used,
    )
