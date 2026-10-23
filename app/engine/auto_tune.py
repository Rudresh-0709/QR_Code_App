"""Module for automatically tuning QR code parameters to guarantee scannability
while strictly enforcing a minimum shape visibility floor (shape_visibility >= 0.60).
"""

from dataclasses import dataclass
from typing import Optional, Dict, Any, Union, Tuple, List
import numpy as np
from PIL import Image

from app.engine.qr_matrix import generate_qr_matrix, QRMatrixInfo
from app.engine.compose import (
    fit_mask_to_grid,
    compose_qr_grid,
    render_contrast_qr,
    render_high_res_qr,
    calculate_shape_visibility,
)
from app.engine.verify import verify_qr_image, VerificationResult


@dataclass
class AutoTuneResult:
    image: Image.Image
    grid_mask: np.ndarray
    verification: VerificationResult
    shape_visibility: float
    params_used: Dict[str, Any]
    warning: Optional[str] = None


def auto_tune_qr(
    content: str,
    mask: np.ndarray,
    render_style: str = "contrast",
    bg_style: str = "dots",
    initial_bg_scale: float = 0.45,
    max_bg_scale: float = 0.80,
    scale_step: float = 0.05,
    initial_shape_strength: float = 1.0,
    version: Optional[int] = None,
    max_version_boost: int = 4,
    min_shape_visibility: float = 0.60,
    coverage_threshold: float = 0.50,
    min_resolution: int = 1500,
    module_color: Union[str, Tuple[int, int, int]] = (0, 0, 0),
    background_color: Union[str, Tuple[int, int, int]] = (255, 255, 255),
    quiet_zone: int = 4,
) -> AutoTuneResult:
    """Generate and automatically tune a logo-shaped QR code.

    In 'contrast' style (default):
    - All QR modules are retained.
    - Inside mask: full size dark modules.
    - Outside mask: smaller dots (bg_module_scale) or lighter tint.
    - Optimization order: first increases bg_module_scale (more robust), then raises QR version.
    - Enforces shape_visibility >= 0.60. Never degrades visibility below threshold without warning.

    In 'cutout' style:
    - Omission of data modules outside mask with shape_strength.
    - Enforces shape_visibility >= 0.60 floor.
    """
    # 1. Determine baseline version
    base_qr = generate_qr_matrix(content, version=version, error_level="H")
    base_version = base_qr.version

    # Version candidates: base, base + 2, base + 4 (up to 40)
    version_candidates = [base_version]
    for boost in range(2, max_version_boost + 1, 2):
        cand = base_version + boost
        if cand <= 40 and cand not in version_candidates:
            version_candidates.append(cand)

    cache_qr: Dict[int, QRMatrixInfo] = {base_version: base_qr}

    iteration = 0
    warning: Optional[str] = None

    if render_style == "contrast":
        # Candidate scales: from initial_bg_scale upwards to max_bg_scale
        scales: List[float] = []
        curr_s = initial_bg_scale
        while curr_s <= (max_bg_scale + 1e-5):
            scales.append(round(curr_s, 2))
            curr_s += scale_step

        winning_cand = None
        best_candidate = None

        # Search order: for each version, test increasing bg_module_scale
        for v in version_candidates:
            if v not in cache_qr:
                cache_qr[v] = generate_qr_matrix(content, version=v, error_level="H")
            qr_info = cache_qr[v]
            grid_mask = fit_mask_to_grid(mask, qr_info.size, coverage_threshold=coverage_threshold)

            for s in scales:
                iteration += 1
                preview = render_contrast_qr(
                    qr_info=qr_info,
                    grid_mask=grid_mask,
                    bg_style=bg_style,
                    bg_module_scale=s,
                    quiet_zone=quiet_zone,
                    min_resolution=600,
                    module_color=module_color,
                    background_color=background_color,
                )

                vis = calculate_shape_visibility(
                    preview, grid_mask, quiet_zone=quiet_zone, reserved_mask=qr_info.reserved_mask
                )

                # Check if visibility meets floor
                if vis < min_shape_visibility:
                    continue

                ver = verify_qr_image(preview, expected_text=content, test_robustness=False)

                cand_data = (v, s, qr_info, grid_mask, vis, ver)
                if best_candidate is None or (ver.scannable and not best_candidate[5].scannable):
                    best_candidate = cand_data

                if ver.scannable and ver.matches_expected:
                    winning_cand = cand_data
                    break

            if winning_cand is not None:
                break

        if winning_cand is not None:
            fin_v, fin_s, fin_qr, fin_mask, fin_vis, _ = winning_cand
        elif best_candidate is not None:
            fin_v, fin_s, fin_qr, fin_mask, fin_vis, _ = best_candidate
            warning = (
                f"Could not achieve both scannability and shape_visibility >= {min_shape_visibility:.2f}. "
                f"Returned best available candidate (visibility: {fin_vis:.2f})."
            )
        else:
            fin_v = base_version
            fin_s = initial_bg_scale
            fin_qr = cache_qr[base_version]
            fin_mask = fit_mask_to_grid(mask, fin_qr.size, coverage_threshold=coverage_threshold)
            fin_vis = 0.0
            warning = "Auto-tune failed to find valid contrast configuration."

        # Render final high-resolution deliverable
        final_img = render_contrast_qr(
            qr_info=fin_qr,
            grid_mask=fin_mask,
            bg_style=bg_style,
            bg_module_scale=fin_s,
            quiet_zone=quiet_zone,
            min_resolution=min_resolution,
            module_color=module_color,
            background_color=background_color,
        )

        fin_vis = calculate_shape_visibility(
            final_img, fin_mask, quiet_zone=quiet_zone, reserved_mask=fin_qr.reserved_mask
        )
        final_ver = verify_qr_image(final_img, expected_text=content, test_robustness=True)

        params_used = {
            "render_style": "contrast",
            "bg_style": bg_style,
            "bg_module_scale": fin_s,
            "version": fin_v,
            "shape_visibility": round(fin_vis, 3),
            "error_level": "H",
            "resolution": final_img.size,
            "iterations": iteration,
        }

        return AutoTuneResult(
            image=final_img,
            grid_mask=fin_mask,
            verification=final_ver,
            shape_visibility=fin_vis,
            params_used=params_used,
            warning=warning,
        )

    else:
        # Cutout style: omission of outside modules
        strengths = [round(st, 2) for st in np.arange(initial_shape_strength, 0.15, -0.1)]
        winning_cand = None
        best_candidate = None

        for v in version_candidates:
            if v not in cache_qr:
                cache_qr[v] = generate_qr_matrix(content, version=v, error_level="H")
            qr_info = cache_qr[v]

            for st in strengths:
                iteration += 1
                comp, grid_mask = compose_qr_grid(
                    qr_info=qr_info, mask=mask, shape_strength=st, coverage_threshold=coverage_threshold
                )
                preview = render_high_res_qr(
                    comp,
                    quiet_zone=quiet_zone,
                    min_resolution=600,
                    module_color=module_color,
                    background_color=background_color,
                )
                vis = calculate_shape_visibility(
                    preview, grid_mask, quiet_zone=quiet_zone, reserved_mask=qr_info.reserved_mask
                )

                if vis < min_shape_visibility:
                    continue

                ver = verify_qr_image(preview, expected_text=content, test_robustness=False)
                cand_data = (v, st, comp, grid_mask, vis, ver)
                if best_candidate is None:
                    best_candidate = cand_data

                if ver.scannable and ver.matches_expected:
                    winning_cand = cand_data
                    break

            if winning_cand is not None:
                break

        if winning_cand is not None:
            fin_v, fin_st, fin_comp, fin_mask, fin_vis, _ = winning_cand
        elif best_candidate is not None:
            fin_v, fin_st, fin_comp, fin_mask, fin_vis, _ = best_candidate
            warning = (
                f"Cutout style failed to decode at shape_visibility >= {min_shape_visibility:.2f}. "
                "Recommend using 'contrast' render_style instead."
            )
        else:
            fin_v = base_version
            fin_st = 0.0
            fin_comp, fin_mask = compose_qr_grid(cache_qr[base_version], mask, shape_strength=0.0)
            fin_vis = 0.0
            warning = "Cutout style failed; fell back to square QR."

        final_img = render_high_res_qr(
            fin_comp,
            quiet_zone=quiet_zone,
            min_resolution=min_resolution,
            module_color=module_color,
            background_color=background_color,
        )
        fin_vis = calculate_shape_visibility(
            final_img, fin_mask, quiet_zone=quiet_zone, reserved_mask=cache_qr[fin_v].reserved_mask
        )
        final_ver = verify_qr_image(final_img, expected_text=content, test_robustness=True)

        params_used = {
            "render_style": "cutout",
            "shape_strength": fin_st,
            "version": fin_v,
            "shape_visibility": round(fin_vis, 3),
            "error_level": "H",
            "resolution": final_img.size,
            "iterations": iteration,
        }

        return AutoTuneResult(
            image=final_img,
            grid_mask=fin_mask,
            verification=final_ver,
            shape_visibility=fin_vis,
            params_used=params_used,
            warning=warning,
        )
