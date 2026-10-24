"""Demo runner script for Logo QR Card Phase 1 Revision.

Generates high-resolution QR codes in both 'contrast' and 'cutout' styles for:
1. Thin-petal lotus logo (samples/lotus.png)
2. Thick letter 'Z' logo (samples/letter_z.png)
3. Stylized leaf logo (samples/leaf.png)

Writes:
- samples/output_{logo}_contrast.png
- samples/output_{logo}_cutout.png
- samples/comparison.png (side-by-side visual comparison)
- output.png (default high-res deliverable)
"""

import sys
import argparse
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

root_dir = Path(__file__).resolve().parent.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))

from app.engine.vcard import ContactData, build_vcard
from app.engine.mask import load_image_from_bytes, process_logo_mask
from app.engine.qr_matrix import generate_qr_matrix
from app.engine.compose import (
    fit_mask_to_grid,
    render_contrast_qr,
    render_high_res_qr,
    calculate_shape_visibility,
    calculate_squint_metrics,
    export_svg,
)
from app.engine.auto_tune import auto_tune_qr
from app.engine.verify import verify_qr_image, ZXING_AVAILABLE


def create_plain_qr_image(content: str, version: int = None, min_resolution: int = 600) -> Image.Image:
    """Generate a standard square QR code."""
    qr_info = generate_qr_matrix(content, version=version, error_level="H")
    return render_high_res_qr(qr_info.matrix, quiet_zone=4, min_resolution=min_resolution)


def run_logo_pipeline(
    logo_path: Path,
    payload: str,
    output_prefix: str,
    samples_dir: Path,
    thicken_pixels: int = 0,
) -> dict:
    """Process a single logo in art, contrast, and cutout styles."""
    raw_bytes = logo_path.read_bytes()
    orig_img = load_image_from_bytes(raw_bytes, filename=logo_path.name)

    # Process mask
    mask = process_logo_mask(
        image=orig_img,
        thicken_pixels=thicken_pixels,
        crop_margin=0.08,
    )

    art_res = auto_tune_qr(content=payload, mask=mask, render_style="art", version=12,
                           min_resolution=2000, auto_fallback=False)
    art_path = samples_dir / f"{output_prefix}_art.png"
    art_res.image.save(art_path, "PNG")

    # 1. Contrast fallback
    contrast_res = auto_tune_qr(
        content=payload,
        mask=mask,
        render_style="contrast",
        bg_style="dots",
        initial_bg_scale=0.45,
        min_resolution=1500,
    )
    contrast_path = samples_dir / f"{output_prefix}_contrast.png"
    contrast_res.image.save(contrast_path, "PNG")

    # 2. Cutout Style (Optional)
    cutout_res = auto_tune_qr(
        content=payload,
        mask=mask,
        render_style="cutout",
        initial_shape_strength=1.0,
        min_resolution=1500,
    )
    cutout_path = samples_dir / f"{output_prefix}_cutout.png"
    cutout_res.image.save(cutout_path, "PNG")

    # Vector exports are reconstructed from module-cell averages in the final PNG.
    for style, result in (("art", art_res), ("contrast", contrast_res), ("cutout", cutout_res)):
        n = 17 + 4 * int(result.params_used["version"])
        qz = 4
        cell = result.image.width // (n + 2 * qz)
        active = result.image.convert("L").crop((qz * cell, qz * cell, (qz + n) * cell, (qz + n) * cell))
        grid = result.matrix if result.matrix is not None else np.asarray(active.resize((n, n), Image.Resampling.BOX)) < 128
        svg_style = "contrast" if style == "contrast" else "cutout"
        svg_scale = 0.35 if style == "art" else result.params_used.get("bg_module_scale", 0.45)
        svg_text = export_svg(grid, quiet_zone=qz, grid_mask=result.grid_mask, render_style=svg_style, bg_module_scale=svg_scale)
        (samples_dir / f"{output_prefix}_{style}.svg").write_text(svg_text, encoding="utf-8")

    # Save B&W mask preview image
    mask_img = Image.fromarray((mask.astype(np.uint8) * 255)).convert("RGB")
    mask_path = samples_dir / f"{output_prefix}_mask.png"
    mask_img.save(mask_path, "PNG")

    return {
        "orig_img": orig_img,
        "mask_img": mask_img,
        "art_res": art_res,
        "art_path": art_path,
        "contrast_res": contrast_res,
        "contrast_path": contrast_path,
        "cutout_res": cutout_res,
        "cutout_path": cutout_path,
    }


