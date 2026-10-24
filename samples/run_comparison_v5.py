"""Generate v5 policy comparisons and a transparent verification report.

The board uses diagnostic fixed versions so it stays reproducible and bounded:
inside_logo uses v12/L, Strategy A uses v28/L, and Strategy B starts at v12/M.
The API's automatic art search performs the bounded v12-v40 L then M sweep.
"""
from pathlib import Path
import argparse
import csv
import sys
from time import monotonic
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.engine.art import solve_art_matrix, outside_clean_check, outside_pixels_clean_check, texture_metrics, _keep_functional
from app.engine.auto_tune import (_negative_space_mask, _place_logo_around_finders,
                                  _rotate_steering_result, _style_finder_eyes)
from app.engine.compose import (calculate_squint_metrics, export_svg, fit_mask_to_grid,
                                render_high_res_qr)
from app.engine.mask import process_logo_mask
from app.engine.verify import verify_qr_image, ZXING_AVAILABLE
from app.engine.auto_tune import auto_tune_qr


OUT = ROOT / "samples"
PAYLOAD = "https://example.com/c/abc123"
NAMES = ("letter_z", "letter_n", "letter_h", "lotus", "leaf")
QUIET = 4
CELL = 360
PRINT_WIDTH_MM = 50.0
SWEEP_COLUMNS = ("logo", "version", "error_level", "finder_policy", "free_bits",
                 "outside_constraints", "violations", "solve_seconds", "status")
RENDER_COLUMNS = ("logo", "version", "error_level", "finder_policy", "status", "white_area_percent",
    "estimated_minimum_white_area_percent",
    "constraints_satisfied", "constraints_total", "erased_modules", "errors_by_block", "budget_by_block",
    "outside_dark_modules", "outside_dark_pixels", "eye_width_percent", "left_right_diff_pp",
    "tile_dark_density_std_pp", "longest_run", "max_autocorrelation", "pyzbar", "opencv", "zxing_cpp",
    "scale_600px", "scale_300px", "slight_blur", "slight_rotation", "phone_camera", "iou",
    "dropped_patterns", "module_size_mm")


def run_version_sweep(names, seconds_per_ec, start_version=12):
    report_path = ROOT / "docs" / "v5_version_sweep.csv"
    report_path.parent.mkdir(parents=True, exist_ok=True)
    if start_version > 12 and report_path.exists():
        with report_path.open(encoding="utf-8", newline="") as stream:
            rows_out = list(csv.DictReader(stream))
        selected = set(names)
        rows_out = [row for row in rows_out if not (
            row["logo"] in selected and row["version"].isdigit()
            and int(row["version"]) >= start_version)]
    else:
        rows_out = []
    print("VERSION SWEEP TABLE: logo | version | EC | free bits | outside constraints | violations | seconds | status", flush=True)
    for name in names:
        original = Image.open(OUT / f"{name}.png").convert("RGBA")
        logo_mask = process_logo_mask(original, crop_margin=.08, thicken_pixels=1)
        try:
            result = auto_tune_qr(PAYLOAD, logo_mask, render_style="art", error_level="L",
                finder_policy="inside_logo", target_module_count=17 + 4 * start_version, auto_fallback=True,
                coverage_threshold=.42, min_resolution=600,
                search_budget_seconds=seconds_per_ec)
            attempts = result.params_used.get("art_version_attempts",
                result.params_used.get("version_attempts", []))
        except Exception as exc:
            attempts = [{"version": "", "error_level": "", "finder_policy": "inside_logo",
                         "free_bits": "", "outside_constraints": "", "violations": "",
                         "solve_seconds": "", "status": f"sweep_error:{type(exc).__name__}:{exc}"}]
        for entry in attempts:
            row = {column: entry.get(column, "") for column in SWEEP_COLUMNS if column != "logo"}
            row["logo"] = name
            if row["status"] in ("solved", "candidate_pending_validation"):
                row["status"] = "FAILED" if int(entry.get("violations", 0) or 0) else "UNVERIFIED"
            rows_out.append(row)
            print(f"{name} | v{row['version']} | {row['error_level']} | {row['free_bits']} | "
                  f"{row['outside_constraints']} | {row['violations']} | {row['solve_seconds']} | {row['status']}",
                  flush=True)
        # Persist after every logo so an interrupted run still leaves a usable report.
        with report_path.open("w", newline="", encoding="utf-8") as stream:
            writer = csv.DictWriter(stream, fieldnames=SWEEP_COLUMNS)
            writer.writeheader()
            writer.writerows(rows_out)
        print(f"saved {report_path}", flush=True)


