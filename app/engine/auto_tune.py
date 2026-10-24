"""Module for automatically tuning QR code parameters to guarantee scannability
while strictly enforcing a minimum shape visibility floor (shape_visibility >= 0.60).
"""

from dataclasses import dataclass
from typing import Optional, Dict, Any, Union, Tuple, List
from time import monotonic
import numpy as np
from PIL import Image
from segno import consts

from app.engine.qr_matrix import (generate_qr_matrix, build_data_bitstream, build_steered_qr_matrix,
    build_steered_token_data_bitstream,
    steer_padding_to_mask, QRMatrixInfo, get_reserved_pattern_mask)
from app.engine.compose import (
    fit_mask_to_grid,
    compose_qr_grid,
    render_contrast_qr,
    render_high_res_qr,
    calculate_shape_visibility,
    calculate_squint_metrics,
)
from app.engine.verify import verify_qr_image, VerificationResult
from app.engine.art import (solve_art_matrix, outside_clean_check, outside_pixels_clean_check,
    _keep_functional, _corner_plates, texture_metrics, fixed_dark_module_masks,
    _fixed_dark_masks_for_data, _finder_pattern_mask, _format_version_info_masks)


def _payload_fits(content: str, version: int, error_level: str, payload_encoding: str = "auto",
                  token_mode: str = "fixed", token_length: int = 6) -> bool:
    try:
        if token_mode == "steered":
            build_steered_token_data_bitstream(content, token_length, version, error_level)
        else:
            build_data_bitstream(content, version, error_level, mode=payload_encoding)
        return True
    except Exception:
        return False


def _version_search_budget(version: int, remaining_seconds: float) -> float:
    """Give larger RS systems enough time to build and solve their influence rows.

    The former 0.12s-per-version allowance was shorter than measured v12 solves
    and guaranteed timeouts before candidate scoring. This remains bounded per
    version and by the caller's total search deadline.
    """
    return max(0.0, min(float(remaining_seconds), min(15.0, max(4.0, 0.35 * int(version)))))


def _art_squint_metrics(image, grid, qr, policy, source_mask, quiet_zone, coverage_threshold):
    if policy != "negative_space":
        return calculate_squint_metrics(image, grid, quiet_zone, qr.reserved_mask,
                                        exclude_reserved_from_iou=True)
    target_logo = fit_mask_to_grid(source_mask, qr.size, coverage_threshold=coverage_threshold)
    plate = np.zeros_like(target_logo, dtype=bool)
    plate[1:-1, 1:-1] = True
    return calculate_squint_metrics(image, target_logo, quiet_zone, qr.reserved_mask,
        exclude_reserved_from_iou=True, inverse_observed_for_iou=True, iou_valid_mask=plate)


