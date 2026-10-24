"""Run the requested v6 logo set and write its render table and comparison board."""
from __future__ import annotations

import csv
import json
import sys
from pathlib import Path
from time import monotonic

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "samples"
DOCS = ROOT / "docs"
sys.path.insert(0, str(ROOT))

from app.engine.art import (  # noqa: E402
    _alignment_pattern_template,
    _format_version_info_masks,
    _finder_pattern_mask,
    outside_clean_check,
    outside_pixels_clean_check,
    solve_art_matrix,
    texture_metrics,
)
from app.engine.auto_tune import (  # noqa: E402
    _negative_space_mask,
    _place_logo_around_finders,
    _rotate_steering_result,
    _style_finder_eyes,
)
from app.engine.compose import calculate_squint_metrics, fit_mask_to_grid, render_high_res_qr  # noqa: E402
from app.engine.mask import process_logo_mask  # noqa: E402
from app.engine.qr_matrix import build_data_bitstream  # noqa: E402
from app.engine.verify import verify_qr_image, ZXING_AVAILABLE  # noqa: E402


PAYLOAD = "HTTPS://EXAMPLE.COM/C/ABC123"
QUIET = 4
CELL = 270
CASES = (
    ("letter_z", "Z", "inside_logo", 12, "L"),
    ("letter_n", "N", "inside_logo", 12, "L"),
    ("letter_h", "H", "inside_logo", 12, "L"),
    ("lotus", "Lotus", "Strategy A: minimal_eyes", 28, "L"),
    ("lotus", "Lotus", "Strategy B: negative_space", 12, "L"),
    ("leaf", "Leaf", "Strategy A: minimal_eyes", 28, "L"),
    ("leaf", "Leaf", "Strategy B: negative_space", 12, "L"),
)


def _font(size: int):
    candidate = Path("C:/Windows/Fonts/arial.ttf")
    return ImageFont.truetype(str(candidate), size) if candidate.exists() else ImageFont.load_default()


def _br_alignment_mask(version: int) -> np.ndarray:
    size = 17 + 4 * version
    mask = np.zeros((size, size), dtype=bool)
    from segno import consts
    center = consts.ALIGNMENT_POS[version - 2][-1]
    mask[center - 2:center + 3, center - 2:center + 3] = True
    return mask


def _robustness_text(robustness) -> str:
    return "/".join("Y" if value else "N" for value in (
        robustness.scale_600px, robustness.scale_300px, robustness.slight_blur,
        robustness.slight_rotation, robustness.phone_camera))