def heatmap(matrix, allowed):
    n = matrix.shape[0]
    canvas = Image.new("RGB", (n, n), "white")
    pixels = canvas.load()
    tile = 8
    low = np.array((239, 244, 248), dtype=np.float32)
    high = np.array((14, 54, 91), dtype=np.float32)
    for row0 in range(0, n, tile):
        for col0 in range(0, n, tile):
            row1, col1 = min(n, row0 + tile), min(n, col0 + tile)
            region = np.s_[row0:row1, col0:col1]
            area = allowed[region]
            values = matrix[region]
            density = float(values[area].mean()) if area.any() else 0.0
            color = tuple(np.rint(low * (1 - density) + high * density).astype(np.uint8))
            for row in range(row0, row1):
                for col in range(col0, col1):
                    if allowed[row, col]:
                        pixels[col, row] = color
                    elif matrix[row, col]:
                        pixels[col, row] = (224, 72, 72)
    draw = ImageDraw.Draw(canvas)
    for point in range(0, n, tile):
        draw.line((point, 0, point, n), fill=(168, 181, 199), width=1)
        draw.line((0, point, n, point), fill=(168, 181, 199), width=1)
    return canvas


def solve_case(name, logo, policy, version, level, *, place_finders=False, negative_space=False,
               allow_rotation=False, time_budget=8.0):
    n = 17 + 4 * version
    mask = process_logo_mask(logo, crop_margin=.08, thicken_pixels=1)
    base = fit_mask_to_grid(mask, n, coverage_threshold=.42)
    rotation = 0
    grid = base
    selected_policy = policy
    if place_finders:
        placement = _place_logo_around_finders(base, n, .42, version, return_rotation=True,
                                               allow_rotation=allow_rotation)
        if placement is not None:
            grid, rotation = placement
        else:
            print(f"{name}: no inside_logo placement retained 85% and covered all finder/format zones; testing strict mask anyway.")
        logical_grid = np.rot90(grid, rotation).copy()
    elif negative_space:
        grid = _negative_space_mask(mask, n, .42)
        logical_grid = grid
    else:
        logical_grid = base
    solve_started = monotonic()
    solved = solve_art_matrix(PAYLOAD, logical_grid, version, level, selected_policy,
                              time_budget_seconds=time_budget, seed=20261023)
    solve_seconds = monotonic() - solve_started
    solved = _rotate_steering_result(solved, rotation)
    image = render_high_res_qr(solved.qr.matrix, quiet_zone=QUIET, min_resolution=2000,
                               background_color=(255, 255, 255),
                               alignment_pattern_mask=solved.alignment_pattern_mask)
    image = _style_finder_eyes(image, solved.qr.matrix, QUIET, "rounded", "#111827")
    exceptions = solved.reserved_exceptions
    clean, dark_modules = outside_clean_check(solved.qr.matrix, grid, exceptions)
    pixels_clean, dark_pixels = outside_pixels_clean_check(image, grid, QUIET, exceptions)
    verification = verify_qr_image(image, expected_text=PAYLOAD, test_robustness=True)
    if selected_policy == "negative_space":
        target_logo = fit_mask_to_grid(mask, n, coverage_threshold=.42)
        plate = np.zeros_like(target_logo, dtype=bool)
        plate[1:-1, 1:-1] = True
        metrics = calculate_squint_metrics(image, target_logo, QUIET, solved.qr.reserved_mask,
            exclude_reserved_from_iou=True, inverse_observed_for_iou=True, iou_valid_mask=plate)
    else:
        metrics = calculate_squint_metrics(image, grid, QUIET, solved.qr.reserved_mask,
                                           exclude_reserved_from_iou=True)
    texture = texture_metrics(solved.qr.matrix, grid, solved.qr.reserved_mask)
    robustness = verification.robustness
    robust_pass = all((robustness.scale_600px, robustness.scale_300px, robustness.slight_blur,
                       robustness.slight_rotation, robustness.phone_camera))
    decoder_count = sum((verification.pyzbar_success, verification.opencv_success,
                         verification.zxing_success))
    texture_pass = (texture["left_right_diff_pp"] < 8 and texture["tile_dark_density_std_pp"] <= 8
                    and texture["longest_run"] <= 8 and texture["max_autocorrelation"] <= .15)
    passed = (verification.scannable and verification.matches_expected and solved.feasible
              and solved.erased_modules == 0 and clean and pixels_clean and metrics["iou"] >= .75
              and decoder_count == 3 and robust_pass and texture_pass)
    stem = f"output_{name}_{policy}_v{version}_{level.lower()}_v5"
    image.save(OUT / f"{stem}.png")
    (OUT / f"{stem}.svg").write_text(export_svg(solved.qr.matrix, quiet_zone=QUIET,
        alignment_pattern_mask=solved.alignment_pattern_mask), encoding="utf-8")
    return {
        "name": name, "policy": policy, "version": version, "level": level,
        "solver": solved, "grid": grid, "image": image, "heatmap": heatmap(solved.qr.matrix, grid),
        "original": logo.convert("RGB"), "metrics": metrics, "texture": texture,
        "verification": verification, "clean": clean, "pixels_clean": pixels_clean,
        "dark_modules": dark_modules, "dark_pixels": dark_pixels, "robust_pass": robust_pass,
        "decoder_count": decoder_count, "passed": passed, "solve_seconds": solve_seconds,
        "rotation": rotation,
        "placement_fit": not place_finders or np.all(np.rot90(grid, rotation)[
            _keep_functional(np.zeros((n, n), dtype=bool), version)]),
    }