def build_comparison_image(
    logo_results: list,
    output_path: Path,
    cell_size: int = 350,
) -> None:
    """Build comparison_v2.png with primary cells and a thumbnail strip.
    """
    headers = ["Original Logo", "B&W Mask", "Plain QR", "Art", "Contrast", "Cutout"]
    num_cols = len(headers)
    num_rows = len(logo_results)

    header_height = 50
    label_width = 100
    margin = 20

    img_w = label_width + num_cols * (cell_size + margin) + margin
    thumb_h = 190
    img_h = header_height + num_rows * (cell_size + margin) + thumb_h + margin

    canvas = Image.new("RGB", (img_w, img_h), (250, 252, 255))
    draw = ImageDraw.Draw(canvas)

    # Try loading default font
    try:
        font = ImageFont.load_default()
    except Exception:
        font = None

    # Draw column headers
    for c, h_text in enumerate(headers):
        x = label_width + margin + c * (cell_size + margin) + cell_size // 2
        y = header_height // 2
        draw.text((x - 40, y - 8), h_text, fill=(30, 40, 60), font=font)

    # Draw rows
    for r, data in enumerate(logo_results):
        row_y = header_height + margin + r * (cell_size + margin)

        # Row label
        label_text = data["name"]
        draw.text((margin, row_y + cell_size // 2 - 8), label_text, fill=(30, 40, 60), font=font)

        # 5 images for the row:
        # 1. Original
        orig_thumb = data["orig_img"].convert("RGBA")
        white_bg = Image.new("RGBA", orig_thumb.size, (255, 255, 255, 255))
        orig_flat = Image.alpha_composite(white_bg, orig_thumb).convert("RGB")
        img1 = orig_flat.resize((cell_size, cell_size), Image.Resampling.LANCZOS)

        # 2. Mask
        img2 = data["mask_img"].resize((cell_size, cell_size), Image.Resampling.NEAREST)

        # 3. Plain QR
        plain_qr = create_plain_qr_image(data["payload"], min_resolution=cell_size)
        img3 = plain_qr.resize((cell_size, cell_size), Image.Resampling.NEAREST)

        # 4. Contrast
        img4 = data["contrast_res"].image.resize((cell_size, cell_size), Image.Resampling.NEAREST)

        # 5. Cutout
        img5 = data["cutout_res"].image.resize((cell_size, cell_size), Image.Resampling.NEAREST)

        img_art = data["art_res"].image.resize((cell_size, cell_size), Image.Resampling.NEAREST)
        cells = [img1, img2, img3, img_art, img4, img5]
        for c, cell_img in enumerate(cells):
            col_x = label_width + margin + c * (cell_size + margin)
            canvas.paste(cell_img, (col_x, row_y))
            # Border
            draw.rectangle([col_x, row_y, col_x + cell_size, row_y + cell_size], outline=(200, 210, 225), width=2)

    strip_y = header_height + num_rows * (cell_size + margin)
    draw.text((margin, strip_y + 6), "150 px thumbnails", fill=(30, 40, 60), font=font)
    thumb_size = 150
    for r, data in enumerate(logo_results):
        for c, key in enumerate(("art_res", "contrast_res", "cutout_res")):
            x = label_width + margin + (r * 3 + c) * (thumb_size + 12)
            if x + thumb_size > img_w:
                break
            canvas.paste(data[key].image.resize((thumb_size, thumb_size), Image.Resampling.NEAREST), (x, strip_y + 28))

    output_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output_path, "PNG")
    print(f"Generated comparison sheet: {output_path} ({img_w}x{img_h}px)")


def build_comparison_v3(logo_results: list, output_path: Path, cell_size: int = 360) -> None:
    """Focused art comparison: original, binary mask, and strictly steered output."""
    labels = ("Original", "B&W mask", "Art output")
    margin, header_h, row_label_w, thumb = 18, 46, 118, 150
    width = row_label_w + 3 * cell_size + 4 * margin
    height = header_h + len(logo_results) * (cell_size + margin) + thumb + 2 * margin + 30
    canvas = Image.new("RGB", (width, height), (250, 252, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.load_default()
    for col, label in enumerate(labels):
        x = row_label_w + margin + col * (cell_size + margin)
        draw.text((x + 8, 15), label, fill=(30, 40, 60), font=font)
    for row, data in enumerate(logo_results):
        y = header_h + row * (cell_size + margin)
        draw.text((margin, y + cell_size // 2), data["name"], fill=(30, 40, 60), font=font)
        original = data["orig_img"].convert("RGBA")
        white = Image.new("RGBA", original.size, (255, 255, 255, 255))
        original = Image.alpha_composite(white, original).convert("RGB")
        cells = [original.resize((cell_size, cell_size), Image.Resampling.LANCZOS),
                 data["mask_img"].resize((cell_size, cell_size), Image.Resampling.NEAREST),
                 data["art_res"].image.resize((cell_size, cell_size), Image.Resampling.NEAREST)]
        for col, cell in enumerate(cells):
            x = row_label_w + margin + col * (cell_size + margin)
            canvas.paste(cell, (x, y))
            draw.rectangle((x, y, x + cell_size, y + cell_size), outline=(200, 210, 225), width=2)
    strip_y = header_h + len(logo_results) * (cell_size + margin) + 4
    draw.text((margin, strip_y + 4), "150 px art thumbnails", fill=(30, 40, 60), font=font)
    for i, data in enumerate(logo_results):
        x = row_label_w + margin + i * (thumb + margin)
        canvas.paste(data["art_res"].image.resize((thumb, thumb), Image.Resampling.NEAREST), (x, strip_y + 24))
    canvas.save(output_path, "PNG")
    print(f"Generated comparison sheet: {output_path} ({width}x{height}px)")


def main():
    parser = argparse.ArgumentParser(description="Logo QR Card Generator Demo")
    parser.add_argument("--payload", default="https://example.com/c/abc123", help="Short URL payload")
    parser.add_argument("--art-only", action="store_true", help="Generate the requested art comparison and report only")
    args = parser.parse_args()

    samples_dir = Path(__file__).resolve().parent
    lotus_path = samples_dir / "lotus.png"
    z_path = samples_dir / "letter_z.png"
    leaf_path = samples_dir / "leaf.png"

    if args.art_only:
        art_results = []
        art_rows = []
        for name, path, prefix, thicken in (("Lotus", lotus_path, "output_lotus", 2),
                                             ("Letter Z", z_path, "output_z", 0),
                                             ("Leaf", leaf_path, "output_leaf", 1)):
            original = load_image_from_bytes(path.read_bytes(), filename=path.name)
            mask = process_logo_mask(original, thicken_pixels=thicken, crop_margin=.08)
            result = auto_tune_qr(args.payload, mask, render_style="art", version=12,
                                  min_resolution=2000, auto_fallback=False)
            result.image.save(samples_dir / f"{prefix}_art.png", "PNG")
            svg = export_svg(result.matrix, quiet_zone=4, render_style="cutout")
            (samples_dir / f"{prefix}_art.svg").write_text(svg, encoding="utf-8")
            art_results.append({"name": name, "payload": args.payload, "orig_img": original,
                                "mask_img": Image.fromarray(mask.astype(np.uint8) * 255).convert("RGB"),
                                "art_res": result})
            p, v = result.params_used, result.verification
            robust = v.robustness
            art_rows.append((name, p, v, robust, result))
        print("\nART RESULTS (exact payload required)")
        header = f"{'Logo':<10} | {'Ver':<3} | {'EC':<2} | {'White%':<7} | {'Min%*':<7} | {'Constraints':<13} | {'Erased':<6} | {'Dropped':<39} | {'Restored':<30} | {'pyzbar':<6} | {'OpenCV':<6} | {'ZXing':<5} | {'600':<5} | {'300':<5} | {'Blur':<5} | {'Rot':<5} | {'Phone':<5} | {'Outside':<7} | {'IoU':<5}"
        print(header)
        print("-" * len(header))
        for name, p, v, robust, result in art_rows:
            print(f"{name:<10} | {p.get('version', '?'):<3} | {p.get('error_level', '?'):<2} | {p.get('white_area_percent', 0):<7.1f} | {p.get('minimum_white_area_percent', 0):<7.1f} | "
                  f"{str(p.get('constraints_satisfied', '?')) + '/' + str(p.get('constraints_total', '?')):<13} | {p.get('erased_modules', '?'):<6} | "
                  f"{','.join(p.get('dropped_patterns', [])) or 'none':<39} | {','.join(p.get('restored_patterns', [])) or 'none':<30} | "
                  f"{'PASS' if v.pyzbar_success else 'FAIL':<6} | {'PASS' if v.opencv_success else 'FAIL':<6} | {'PASS' if v.zxing_success else 'FAIL':<5} | "
                  f"{'PASS' if robust.scale_600px else 'FAIL':<5} | {'PASS' if robust.scale_300px else 'FAIL':<5} | {'PASS' if robust.slight_blur else 'FAIL':<5} | "
                  f"{'PASS' if robust.slight_rotation else 'FAIL':<5} | {'PASS' if robust.phone_camera else 'FAIL':<5} | {p.get('outside_dark_pixels', '?'):<7} | {result.shape_visibility:.3f}")
            if result.warning:
                print(f"  {name} warning: {result.warning}")
            for case_name, decoder_results in robust.decoder_results.items():
                print(f"  {name} {case_name}: " + ", ".join(
                    f"{decoder}={'PASS' if ok else ('N/A' if decoder == 'zxing_cpp' and not ZXING_AVAILABLE else 'FAIL')}"
                    for decoder, ok in decoder_results.items()))
        print("* Minimum white area is an estimate from the excess RS error symbols in the selected solution.")
        build_comparison_v3(art_results, samples_dir / "comparison_v3.png")
        return

    print("================================================================================")
    print("QR ART DEMO: generating art, contrast, and cutout styles")
    print(f"Payload: {args.payload}")
    print("================================================================================")

    logos = [
        {"name": "Lotus Logo", "path": lotus_path, "prefix": "output_lotus", "thicken": 2},
        {"name": "Letter 'Z'", "path": z_path, "prefix": "output_z", "thicken": 0},
        {"name": "Leaf Logo", "path": leaf_path, "prefix": "output_leaf", "thicken": 1},
    ]

    all_results = []
    table_rows = []

    for item in logos:
        print(f"\nProcessing {item['name']} ({item['path'].name})...")
        res = run_logo_pipeline(
            logo_path=item["path"],
            payload=args.payload,
            output_prefix=item["prefix"],
            samples_dir=samples_dir,
            thicken_pixels=item["thicken"],
        )
        res["name"] = item["name"]
        res["payload"] = args.payload
        all_results.append(res)

        for style in ("art", "contrast", "cutout"):
            result = res[f"{style}_res"]
            ver, rob, params = result.verification, result.verification.robustness, result.params_used
            qr_info = generate_qr_matrix(args.payload, version=params.get("version"), error_level=params.get("error_level", "H"))
            shape_stats = calculate_squint_metrics(result.image, result.grid_mask, reserved_mask=qr_info.reserved_mask)
            table_rows.append({
                "logo": item["name"], "style": style, "ver": params.get("version", "?"),
                "ec": params.get("error_level", "H"),
                "controlled": f"{100 * params.get('controlled_module_fraction', 0):.1f}%",
                "scan": "PASS" if ver.scannable and ver.matches_expected else "FAIL",
                "pyzbar": "OK" if ver.pyzbar_success else "FAIL",
                "opencv": "OK" if ver.opencv_success else "FAIL",
                "zxing": ("OK" if ver.zxing_success else "FAIL") if ZXING_AVAILABLE else "N/A",
                "iou": f"{result.shape_visibility:.3f}",
                "inside": f"{shape_stats['inside_dark_fraction']:.2f}",
                "outside": f"{shape_stats['outside_dark_fraction']:.2f}",
                "s600": "OK" if rob.scale_600px else "FAIL", "s300": "OK" if rob.scale_300px else "FAIL",
                "blur": "OK" if rob.slight_blur else "FAIL", "rot": "OK" if rob.slight_rotation else "FAIL",
                "phone": "OK" if rob.phone_camera else "FAIL", "warning": result.warning or "",
                "robustness_by_decoder": rob.decoder_results,
                "constraints": f"{params.get('constraints_satisfied', '?')}/{params.get('constraints_total', '?')}",
                "erased": str(params.get("erased_modules", "?")),
                "dropped": ",".join(params.get("dropped_patterns", [])) or "none",
                "restored": ",".join(params.get("restored_patterns", [])) or "none",
                "white": f"{params.get('white_area_percent', 0):.1f}",
                "minwhite": f"{params.get('minimum_white_area_percent', 0):.1f}",
                "outside": f"{params.get('outside_dark_pixels', '?')}",
            })

    # Also maintain compatibility by writing output_lotus.png, output_z.png, output.png
    Image.open(samples_dir / "output_lotus_contrast.png").save(samples_dir / "output_lotus.png")
    Image.open(samples_dir / "output_z_contrast.png").save(samples_dir / "output_z.png")
    Image.open(samples_dir / "output_lotus_contrast.png").save(Path("output.png"))

    # Generate comparison sheet
    comparison_path = samples_dir / "comparison_v2.png"
    build_comparison_image(all_results, comparison_path)
    build_comparison_v3(all_results, samples_dir / "comparison_v3.png")

    # Print Report Table
    print("\nRESULTS — scan results require exact payload text")
    header_line = f"{'Logo':<12} | {'Style':<8} | {'Ver':<3} | {'EC':<2} | {'Cons(s/t)':<11} | {'Erase':<5} | {'Drop':<24} | {'Restore':<30} | {'White%':<7} | {'Min%*':<7} | {'Outside':<7} | {'Scan':<4} | {'pyzbar':<6} | {'OpenCV':<6} | {'ZXing':<5} | {'IoU':<5} | {'600':<4} | {'300':<4} | {'Blur':<4} | {'Rot':<4} | {'Phone':<5}"
    print(header_line)
    print("-" * len(header_line))
    for r in table_rows:
        line = f"{r['logo']:<12} | {r['style']:<8} | {r['ver']:<3} | {r['ec']:<2} | {r.get('constraints', '?'):<11} | {r.get('erased', '?'):<5} | {r.get('dropped', '?'):<24} | {r.get('restored', '?'):<30} | {r.get('white', '?'):<7} | {r.get('minwhite', '?'):<7} | {r.get('outside', '?'):<7} | {r['scan']:<4} | {r['pyzbar']:<6} | {r['opencv']:<6} | {r['zxing']:<5} | {r['iou']:<5} | {r['s600']:<4} | {r['s300']:<4} | {r['blur']:<4} | {r['rot']:<4} | {r['phone']:<5}"
        print(line)
        for test_name, decoder_results in r["robustness_by_decoder"].items():
            decoder_line = ", ".join(
                f"{name}={'OK' if passed else ('N/A' if name == 'zxing_cpp' and not ZXING_AVAILABLE else 'FAIL')}"
                for name, passed in decoder_results.items()
            )
            print(f"  {test_name}: {decoder_line}")
        if r["warning"]:
            print(f"  Warning: {r['warning']}")
    print("Note: exact per-decoder payload is reported in primary scan columns; robustness columns pass on any decoder with exact text.")
    print("Note: Min%* is an estimate of additional allowed white area needed to bring current RS symbol errors within budget.")

    art_rows = [r for r in table_rows if r["style"] == "art"]
    all_art_passed = all(
        float(r["iou"]) >= .75 and float(r["inside"]) > .60 and float(r["outside"]) < .20
        and r["scan"] == "PASS" and sum(r[x] == "OK" for x in ("pyzbar", "opencv", "zxing")) >= 2
        and all(r[x] == "OK" for x in ("s600", "s300", "blur", "rot", "phone"))
        for r in art_rows
    )
    if not all_art_passed:
        print("\nWARNING: at least one art logo missed the requested shape or scan criteria; see each row and warning above.", file=sys.stderr)


if __name__ == "__main__":
    main()