def run_case(name: str, display_name: str, policy: str, version: int, level: str):
    original = Image.open(OUT / f"{name}.png").convert("RGBA")
    n = 17 + 4 * version
    crop_margin = 0 if policy == "inside_logo" else .08
    source = process_logo_mask(original, crop_margin=crop_margin, thicken_pixels=1)
    base = fit_mask_to_grid(source, n, coverage_threshold=.42)
    rotation = 0
    grid = base
    selected_policy = policy
    if policy == "inside_logo":
        placement = _place_logo_around_finders(
            base, n, .42, version, return_rotation=True, allow_rotation=True,
            content=PAYLOAD, error_level=level, payload_encoding="auto", min_stem_width=11,
        )
        if placement is not None:
            grid, rotation = placement
        logical = np.rot90(grid, rotation).copy()
    elif policy == "Strategy B: negative_space":
        grid = _negative_space_mask(source, n, .42)
        logical = grid
        selected_policy = "negative_space"
    elif policy.startswith("Strategy A"):
        logical = grid
        selected_policy = "minimal_eyes"
    else:
        logical = grid

    started = monotonic()
    solved = solve_art_matrix(
        PAYLOAD, logical, version, level, selected_policy,
        time_budget_seconds=20.0 if version >= 28 else 12.0,
        seed=20261023, anchor_policy="none", payload_encoding="auto",
        require_all_decoders=True, preserve_free_variables=4096,
    )
    solve_seconds = monotonic() - started
    solved = _rotate_steering_result(solved, rotation)
    exceptions = solved.reserved_exceptions
    image = render_high_res_qr(
        solved.qr.matrix, quiet_zone=QUIET, min_resolution=2000,
        alignment_pattern_mask=solved.alignment_pattern_mask,
    )
    image = _style_finder_eyes(image, solved.qr.matrix, QUIET, "rounded", "#111827")
    clean, dark_outside = outside_clean_check(solved.qr.matrix, grid, exceptions)
    pixels_clean, dark_outside_pixels = outside_pixels_clean_check(image, grid, QUIET, exceptions)
    verification = verify_qr_image(image, expected_text=PAYLOAD, test_robustness=True)
    if selected_policy == "negative_space":
        target_logo = fit_mask_to_grid(source, n, coverage_threshold=.42)
        plate = np.zeros_like(target_logo, dtype=bool)
        plate[1:-1, 1:-1] = True
        metrics = calculate_squint_metrics(
            image, target_logo, QUIET, solved.qr.reserved_mask,
            exclude_reserved_from_iou=True, inverse_observed_for_iou=True,
            iou_valid_mask=plate,
        )
    else:
        metrics = calculate_squint_metrics(
            image, grid, QUIET, solved.qr.reserved_mask, exclude_reserved_from_iou=True,
        )
    texture = texture_metrics(solved.qr.matrix, grid, solved.qr.reserved_mask)
    robustness = verification.robustness
    robustness_pass = all((robustness.scale_600px, robustness.scale_300px,
                           robustness.slight_blur, robustness.slight_rotation,
                           robustness.phone_camera))
    decoder_results = {
        "pyzbar": verification.pyzbar_success,
        "opencv": verification.opencv_success,
        "zxing_cpp": verification.zxing_success,
    }
    decoder_pass = all(decoder_results.values()) and verification.matches_expected
    texture_pass = (texture["left_right_diff_pp"] < 8
        and texture["tile_dark_density_std_pp"] <= 8
        and texture["longest_run"] <= 8 and texture["max_autocorrelation"] <= .15)
    metrics_pass = metrics["iou"] >= .75
    placement_pass = True
    if selected_policy == "inside_logo":
        rotated_finders = np.rot90(_finder_pattern_mask(n), -rotation)
        placement_pass = bool(np.all(solved.allowed_mask[rotated_finders]))
    passed = (solved.feasible and decoder_pass and clean and pixels_clean and metrics_pass
              and robustness_pass and texture_pass and placement_pass)
    _, fixed_bits, free_bits = build_data_bitstream(PAYLOAD, version, level, mode="auto")
    format_mask, version_mask, _ = _format_version_info_masks(version)
    rendered_format_mask = np.rot90(format_mask | version_mask, -rotation)
    format_coords = [[int(r), int(c)] for r, c in zip(*np.where(
        rendered_format_mask & ~solved.allowed_mask))]
    rendered_br_alignment = np.rot90(_br_alignment_mask(version), -rotation)
    br_inside = int(np.count_nonzero(rendered_br_alignment & solved.allowed_mask))
    stem = f"v6_{name}_{selected_policy}_v{version}_{level.lower()}"
    image.save(OUT / f"{stem}.png")
    return {
        "name": name, "display_name": display_name, "policy": selected_policy,
        "version": version, "level": level, "payload_fixed_bits": fixed_bits,
        "payload_free_bits": free_bits, "fixed_modules_outside": solved.fixed_modules_outside,
        "wrong_codewords_by_block": solved.errors_by_block,
        "budget_by_block": solved.budget_by_block,
        "erased_modules": solved.erased_modules,
        "anchor_policy": solved.anchor_policy,
        "anchor_exemption_modules": int(np.count_nonzero(solved.anchor_exemption_mask))
            if solved.anchor_exemption_mask is not None else 0,
        "anchor_exemption_dark_modules": int(np.count_nonzero(
            solved.qr.matrix & solved.anchor_exemption_mask)) if solved.anchor_exemption_mask is not None else 0,
        "format_info_outside_dark_modules": solved.format_version_outside_dark_modules,
        "format_info_outside_coordinates": format_coords,
        "finder_placement": (f"{rotation * 90}°; 7×7 finders inside; stems ≥11 modules"
            if selected_policy == "inside_logo" and placement_pass
            else (f"{rotation * 90}°; required 7×7 finder placement FAILED"
                  if selected_policy == "inside_logo" else "0°; strategy finder placement")),
        "bottom_right_alignment_inside_modules": br_inside,
        "left_right_density_difference_pp": texture["left_right_diff_pp"],
        "iou": metrics["iou"], "decoder_results": decoder_results,
        "exact_payload": verification.matches_expected,
        "robustness_results": {
            "600px": robustness.scale_600px, "300px": robustness.scale_300px,
            "blur": robustness.slight_blur, "rotation": robustness.slight_rotation,
            "phone_camera_simulation": robustness.phone_camera,
        },
        "robustness_pass": robustness_pass, "clean": clean,
        "outside_dark_modules": dark_outside, "outside_dark_pixels": dark_outside_pixels,
        "texture": texture, "texture_pass": texture_pass, "placement_pass": placement_pass,
        "passed": passed, "status": "PASS" if passed else "FAILED",
        "solve_seconds": round(solve_seconds, 3),
        "image": image, "original": original.convert("RGB"), "grid": grid,
        "matrix": solved.qr.matrix.copy(), "solver": solved,
    }