def failed_tile(label, size=CELL):
    image = Image.new("RGB", (size, size), "#fff1f1")
    draw = ImageDraw.Draw(image)
    draw.rectangle((2, 2, size - 3, size - 3), outline="#b91c1c", width=8)
    draw.text((24, size // 2 - 16), label, fill="#991b1b")
    return image


def print_report(item):
    solved, ver = item["solver"], item["verification"]
    n = solved.qr.size
    module_mm = PRINT_WIDTH_MM / (n + 2 * QUIET)
    eye_width_pct = 7.0 / n * 100.0 if item["policy"] == "minimal_eyes" else None
    eye_text = f"eye width {eye_width_pct:.2f}%" if eye_width_pct is not None else "eye width n/a"
    status = "PASS" if item["passed"] else "FAILED"
    print(
        f"{item['name']:10} | v{item['version']:2} | {item['level']} | {item['policy']:14} | "
        f"white {solved.white_area_percent:5.1f}% (est. min {solved.minimum_white_area_percent:5.1f}%) | "
        f"constraints {solved.constraints_satisfied}/{solved.constraints_total} | "
        f"inside target {solved.target_satisfied}/{solved.target_total} | "
        f"erased {solved.erased_modules} | blocks {solved.errors_by_block}/{solved.budget_by_block} | "
        f"{eye_text} | outside {item['dark_modules']} modules, "
        f"{item['dark_pixels']} pixels | decoders {ver.pyzbar_success}/{ver.opencv_success}/"
        f"{'unavailable' if not ZXING_AVAILABLE else ver.zxing_success} | "
        f"robust {ver.robustness.scale_600px}/{ver.robustness.scale_300px}/{ver.robustness.slight_blur}/"
        f"{ver.robustness.slight_rotation}/{ver.robustness.phone_camera} | IoU {item['metrics']['iou']:.3f} | "
        f"LR {item['texture']['left_right_diff_pp']:.2f}pp tileSD {item['texture']['tile_dark_density_std_pp']:.2f}pp "
        f"run {item['texture']['longest_run']:.0f} ac {item['texture']['max_autocorrelation']:.3f} | "
        f"dropped {solved.dropped_patterns} | solve {item['solve_seconds']:.2f}s | module {module_mm:.3f}mm "
        f"({'WARN <0.30mm' if module_mm < .30 else 'OK'}) | {status}", flush=True)


def write_render_report(items):
    report_path = ROOT / "docs" / "v5_render_results.csv"
    report_path.parent.mkdir(parents=True, exist_ok=True)
    with report_path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=RENDER_COLUMNS)
        writer.writeheader()
        for item in items:
            solved, verification = item["solver"], item["verification"]
            robustness = verification.robustness
            row = {
                "logo": item["name"], "version": item["version"], "error_level": item["level"],
                "finder_policy": item["policy"], "status": "PASS" if item["passed"] else "FAILED",
                "white_area_percent": solved.white_area_percent,
                "estimated_minimum_white_area_percent": solved.minimum_white_area_percent,
                "constraints_satisfied": solved.constraints_satisfied,
                "constraints_total": solved.constraints_total, "erased_modules": solved.erased_modules,
                "errors_by_block": solved.errors_by_block, "budget_by_block": solved.budget_by_block,
                "outside_dark_modules": item["dark_modules"], "outside_dark_pixels": item["dark_pixels"],
                "eye_width_percent": 700 / solved.qr.size if item["policy"] == "minimal_eyes" else "",
                "left_right_diff_pp": item["texture"]["left_right_diff_pp"],
                "tile_dark_density_std_pp": item["texture"]["tile_dark_density_std_pp"],
                "longest_run": item["texture"]["longest_run"],
                "max_autocorrelation": item["texture"]["max_autocorrelation"],
                "pyzbar": verification.pyzbar_success, "opencv": verification.opencv_success,
                "zxing_cpp": verification.zxing_success if ZXING_AVAILABLE else "unavailable",
                "scale_600px": robustness.scale_600px,
                "scale_300px": robustness.scale_300px, "slight_blur": robustness.slight_blur,
                "slight_rotation": robustness.slight_rotation, "phone_camera": robustness.phone_camera,
                "iou": item["metrics"]["iou"], "dropped_patterns": "; ".join(solved.dropped_patterns),
                "module_size_mm": PRINT_WIDTH_MM / (solved.qr.size + 2 * QUIET),
            }
            writer.writerow(row)
    print(f"render table saved {report_path}", flush=True)


def main():
    global PRINT_WIDTH_MM
    parser = argparse.ArgumentParser()
    parser.add_argument("--print-width-mm", type=float, default=PRINT_WIDTH_MM)
    parser.add_argument("--sweep", action="store_true",
                        help="Run the bounded automatic v12-v40 L then M search for each logo and print its full attempt table")
    parser.add_argument("--sweep-seconds", type=float, default=90.0,
                        help="Maximum seconds per EC sweep when --sweep is enabled")
    parser.add_argument("--logos", nargs="+", choices=NAMES, default=NAMES,
                        help="Logos to include in a version sweep")
    parser.add_argument("--sweep-only", action="store_true",
                        help="Run only the version sweep, using the existing sample assets")
    parser.add_argument("--start-version", type=int, default=12, choices=range(12, 41),
                        help="Start the sweep at this version; values above 12 append/replace the high-version rows in the CSV")
    args = parser.parse_args()
    PRINT_WIDTH_MM = args.print_width_mm

    if args.sweep_only:
        run_version_sweep(args.logos, args.sweep_seconds, args.start_version)
        return

    font_path = Path("C:/Windows/Fonts/arial.ttf")
    font = ImageFont.truetype(str(font_path), 23) if font_path.exists() else ImageFont.load_default()
    small = ImageFont.truetype(str(font_path), 16) if font_path.exists() else ImageFont.load_default()
    width = 80 + 4 * CELL + 5 * 18
    row_h, top = CELL + 70, 78
    footer_h = 248
    board = Image.new("RGB", (width, top + len(NAMES) * row_h + footer_h), "#f4f6f9")
    draw = ImageDraw.Draw(board)
    results = []
    thumbs = []
    headings = {
        "letter_z": ["Original", "B&W mask", "inside_logo art", "Texture heatmap"],
        "letter_n": ["Original", "B&W mask", "inside_logo art", "Texture heatmap"],
        "letter_h": ["Original", "B&W mask", "inside_logo art", "Texture heatmap"],
        "lotus": ["Original", "Strategy A: minimal_eyes", "Strategy B: negative_space", "Texture heatmap"],
        "leaf": ["Original", "Strategy A: minimal_eyes", "Strategy B: negative_space", "Texture heatmap"],
    }
    for row_i, name in enumerate(NAMES):
        original = Image.open(OUT / f"{name}.png").convert("RGBA")
        if name in ("lotus", "leaf"):
            # A starts at v28/L. B prefers v12/M, then tries L if the M budget fails.
            item_a = solve_case(name, original, "minimal_eyes", 28, "L", time_budget=8.0)
            item_b = solve_case(name, original, "negative_space", 12, "M", negative_space=True, time_budget=8.0)
            if item_b["solver"].erased_modules or not item_b["solver"].feasible:
                item_b_l = solve_case(name, original, "negative_space", 12, "L", negative_space=True, time_budget=8.0)
                key = lambda x: (x["solver"].erased_modules, not x["solver"].feasible,
                                -x["solver"].constraints_satisfied)
                item_b = min((item_b, item_b_l), key=key)
            items = [item_a, item_b]
            mask = fit_mask_to_grid(process_logo_mask(original, crop_margin=.08, thicken_pixels=1),
                                    17 + 4 * item_a["version"], coverage_threshold=.42)
            tiles = [original.convert("RGB"), item_a["image"], item_b["image"], item_b["heatmap"]]
            display_items = items
        else:
            mask = fit_mask_to_grid(process_logo_mask(original, crop_margin=.08, thicken_pixels=1), 65,
                                    coverage_threshold=.42)
            item = solve_case(name, original, "inside_logo", 12, "L", place_finders=True,
                              allow_rotation=True, time_budget=8.0)
            display_items = [item]
            mask = item["grid"]
            tiles = [original.convert("RGB"), Image.fromarray(mask.astype(np.uint8) * 255).convert("RGB"),
                     item["image"], item["heatmap"]]
        results.extend(display_items)
        row_y = top + row_i * row_h
        title = name.replace("letter_", "").upper()
        draw.text((12, row_y + CELL // 2), title, fill="#172033", font=small)
        for col, (tile, heading) in enumerate(zip(tiles, headings[name])):
            x = 78 + col * (CELL + 18)
            if row_i == 0:
                draw.text((x, 23), heading, fill="#172033", font=font)
            fitted = tile.resize((CELL, CELL), Image.Resampling.LANCZOS if col == 0 else Image.Resampling.NEAREST)
            board.paste(fitted, (x, row_y))
            draw.rectangle((x, row_y, x + CELL - 1, row_y + CELL - 1), outline="#c8d0dc", width=2)
            selected = (display_items[col - 1] if name in ("lotus", "leaf") and col in (1, 2)
                        else (display_items[0] if name not in ("lotus", "leaf") and col in (2, 3) else None))
            if selected and not selected["passed"]:
                draw.rectangle((x + 2, row_y + 2, x + CELL - 3, row_y + CELL - 3), outline="#b91c1c", width=6)
        primary = display_items[0]
        line = (f"{primary['policy']} v{primary['version']}/{primary['level']} | "
                f"constraints {primary['solver'].constraints_satisfied}/{primary['solver'].constraints_total} | "
                f"texture targets {primary['solver'].target_satisfied}/{primary['solver'].target_total} | "
                f"erased {primary['solver'].erased_modules} | exact decoders "
                f"{primary['verification'].pyzbar_success}/{primary['verification'].opencv_success}/"
                f"{'unavailable' if not ZXING_AVAILABLE else primary['verification'].zxing_success} | "
                f"IoU {primary['metrics']['iou']:.3f} | "
                f"{'PASS' if primary['passed'] else 'FAILED'}")
        draw.text((78, row_y + CELL + 8), line, fill="#991b1b" if not primary["passed"] else "#166534", font=small)
        for item in display_items:
            print_report(item)
        # One 150px thumbnail per logo output, arranged as a compact strip.
        thumb_item = display_items[-1] if name in ("lotus", "leaf") else display_items[0]
        thumbs.append((name, thumb_item["image"]))

    footer_y = top + len(NAMES) * row_h + 14
    draw.text((16, footer_y), "150 px selected-art thumbnail strip", fill="#172033", font=font)
    x = 20
    thumb_y = footer_y + 40
    for name, art in thumbs:
        board.paste(art.resize((150, 150), Image.Resampling.NEAREST), (x, thumb_y))
        draw.text((x, thumb_y + 154), name.replace("letter_", "").upper(), fill="#172033", font=small)
        x += 176
    board.save(OUT / "comparison_v5.png")
    print(f"zxing_cpp_available={ZXING_AVAILABLE}; print_width={PRINT_WIDTH_MM:.1f}mm; board={OUT / 'comparison_v5.png'}")
    write_render_report(results)
    if args.sweep:
        run_version_sweep(args.logos, args.sweep_seconds, args.start_version)


if __name__ == "__main__":
    main()