def _place_logo_around_finders(mask: np.ndarray, n: int, coverage: float, version: int = 12,
                               return_rotation: bool = False, allow_rotation: bool = False,
                               deadline: Optional[float] = None, search_step: Optional[int] = None,
                               content: Optional[str] = None, error_level: str = "L",
                               payload_encoding: str = "auto", min_stem_width: int = 11,
                               token_mode: str = "fixed", token_length: int = 6):
    """Place a logo so three finder/separator/format zones fit, allowing any omitted corner."""
    import cv2
    from app.engine.compose import fit_mask_to_grid
    base = fit_mask_to_grid(mask, n, coverage_threshold=coverage)
    if not base.any():
        return None
    required = _finder_pattern_mask(n)
    if min_stem_width > 1:
        kernel_size = min(n if n % 2 else n - 1, int(min_stem_width))
        if kernel_size > 1:
            kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kernel_size, kernel_size))
            base = cv2.dilate(base.astype(np.uint8), kernel) > 0
    source_area = int(base.sum())
    best = None
    stride = search_step or max(1, n // 18)
    if content is not None and token_mode == "steered":
        base_data, _, free_count, free_positions, _ = build_steered_token_data_bitstream(
            content, token_length, version, error_level)
        fixed_masks = _fixed_dark_masks_for_data(base_data, version, error_level, free_positions)
        from app.engine.qr_matrix import build_steered_token_qr_matrix
        format_info, version_info, dark_module = _format_version_info_masks(version)
        format_mask = format_info | version_info | dark_module
        format_dark_masks = [
            build_steered_token_qr_matrix(content, token_length, version, error_level,
                mask_pattern, [0] * free_count, prefix_mode="alphanumeric")[0].matrix & format_mask
            for mask_pattern in range(8)
        ]
    elif content is not None:
        _, _, free_count = build_data_bitstream(content, version, error_level, mode=payload_encoding)
        fixed_masks = fixed_dark_module_masks(content, version, error_level, payload_encoding)
        from app.engine.qr_matrix import build_steered_qr_matrix
        format_info, version_info, dark_module = _format_version_info_masks(version)
        format_mask = format_info | version_info | dark_module
        format_dark_masks = [
            build_steered_qr_matrix(content, version, error_level, mask_pattern,
                                    [0] * free_count, mode=payload_encoding).matrix & format_mask
            for mask_pattern in range(8)
        ]
    else:
        fixed_masks = [np.zeros((n, n), dtype=bool) for _ in range(8)]
        format_mask = _format_version_info_masks(version)[0]
        format_dark_masks = [format_mask for _ in range(8)]
    br_alignment = np.zeros((n, n), dtype=bool)
    if version >= 2:
        br_center = consts.ALIGNMENT_POS[version - 2][-1]
        br_alignment[br_center - 2:br_center + 3, br_center - 2:br_center + 3] = True
    for scale_i in range(60, 141, 10):
        if deadline is not None and monotonic() >= deadline:
            break
        scale = scale_i / 100
        side = max(1, round(n * scale))
        resized = cv2.resize(base.astype(np.uint8), (side, side), interpolation=cv2.INTER_NEAREST) > 0
        for top in range(-side + 8, n - 7, stride):
            if deadline is not None and monotonic() >= deadline:
                break
            for left in range(-side + 8, n - 7, stride):
                candidate = np.zeros((n, n), dtype=bool)
                r0, c0 = max(0, top), max(0, left)
                r1, c1 = min(n, top + side), min(n, left + side)
                if r0 >= r1 or c0 >= c1:
                    continue
                candidate[r0:r1, c0:c1] = resized[r0 - top:r1 - top, c0 - left:c1 - left]
                retained = candidate.sum() / max(1, resized.sum())
                if retained < .85:
                    continue
                for rotation in range(4):
                    logical = np.rot90(candidate, rotation)
                    if np.all(logical[required]):
                        fixed_cost = min(
                            int(np.count_nonzero(fixed_mask & ~logical))
                            + int(np.count_nonzero(format_dark & ~logical))
                            for fixed_mask, format_dark in zip(fixed_masks, format_dark_masks)
                        )
                        format_outside = min(int(np.count_nonzero(format_dark & ~logical))
                                             for format_dark in format_dark_masks)
                        br_alignment_outside = int(np.count_nonzero(br_alignment & ~logical))
                        geometry = (abs(scale - 1.0)
                            + abs((top + side / 2) - n / 2) / n * .1
                            + abs((left + side / 2) - n / 2) / n * .1
                            + (1.0 - retained) * .2)
                        score = (fixed_cost, format_outside, br_alignment_outside, geometry)
                        if best is None or score < best[0]:
                            best = (score, candidate.copy(), rotation)
    if best is None:
        # Exhaustive stride-1 retry is useful for an offline placement query,
        # but would otherwise consume the entire bounded version solve budget.
        if stride > 1 and deadline is None:
            return _place_logo_around_finders(mask, n, coverage, version, return_rotation,
                allow_rotation, deadline=deadline, search_step=1, content=content,
                error_level=error_level, payload_encoding=payload_encoding,
                min_stem_width=min_stem_width, token_mode=token_mode,
                token_length=token_length)
        return None
    return (best[1], best[2]) if return_rotation else best[1]


def _negative_space_mask(mask: np.ndarray, n: int, coverage: float) -> np.ndarray:
    """Build a plate ring with a two-module dilated logo cutout."""
    from app.engine.compose import fit_mask_to_grid
    from PIL import ImageFilter
    logo = fit_mask_to_grid(mask, n, coverage_threshold=coverage)
    cutout = np.asarray(Image.fromarray(logo.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(5))) > 0
    plate = np.zeros((n, n), dtype=bool)
    plate[1:n - 1, 1:n - 1] = True
    return plate & ~cutout


def _rotate_steering_result(solved, rotation: int):
    if rotation % 4 == 0:
        return solved
    solved.qr.matrix = np.rot90(solved.qr.matrix, -rotation).copy()
    solved.qr.reserved_mask = np.rot90(solved.qr.reserved_mask, -rotation).copy()
    solved.allowed_mask = np.rot90(solved.allowed_mask, -rotation).copy()
    if solved.reserved_exceptions is not None:
        solved.reserved_exceptions = np.rot90(solved.reserved_exceptions, -rotation).copy()
    if solved.alignment_pattern_mask is not None:
        solved.alignment_pattern_mask = np.rot90(solved.alignment_pattern_mask, -rotation).copy()
    if solved.anchor_exemption_mask is not None:
        solved.anchor_exemption_mask = np.rot90(solved.anchor_exemption_mask, -rotation).copy()
    if solved.format_version_exemption_mask is not None:
        solved.format_version_exemption_mask = np.rot90(solved.format_version_exemption_mask, -rotation).copy()
    solved.texture_metrics = texture_metrics(solved.qr.matrix, solved.allowed_mask, solved.qr.reserved_mask)
    return solved


def _auto_tune_art(content, mask, *, version, target_module_count, error_level, payload_encoding,
                   token_mode, token_length,
                   finder_policy, anchor_policy,
                   coverage_threshold, min_resolution, module_color, background_color,
                   eye_style, eye_color, quiet_zone, auto_fallback, bg_style, initial_bg_scale, max_bg_scale,
                   scale_step, min_shape_visibility, allow_logo_rotation, pattern_accent_color,
                   search_budget_seconds):
    level = error_level.upper()
    if level not in ("L", "M"):
        raise ValueError("Art style supports error_level L or M")
    if finder_policy not in ("inside_logo", "corner_plates", "keep_outside", "minimal_eyes", "negative_space"):
        raise ValueError("Unknown art finder policy")
    if version is not None:
        start = int(version)
    elif target_module_count is not None:
        start = min(40, max(12, round((int(target_module_count) - 17) / 4)))
    else:
        start = 12
    versions = [start] if version is not None else list(range(start, 41))
    level_sweeps = [level] + (["M" if level == "L" else "L"] if version is None else [])
    attempt_rows: List[Dict[str, Any]] = []
    candidates = []
    from PIL import ImageFilter

    for sweep_level in level_sweeps:
        # Each EC pass has a hard wall-clock cap; M fallback still gets its own
        # bounded opportunity after an unsuccessful L sweep.
        search_deadline = monotonic() + max(.1, search_budget_seconds)
        for v in versions:
            if monotonic() >= search_deadline:
                break
            version_started = monotonic()
            version_deadline = version_started + _version_search_budget(v, search_deadline - version_started)
            if not _payload_fits(content, v, sweep_level, payload_encoding, token_mode, token_length):
                attempt_rows.append({"version": v, "error_level": sweep_level, "status": "payload_too_long"})
                continue
            n = 17 + 4 * v
            base = fit_mask_to_grid(mask, n, coverage_threshold=coverage_threshold)
            base_image = Image.fromarray(base.astype(np.uint8) * 255)
            masks = [base, np.asarray(base_image.filter(ImageFilter.MaxFilter(3))) > 0]
            mask_labels = ["original", "thicken mask"]
            policy_candidates = []
            if finder_policy == "inside_logo":
                placement_deadline = min(version_deadline, monotonic() + min(3.0, max(1.5, .04 * v)))
                for candidate_mask, label in zip(masks, mask_labels):
                    if monotonic() >= placement_deadline:
                        break
                    placement = _place_logo_around_finders(candidate_mask, n, coverage_threshold, v, True,
                        allow_rotation=True, deadline=placement_deadline, content=content,
                        error_level=sweep_level, payload_encoding=payload_encoding,
                        min_stem_width=11, token_mode=token_mode, token_length=token_length)
                    if placement is not None:
                        physical, rotation = placement
                        logical = np.rot90(physical, rotation).copy()
                        policy_candidates.append(("inside_logo", logical, physical, rotation, label))
                if not policy_candidates and v >= 28:
                    policy_candidates.append(("minimal_eyes", base, base, 0, "strategy A minimal_eyes"))
                    neg = _negative_space_mask(mask, n, coverage_threshold)
                    policy_candidates.append(("negative_space", neg, neg, 0, "strategy B negative_space"))
                if not policy_candidates:
                    if token_mode == "steered":
                        _, _, placement_free_bits, _, _ = build_steered_token_data_bitstream(
                            content, token_length, v, sweep_level)
                    else:
                        _, _, placement_free_bits = build_data_bitstream(content, v, sweep_level,
                                                                          mode=payload_encoding)
                    placement_constraints = int(np.count_nonzero(
                        ~get_reserved_pattern_mask(v) & ~base))
                    attempt_rows.append({"version": v, "error_level": sweep_level,
                        "finder_policy": finder_policy, "free_bits": placement_free_bits,
                        "outside_constraints": placement_constraints, "status": "finder_placement_not_found",
                        "solve_seconds": round(monotonic() - version_started, 3)})
                    continue
            elif finder_policy == "negative_space":
                neg = _negative_space_mask(mask, n, coverage_threshold)
                policy_candidates.append(("negative_space", neg, neg, 0, "strategy B negative_space"))
            elif finder_policy == "minimal_eyes":
                if v < 28:
                    attempt_rows.append({"version": v, "error_level": sweep_level, "finder_policy": finder_policy,
                                         "status": "requires_version_28"})
                    continue
                policy_candidates.append(("minimal_eyes", base, base, 0, "strategy A minimal_eyes"))
            else:
                policy_candidates.append((finder_policy, base, base, 0, "original"))

            for selected_policy, logical_grid, physical_grid, rotation, mitigation in policy_candidates:
                candidate_level = sweep_level
                policy_levels = [candidate_level]
                if selected_policy == "negative_space":
                    policy_levels = ["M", "L"] if candidate_level == "L" else ["M", "L"]
                for try_level in dict.fromkeys(policy_levels):
                    began = monotonic()
                    free_bits = None
                    outside_constraints = int(np.count_nonzero(~get_reserved_pattern_mask(v) & ~logical_grid))
                    if selected_policy == "corner_plates":
                        outside_constraints = int(np.count_nonzero(~get_reserved_pattern_mask(v) &
                            ~_corner_plates(logical_grid, v)))
                    try:
                        if token_mode == "steered":
                            _, fixed_bits, free_bits, _, _ = build_steered_token_data_bitstream(
                                content, token_length, v, try_level)
                        else:
                            _, fixed_bits, free_bits = build_data_bitstream(content, v, try_level,
                                                                             mode=payload_encoding)
                        per_version_budget = min(version_deadline - monotonic(), search_deadline - monotonic())
                        if per_version_budget <= .05:
                            attempt_rows.append({"version": v, "error_level": try_level,
                                "finder_policy": selected_policy, "free_bits": free_bits,
                                "outside_constraints": outside_constraints, "status": "per_version_timeout",
                                "solve_seconds": round(monotonic() - began, 3)})
                            break
                        solved = solve_art_matrix(content, logical_grid, v, try_level, selected_policy,
                            time_budget_seconds=per_version_budget,
                            anchor_policy=anchor_policy, payload_encoding=payload_encoding,
                            token_mode=token_mode, token_length=token_length,
                            require_all_decoders=True)
                    except TimeoutError:
                        attempt_rows.append({"version": v, "error_level": try_level, "finder_policy": selected_policy,
                                             "free_bits": free_bits, "status": "timeout",
                                             "outside_constraints": outside_constraints,
                                             "solve_seconds": round(monotonic() - began, 3)})
                        continue
                    except (ValueError, RuntimeError) as exc:
                        attempt_rows.append({"version": v, "error_level": try_level, "finder_policy": selected_policy,
                                             "free_bits": free_bits, "status": "error", "reason": str(exc),
                                             "solve_seconds": round(monotonic() - began, 3)})
                        continue
                    solved = _rotate_steering_result(solved, rotation)
                    grid = physical_grid
                    qr = solved.qr
                    image = render_high_res_qr(qr.matrix, quiet_zone=quiet_zone,
                        min_resolution=max(2000, min_resolution), module_color=module_color,
                        background_color=(255, 255, 255),
                        alignment_pattern_mask=solved.alignment_pattern_mask,
                        pattern_accent_color=pattern_accent_color)
                    image = _style_finder_eyes(image, qr.matrix, quiet_zone, eye_style, eye_color)
                    exceptions = solved.reserved_exceptions if solved.reserved_exceptions is not None else np.zeros_like(grid)
                    clean, dark_outside = outside_clean_check(qr.matrix, grid, exceptions)
                    pixels_clean, dark_outside_pixels = outside_pixels_clean_check(image, grid, quiet_zone, exceptions)
                    texture = texture_metrics(qr.matrix, grid, qr.reserved_mask)
                    record = {"version": v, "error_level": try_level, "finder_policy": selected_policy,
                        "payload_fixed_bits": fixed_bits, "free_bits": free_bits,
                        "fixed_modules_outside": solved.fixed_modules_outside,
                        "format_version_outside_dark_modules": solved.format_version_outside_dark_modules,
                        "anchor_policy": solved.anchor_policy,
                        "anchor_exemption_modules": int(np.count_nonzero(solved.anchor_exemption_mask))
                            if solved.anchor_exemption_mask is not None else 0,
                        "anchor_exemption_dark_modules": int(np.count_nonzero(qr.matrix & solved.anchor_exemption_mask))
                            if solved.anchor_exemption_mask is not None else 0,
                        "finder_placement_rotation": rotation * 90,
                        "constraints_satisfied": solved.constraints_satisfied,
                        "constraints_total": solved.constraints_total, "outside_constraints": solved.constraints_total,
                        "violations": solved.erased_modules,
                        "erased_modules": solved.erased_modules, "white_area_percent": round(solved.white_area_percent, 2),
                        "inside_target_satisfied": solved.target_satisfied,
                        "inside_target_total": solved.target_total,
                        "minimum_white_area_percent": round(solved.minimum_white_area_percent, 2),
                        "errors_by_block": solved.errors_by_block, "budget_by_block": solved.budget_by_block,
                        "solve_seconds": round(monotonic() - began, 3),
                        "texture": texture, "mask_pattern": solved.mask_pattern,
                        "status": "FAILED" if not solved.feasible else "candidate_pending_validation"}
                    attempt_rows.append(record)
                    candidate = {"solved": solved, "grid": grid, "policy": selected_policy,
                                 "mitigation": mitigation, "level": try_level, "image": image,
                                 "rotation": rotation, "payload_fixed_bits": fixed_bits,
                                 "expected_payload": solved.payload_text or content,
                                 "pattern_accent_color": pattern_accent_color,
                                 "clean": clean, "pixels_clean": pixels_clean, "dark_outside": dark_outside,
                                 "dark_outside_pixels": dark_outside_pixels, "record": record}
                    score = (solved.erased_modules, not solved.feasible,
                             -(solved.constraints_satisfied / max(1, solved.constraints_total)),
                             texture.get("left_right_diff_pp", 100), texture.get("tile_dark_density_std_pp", 100))
                    candidates.append((score, candidate))
                    if solved.feasible:
                        expected_payload = solved.payload_text or content
                        verification = verify_qr_image(image, expected_text=expected_payload,
                                                       test_robustness=False)
                        metrics = _art_squint_metrics(image, grid, qr, selected_policy, mask,
                                                      quiet_zone, coverage_threshold)
                        decoder_count = sum((verification.pyzbar_success, verification.opencv_success,
                                             verification.zxing_success))
                        robustness_tested = decoder_count == 3 and verification.matches_expected
                        if robustness_tested:
                            verification = verify_qr_image(image, expected_text=expected_payload,
                                                           test_robustness=True)
                        robustness = verification.robustness
                        robustness_pass = all((robustness.scale_600px, robustness.scale_300px,
                            robustness.slight_blur, robustness.slight_rotation, robustness.phone_camera))
                        decoder_count = sum((verification.pyzbar_success, verification.opencv_success,
                                             verification.zxing_success))
                        texture_pass = (texture["left_right_diff_pp"] < 8 and
                            texture["tile_dark_density_std_pp"] <= 8 and texture["longest_run"] <= 8 and
                            texture["max_autocorrelation"] <= .15)
                        full_pass = (solved.feasible and verification.scannable and verification.matches_expected
                            and clean and pixels_clean
                            and metrics["iou"] >= .75 and decoder_count == 3 and robustness_pass and texture_pass)
                        record.update({"decoder_results": {"pyzbar": verification.pyzbar_success,
                            "opencv": verification.opencv_success, "zxing_cpp": verification.zxing_success},
                            "robustness": robustness.to_dict() if robustness_tested else {
                                "status": "not_run_decoder_gate_failed"}, "iou": round(metrics["iou"], 4),
                            "texture_pass": texture_pass, "status": "PASS" if full_pass else "FAILED"})
                        candidate.update({"verification": verification, "metrics": metrics,
                                          "robustness_pass": robustness_pass, "decoder_count": decoder_count,
                                          "robustness_tested": robustness_tested, "full_pass": full_pass})
                        if full_pass:
                            return _art_result(candidate, attempt_rows, finder_policy, eye_style, eye_color,
                                               quiet_zone, "PASS", None)
            # The first version with a full pass is necessarily the smallest in this EC sweep.
    # Report every version considered by the requested sweep, including versions
    # not started after the global safety deadline.
    for sweep_level in level_sweeps:
        recorded = {row.get("version") for row in attempt_rows if row.get("error_level") == sweep_level}
        for skipped_version in versions:
            if skipped_version not in recorded:
                attempt_rows.append({"version": skipped_version, "error_level": sweep_level,
                                     "status": "not_attempted_total_deadline"})

    if not candidates:
        chosen_version = start
        warning = f"Art steering could not finish a bounded version sweep from v{start}; attempts timed out or the payload did not fit."
        fallback_payload = content + ("@" * token_length if token_mode == "steered" else "")
        result = _art_failure_fallback(fallback_payload, mask, warning, chosen_version, min_resolution, quiet_zone,
                                     module_color, background_color, bg_style, initial_bg_scale, max_bg_scale,
                                     scale_step, min_shape_visibility, coverage_threshold, auto_fallback,
                                     attempt_rows, finder_policy)
        if token_mode == "steered":
            result.params_used.update({"token_mode": "steered", "token": "@" * token_length,
                                       "payload": fallback_payload})
        return result

    _, best = min(candidates, key=lambda item: item[0])
    solved, image, grid, qr = best["solved"], best["image"], best["grid"], best["solved"].qr
    verification = best.get("verification")
    if verification is None or not best.get("robustness_tested", False):
        verification = verify_qr_image(image, expected_text=solved.payload_text or content,
                                       test_robustness=True)
        metrics = _art_squint_metrics(image, grid, qr, best["policy"], mask,
                                      quiet_zone, coverage_threshold)
        best["verification"], best["metrics"] = verification, metrics
        best["robustness_pass"] = all((verification.robustness.scale_600px, verification.robustness.scale_300px,
            verification.robustness.slight_blur, verification.robustness.slight_rotation, verification.robustness.phone_camera))
        best["decoder_count"] = sum((verification.pyzbar_success, verification.opencv_success, verification.zxing_success))
        best["robustness_tested"] = True
    metrics = best["metrics"]
    warnings = []
    if solved.erased_modules or not solved.feasible:
        warnings.append(f"Outside constraints {solved.constraints_satisfied}/{solved.constraints_total}; erased {solved.erased_modules}. "
            f"RS errors by block {solved.errors_by_block}, budgets {solved.budget_by_block}. "
            f"Actual white area {solved.white_area_percent:.1f}%; estimated minimum {solved.minimum_white_area_percent:.1f}%.")
    if not best["clean"] or not best["pixels_clean"]:
        warnings.append(f"Outside cleanliness failed: {best['dark_outside']} dark modules and {best['dark_outside_pixels']} dark pixels outside the allowed region.")
    if not verification.matches_expected:
        warnings.append("The image did not decode to the exact requested payload.")
    if metrics["iou"] < .75:
        warnings.append(f"Squint IoU {metrics['iou']:.3f} is below the required 0.75.")
    if best.get("decoder_count", 0) < 3:
        warnings.append(f"Exact decoder count is {best.get('decoder_count', 0)}/3; zxing-cpp must be installed and all decoders must pass.")
    if not best.get("robustness_pass", False):
        warnings.append("At least one 600/300 px, blur, 3.5 degree rotation, or perspective/noise/JPEG robustness check failed.")
    texture = solved.texture_metrics or texture_metrics(qr.matrix, grid, qr.reserved_mask)
    if not (texture["left_right_diff_pp"] < 8 and texture["tile_dark_density_std_pp"] <= 8 and
            texture["longest_run"] <= 8 and texture["max_autocorrelation"] <= .15):
        warnings.append("The inside texture failed one or more balance, run-length, or periodic-stripe limits.")
    warning = " ".join(warnings) or "No complete art candidate met all requested checks."
    if best.get("full_pass"):
        warning = None
    elif auto_fallback:
        fallback = auto_tune_qr(solved.payload_text or content, mask, render_style="contrast", bg_style=bg_style,
            initial_bg_scale=initial_bg_scale, max_bg_scale=max_bg_scale, scale_step=scale_step,
            version=qr.version, min_shape_visibility=min_shape_visibility, coverage_threshold=coverage_threshold,
            min_resolution=min_resolution, module_color=module_color, background_color=background_color,
            quiet_zone=quiet_zone)
        fallback.warning = f"Art criteria FAILED: {warning} Returned contrast style as the explicit fallback."
        fallback.params_used.update({"requested_style": "art", "status": "FAILED",
            "requested_finder_policy": finder_policy, "art_version": qr.version,
            "token_mode": "steered" if solved.token is not None else "fixed",
            "token": solved.token, "payload": solved.payload_text or content,
            "art_error_level": best["level"], "art_white_area_percent": round(solved.white_area_percent, 2),
            "art_minimum_white_area_percent": round(solved.minimum_white_area_percent, 2),
            "art_constraints_satisfied": solved.constraints_satisfied,
            "art_constraints_total": solved.constraints_total, "art_erased_modules": solved.erased_modules,
            "art_version_attempts": attempt_rows, "art_failure": warning,
            "art_squint_iou": round(metrics["iou"], 4), "art_texture_metrics": texture})
        return fallback
    return _art_result(best, attempt_rows, finder_policy, eye_style, eye_color, quiet_zone,
                       "PASS" if best.get("full_pass") else "FAILED", warning)


def _art_result(candidate, attempts, requested_policy, eye_style, eye_color, quiet_zone, status, warning):
    solved = candidate["solved"]
    qr = solved.qr
    image = candidate["image"]
    verification = candidate.get("verification") or verify_qr_image(
        image, expected_text=solved.payload_text or candidate.get("expected_payload"), test_robustness=False)
    metrics = candidate.get("metrics") or calculate_squint_metrics(image, candidate["grid"], quiet_zone,
        qr.reserved_mask, exclude_reserved_from_iou=True)
    format_mask, version_mask, _ = _format_version_info_masks(qr.version)
    format_coordinates = [
        [int(row), int(col)] for row, col in zip(*np.where(
            (format_mask | version_mask) & ~solved.allowed_mask))
    ]
    params = {"render_style": "art", "status": status, "version": qr.version,
        "error_level": candidate["level"], "finder_policy": candidate["policy"],
        "requested_finder_policy": requested_policy, "mask_pattern": solved.mask_pattern,
        "eye_style": eye_style, "eye_color": eye_color,
        "pattern_accent_color": candidate.get("pattern_accent_color"),
        "white_area_percent": round(solved.white_area_percent, 2),
        "minimum_white_area_percent": round(solved.minimum_white_area_percent, 2),
        "constraints_satisfied": solved.constraints_satisfied, "constraints_total": solved.constraints_total,
        "inside_target_satisfied": solved.target_satisfied, "inside_target_total": solved.target_total,
        "erased_modules": solved.erased_modules, "errors_by_block": solved.errors_by_block,
        "budget_by_block": solved.budget_by_block, "dropped_patterns": solved.dropped_patterns,
        "payload_fixed_bits": candidate.get("payload_fixed_bits"),
        "payload_free_bits": (4 * len(solved.token) if solved.token is not None else len(solved.free_bits)),
        "padding_free_bits": (len(solved.free_bits) - 4 * len(solved.token)
                              if solved.token is not None else 0),
        "solver_free_variables": len(solved.free_bits),
        "fixed_modules_outside": solved.fixed_modules_outside,
        "format_version_outside_dark_modules": solved.format_version_outside_dark_modules,
        "format_info_outside_coordinates": format_coordinates,
        "anchor_policy": solved.anchor_policy,
        "anchor_exemption_modules": int(np.count_nonzero(solved.anchor_exemption_mask))
            if solved.anchor_exemption_mask is not None else 0,
        "anchor_exemption_dark_modules": int(np.count_nonzero(qr.matrix & solved.anchor_exemption_mask))
            if solved.anchor_exemption_mask is not None else 0,
        "finder_placement_rotation": candidate.get("rotation", 0) * 90,
        "payload": solved.payload_text or candidate.get("expected_payload"),
        "token_mode": "steered" if solved.token is not None else "fixed",
        "token": solved.token,
        "finder_placement": {"orientation_degrees": candidate.get("rotation", 0) * 90,
                             "strategy": candidate.get("mitigation")},
        "outside_dark_modules": candidate["dark_outside"],
        "outside_dark_pixels": candidate["dark_outside_pixels"],
        "squint_iou": round(metrics["iou"], 4), "texture_metrics": solved.texture_metrics,
        "robustness_results": verification.robustness.to_dict(),
        "version_attempts": attempts, "mitigation": candidate["mitigation"],
        "resolution": image.size, "decoder_results": {
            "pyzbar": verification.pyzbar_success, "opencv": verification.opencv_success,
            "zxing_cpp": verification.zxing_success}}
    return AutoTuneResult(image, candidate["grid"], verification, metrics["iou"], params, warning, qr.matrix)


def _art_failure_fallback(content, mask, warning, version, min_resolution, quiet_zone,
                          module_color, background_color, bg_style, initial_bg_scale, max_bg_scale,
                          scale_step, min_shape_visibility, coverage_threshold, auto_fallback,
                          attempts, requested_policy):
    if not auto_fallback:
        raise ValueError(warning)
    fallback = auto_tune_qr(content, mask, render_style="contrast", bg_style=bg_style,
        initial_bg_scale=initial_bg_scale, max_bg_scale=max_bg_scale, scale_step=scale_step,
        version=version, min_shape_visibility=min_shape_visibility, coverage_threshold=coverage_threshold,
        min_resolution=min_resolution, module_color=module_color, background_color=background_color,
        quiet_zone=quiet_zone)
    fallback.warning = warning + " Art was not produced; returned contrast style as a labeled fallback."
    fallback.params_used.update({"requested_style": "art", "status": "FAILED",
        "requested_finder_policy": requested_policy, "version_attempts": attempts})
    return fallback


def _style_finder_eyes(image, matrix, quiet_zone, eye_style, eye_color):
    if eye_style not in ("square", "rounded", "circle"):
        raise ValueError("eye_style must be 'square', 'rounded', or 'circle'")
    if eye_color is None:
        return image
    from PIL import ImageColor, ImageDraw
    color = ImageColor.getrgb(eye_color)
    n = matrix.shape[0]
    module_px = image.width // (n + 2 * quiet_zone)
    draw = ImageDraw.Draw(image)
    expected = np.zeros((7, 7), dtype=bool)
    expected[0, :] = expected[6, :] = True
    expected[:, 0] = expected[:, 6] = True
    expected[2:5, 2:5] = True
    for r0, c0 in ((0, 0), (0, n - 7), (n - 7, 0), (n - 7, n - 7)):
        if not np.array_equal(np.asarray(matrix[r0:r0 + 7, c0:c0 + 7], dtype=bool), expected):
            continue
        for r in range(r0, r0 + 7):
            for c in range(c0, c0 + 7):
                if not matrix[r, c]:
                    continue
                x0 = (c + quiet_zone) * module_px
                y0 = (r + quiet_zone) * module_px
                box = (x0, y0, x0 + module_px - 1, y0 + module_px - 1)
                if eye_style == "rounded":
                    draw.rounded_rectangle(box, radius=max(1, module_px // 6), fill=color)
                elif eye_style == "circle":
                    draw.ellipse(box, fill=color)
                else:
                    draw.rectangle(box, fill=color)
    return image


@dataclass
class AutoTuneResult:
    image: Image.Image
    grid_mask: np.ndarray
    verification: VerificationResult
    shape_visibility: float
    params_used: Dict[str, Any]
    warning: Optional[str] = None
    matrix: Optional[np.ndarray] = None


def auto_tune_qr(
    content: str,
    mask: np.ndarray,
    render_style: str = "art",
    bg_style: str = "dots",
    initial_bg_scale: float = 0.45,
    max_bg_scale: float = 0.80,
    scale_step: float = 0.05,
    initial_shape_strength: float = 1.0,
    version: Optional[int] = None,
    max_version_boost: int = 4,
    min_shape_visibility: float = 0.75,
    coverage_threshold: float = 0.50,
    min_resolution: int = 1500,
    module_color: Union[str, Tuple[int, int, int]] = (0, 0, 0),
    background_color: Union[str, Tuple[int, int, int]] = (255, 255, 255),
    quiet_zone: int = 4,
    target_module_count: Optional[int] = None,
    error_level: str = "L",
    payload_encoding: str = "auto",
    token_mode: str = "fixed",
    token_length: int = 6,
    finder_policy: str = "inside_logo",
    anchor_policy: str = "none",
    eye_style: str = "rounded",
    eye_color: Optional[str] = None,
    allow_logo_rotation: bool = False,
    pattern_accent_color: Optional[str] = None,
    auto_fallback: bool = True,
    search_budget_seconds: float = 12.0,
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
    if render_style == "art":
        if token_mode not in ("fixed", "steered"):
            raise ValueError("token_mode must be 'fixed' or 'steered'")
        return _auto_tune_art(content, mask, version=version, target_module_count=target_module_count,
            error_level=error_level, payload_encoding=payload_encoding,
            token_mode=token_mode, token_length=token_length,
            finder_policy=finder_policy, anchor_policy=anchor_policy,
            coverage_threshold=coverage_threshold,
            min_resolution=min_resolution, module_color=module_color, background_color=background_color,
            eye_style=eye_style, eye_color=eye_color,
            quiet_zone=quiet_zone, auto_fallback=auto_fallback, bg_style=bg_style,
            initial_bg_scale=initial_bg_scale, max_bg_scale=max_bg_scale, scale_step=scale_step,
            min_shape_visibility=min_shape_visibility, allow_logo_rotation=allow_logo_rotation,
            pattern_accent_color=pattern_accent_color,
            search_budget_seconds=search_budget_seconds)
    # Art mode uses QR padding codewords as steering variables while preserving
    # the exact payload and selected encoding mode.
    if render_style == "art_legacy":
        complexity = float(np.mean(np.abs(np.diff(mask.astype(np.int8), axis=0)))) + float(np.mean(np.abs(np.diff(mask.astype(np.int8), axis=1))))
        if version is not None:
            chosen_version = int(version)
        elif target_module_count is not None:
            chosen_version = round((int(target_module_count) - 17) / 4)
        else:
            chosen_version = min(25, max(12, 12 + round(complexity * 100))) if complexity >= 0.015 else 12
        chosen_version = max(1, min(40, int(chosen_version)))
        try:
            _, fixed_bits, free_bits = build_data_bitstream(content, chosen_version, error_level,
                                                              mode=payload_encoding)
        except Exception:
            # The selected detail may not fit a long payload; select the first
            # version that can fit it while retaining the requested error level.
            chosen_version = next(v for v in range(chosen_version, 41) if _payload_fits(content, v, error_level))
            _, fixed_bits, free_bits = build_data_bitstream(content, chosen_version, error_level,
                                                              mode=payload_encoding)
        grid_mask = fit_mask_to_grid(mask, 17 + 4 * chosen_version, coverage_threshold=coverage_threshold)
        # Candidate padding streams vary only the ignored post-terminator bits.
        # Mask selection is explicit so all eight ISO mask patterns are scored.
        rng = np.random.default_rng(20261023)
        best = None
        for mask_pattern in range(8):
            aimed = np.asarray(steer_padding_to_mask(grid_mask, chosen_version, error_level, mask_pattern, fixed_bits), dtype=np.uint8)
            candidates = [aimed, np.zeros(free_bits, dtype=np.uint8), np.ones(free_bits, dtype=np.uint8)]
            candidates.extend(rng.integers(0, 2, free_bits, dtype=np.uint8) for _ in range(2))
            for candidate_bits in candidates:
                qr = build_steered_qr_matrix(content, chosen_version, error_level, mask_pattern,
                                              candidate_bits.tolist(), mode=payload_encoding)
                preview = render_contrast_qr(qr, grid_mask, bg_style="dots", bg_module_scale=0.35, quiet_zone=quiet_zone, min_resolution=600, module_color=module_color, background_color=background_color)
                metrics = calculate_squint_metrics(preview, grid_mask, quiet_zone, qr.reserved_mask)
                score = metrics["iou"] + max(0.0, metrics["inside_dark_fraction"] - .60) * .1 - max(0.0, metrics["outside_dark_fraction"] - .20) * .1
                if best is None or score > best[0]:
                    best = (score, qr, metrics)
        selected_error_level = error_level.upper()
        _, art_qr, metrics = best
        if metrics["iou"] < .75 and selected_error_level == "M":
            # Lower ECC leaves more padding bits available to express the logo.
            # Adopt it only when it improves the shape candidate; scanning is
            # still checked against the exact payload below.
            _, fixed_l, free_l = build_data_bitstream(content, chosen_version, "L", mode=payload_encoding)
            for mask_pattern in range(8):
                pad_l = steer_padding_to_mask(grid_mask, chosen_version, "L", mask_pattern, fixed_l)
                qr_l = build_steered_qr_matrix(content, chosen_version, "L", mask_pattern, pad_l,
                                               mode=payload_encoding)
                preview_l = render_contrast_qr(qr_l, grid_mask, bg_style="dots", bg_module_scale=0.35, quiet_zone=quiet_zone, min_resolution=600, module_color=module_color, background_color=background_color)
                metrics_l = calculate_squint_metrics(preview_l, grid_mask, quiet_zone, qr_l.reserved_mask)
                if metrics_l["iou"] > metrics["iou"]:
                    _, art_qr, metrics = (metrics_l["iou"], qr_l, metrics_l)
                    fixed_bits, free_bits = fixed_l, free_l
                    selected_error_level = "L"
        art_img = render_contrast_qr(art_qr, grid_mask, bg_style="dots", bg_module_scale=0.35, quiet_zone=quiet_zone, min_resolution=max(2000, min_resolution), module_color=module_color, background_color=background_color)
        art_ver = verify_qr_image(art_img, expected_text=content, test_robustness=True)
        warning = None
        decoder_count = sum((art_ver.pyzbar_success, art_ver.opencv_success, art_ver.zxing_success))
        robustness_pass = all((art_ver.robustness.scale_600px, art_ver.robustness.scale_300px, art_ver.robustness.slight_blur, art_ver.robustness.slight_rotation, art_ver.robustness.phone_camera))
        quality_pass = metrics["iou"] >= .75 and metrics["inside_dark_fraction"] > .60 and metrics["outside_dark_fraction"] < .20
        if not (art_ver.scannable and art_ver.matches_expected and quality_pass and decoder_count >= 2 and robustness_pass):
            warning = (f"Logo not suitable, try a thicker/simpler logo. Art result: squint IoU {metrics['iou']:.3f} "
                       f"(required 0.75), inside/outside dark {metrics['inside_dark_fraction']:.2f}/{metrics['outside_dark_fraction']:.2f}, "
                       f"exact decoders {decoder_count}/2, robustness {'passed' if robustness_pass else 'failed'}. ")
            # Contrast is the automatic safe fallback, but never conceal the art failure.
            if auto_fallback:
                fallback = auto_tune_qr(content, mask, render_style="contrast", bg_style=bg_style, initial_bg_scale=initial_bg_scale, max_bg_scale=max_bg_scale, scale_step=scale_step, version=chosen_version, min_shape_visibility=min_shape_visibility, coverage_threshold=coverage_threshold, min_resolution=min_resolution, module_color=module_color, background_color=background_color, quiet_zone=quiet_zone)
                fallback.warning = warning + " Returned the best scanning contrast result."
                fallback.params_used["requested_style"] = "art"
                fallback.params_used["art_squint_iou"] = round(metrics["iou"], 4)
                fallback.params_used["art_controlled_module_fraction"] = round(free_bits / max(1, (17 + 4 * chosen_version) ** 2 - int(art_qr.reserved_mask.sum())), 4)
                return fallback
        return AutoTuneResult(art_img, grid_mask, art_ver, metrics["iou"], {
            "render_style": "art", "version": chosen_version, "error_level": selected_error_level,
            "controlled_module_fraction": round(free_bits / max(1, (17 + 4 * chosen_version) ** 2 - int(art_qr.reserved_mask.sum())), 4),
            "fixed_data_bits": fixed_bits, "free_data_bits": free_bits,
            "squint_iou": round(metrics["iou"], 4), "inside_dark_fraction": round(metrics["inside_dark_fraction"], 4),
            "outside_dark_fraction": round(metrics["outside_dark_fraction"], 4), "resolution": art_img.size,
        }, warning=warning, matrix=art_qr.matrix)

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

                ver = verify_qr_image(preview, expected_text=content, test_robustness=False)

                cand_data = (v, s, qr_info, grid_mask, vis, ver)
                if best_candidate is None or (ver.scannable, vis) > (best_candidate[5].scannable, best_candidate[4]):
                    best_candidate = cand_data

                if ver.scannable and ver.matches_expected and vis >= min_shape_visibility:
                    winning_cand = cand_data
                    break

            if winning_cand is not None:
                break

        if winning_cand is not None:
            fin_v, fin_s, fin_qr, fin_mask, fin_vis, _ = winning_cand
        elif best_candidate is not None:
            fin_v, fin_s, fin_qr, fin_mask, fin_vis, _ = best_candidate
            warning = (
                f"Could not achieve both exact-payload scanning and squint IoU >= {min_shape_visibility:.2f}. "
                f"Returned best available candidate (IoU: {fin_vis:.2f})."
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
            matrix=fin_qr.matrix,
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

                ver = verify_qr_image(preview, expected_text=content, test_robustness=False)
                cand_data = (v, st, comp, grid_mask, vis, ver)
                if best_candidate is None or (ver.scannable, vis) > (best_candidate[5].scannable, best_candidate[4]):
                    best_candidate = cand_data

                if ver.scannable and ver.matches_expected and vis >= min_shape_visibility:
                    winning_cand = cand_data
                    break

            if winning_cand is not None:
                break

        if winning_cand is not None:
            fin_v, fin_st, fin_comp, fin_mask, fin_vis, _ = winning_cand
        elif best_candidate is not None:
            fin_v, fin_st, fin_comp, fin_mask, fin_vis, _ = best_candidate
            warning = (
                f"Cutout style failed to decode at squint IoU >= {min_shape_visibility:.2f}. "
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
            matrix=fin_comp,
        )