def _write_report(results):
    DOCS.mkdir(parents=True, exist_ok=True)
    csv_path = DOCS / "v6_render_results.csv"
    columns = [
        "logo", "strategy", "version", "error_level", "payload_fixed_bits", "payload_free_bits",
        "fixed_modules_outside", "wrong_codewords_by_block", "budget_by_block", "erased_modules",
        "anchor_policy", "anchor_exemption_modules", "anchor_exemption_dark_modules",
        "format_info_outside_dark_modules", "format_info_outside_coordinates", "finder_placement",
        "bottom_right_alignment_inside_modules", "left_right_density_difference_pp", "iou",
        "pyzbar", "opencv", "zxing_cpp", "robustness_results", "outside_dark_modules",
        "outside_dark_pixels", "texture", "status",
    ]
    with csv_path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=columns)
        writer.writeheader()
        for item in results:
            solver = item["solver"]
            row = {key: item.get(key, "") for key in columns}
            row["logo"] = item["display_name"]
            row["strategy"] = item["policy"]
            row["wrong_codewords_by_block"] = json.dumps(item["wrong_codewords_by_block"], sort_keys=True)
            row["budget_by_block"] = json.dumps(item["budget_by_block"], sort_keys=True)
            row["format_info_outside_coordinates"] = json.dumps(item["format_info_outside_coordinates"])
            row["robustness_results"] = json.dumps(item["robustness_results"], sort_keys=True)
            row["texture"] = json.dumps(item["texture"], sort_keys=True)
            for key, decoder in (("pyzbar", "pyzbar"), ("opencv", "opencv"), ("zxing_cpp", "zxing_cpp")):
                row[key] = item["decoder_results"][decoder]
            writer.writerow(row)

    lines = [
        "# V6 logo render results",
        "",
        f"Payload: `{PAYLOAD}` in `auto` mode (uppercase URLs use alphanumeric mode). Anchor policy `none` is "
        "the minimal v28 policy passing pyzbar, OpenCV and zxing-cpp in the ablation. `fixed modules outside` "
        "counts dark fixed payload/header modules whitened outside the logo. Wrong codewords are recomputed from "
        "the rendered matrix and compared with each block budget. Exemptions for required format/version bits are "
        "listed as coordinates; anchor exemption counts are explicit.",
        "",
        "| Logo / strategy | v / EC | Payload bits fixed/free | Fixed dark modules outside | Wrong codewords / budget per block | Erased modules | Anchor policy (visible modules/dark) | Finder placement | Format-info modules outside (coordinates) | Left/right difference | IoU | Decoders (pyzbar/OpenCV/zxing) | Robustness (600/300/blur/rotate/camera simulation) | Status |",
        "|---|---:|---:|---:|---|---:|---|---|---|---:|---:|---|---|---|",
    ]
    for item in results:
        status = "**PASS**" if item["passed"] else "🔴 **FAILED**"
        dec = item["decoder_results"]
        robust = item["robustness_results"]
        robust_text = "/".join("Y" if robust[key] else "N" for key in (
            "600px", "300px", "blur", "rotation", "phone_camera_simulation"))
        lines.append(
            f"| {item['display_name']} / {item['policy']} | {item['version']} / {item['level']} | "
            f"{item['payload_fixed_bits']} / {item['payload_free_bits']} | {item['fixed_modules_outside']} | "
            f"`{item['wrong_codewords_by_block']}` / `{item['budget_by_block']}` | "
            f"{item['erased_modules']} | {item['anchor_policy']} "
            f"({item['anchor_exemption_modules']}/{item['anchor_exemption_dark_modules']}) | "
            f"{item['finder_placement']} | {item['format_info_outside_dark_modules']} "
            f"`{item['format_info_outside_coordinates']}` | "
            f"{item['left_right_density_difference_pp']:.2f} pp | {item['iou']:.3f} | "
            f"{dec['pyzbar']}/{dec['opencv']}/{dec['zxing_cpp']} | {robust_text} | {status} |"
        )
    lines.extend([
        "",
        "Physical iOS and Android camera scans were not available here. The listed `camera simulation` is the "
        "engine's perspective/noise/JPEG robustness check, not a real phone test. Screen-test images are the "
        "individual PNGs in `samples/` and the board below.",
        "",
        f"zxing-cpp available: `{ZXING_AVAILABLE}`. Full results: [v6_render_results.csv](v6_render_results.csv).",
    ])
    (DOCS / "v6_results.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return csv_path


def _comparison_board(results):
    row_height = CELL + 56
    left = 124
    top = 62
    gap = 12
    width = left + 4 * CELL + 5 * gap
    board = Image.new("RGB", (width, top + len(results) * row_height + 16), "#f4f6f9")
    draw = ImageDraw.Draw(board)
    font, small = _font(20), _font(15)
    headers = ("Original", "Allowed mask", "Rendered QR", "Density / violations")
    for col, title in enumerate(headers):
        draw.text((left + col * (CELL + gap), 18), title, fill="#172033", font=font)
    for row, item in enumerate(results):
        y = top + row * row_height
        label = f"{item['display_name']}\n{item['policy']}"
        draw.multiline_text((10, y + 90), label, fill="#172033", font=small, spacing=4)
        original = item["original"].resize((CELL, CELL), Image.Resampling.LANCZOS)
        mask = Image.fromarray(item["grid"].astype(np.uint8) * 255).convert("RGB").resize((CELL, CELL), Image.Resampling.NEAREST)
        rendered = item["image"].resize((CELL, CELL), Image.Resampling.NEAREST)
        heat = np.full((*item["matrix"].shape, 3), 240, dtype=np.uint8)
        heat[item["grid"] & item["matrix"]] = (24, 78, 121)
        heat[item["grid"] & ~item["matrix"]] = (218, 230, 238)
        heat[~item["grid"] & item["matrix"]] = (220, 54, 54)
        heatmap = Image.fromarray(heat).resize((CELL, CELL), Image.Resampling.NEAREST)
        tiles = (original, mask, rendered, heatmap)
        for col, tile in enumerate(tiles):
            x = left + col * (CELL + gap)
            board.paste(tile, (x, y))
            color = "#b91c1c" if not item["passed"] and col in (2, 3) else "#c8d0dc"
            draw.rectangle((x, y, x + CELL - 1, y + CELL - 1), outline=color,
                           width=5 if color == "#b91c1c" else 1)
        dec = item["decoder_results"]
        status = "PASS" if item["passed"] else "FAILED"
        line = (f"v{item['version']}/{item['level']} | fixed dark outside {item['fixed_modules_outside']} | "
                f"wrong CW {item['wrong_codewords_by_block']} | "
                f"dec {dec['pyzbar']}/{dec['opencv']}/{dec['zxing_cpp']} | IoU {item['iou']:.3f} | {status}")
        draw.text((left, y + CELL + 7), line,
                  fill="#166534" if item["passed"] else "#b91c1c", font=small)
    path = OUT / "comparison_v6.png"
    board.save(path)
    return path


def main():
    results = []
    for name, label, policy, version, level in CASES:
        item = run_case(name, label, policy, version, level)
        results.append(item)
        print(f"{label} / {item['policy']} v{version}/{level}: {item['status']} | "
              f"fixed outside={item['fixed_modules_outside']} | cw={item['wrong_codewords_by_block']} "
              f"budget={item['budget_by_block']} | decode={item['decoder_results']} | "
              f"robust={item['robustness_results']}", flush=True)
    csv_path = _write_report(results)
    board_path = _comparison_board(results)
    print(f"Wrote {csv_path}", flush=True)
    print(f"Wrote {board_path}", flush=True)


if __name__ == "__main__":
    main()
