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
)
from app.engine.auto_tune import auto_tune_qr
from app.engine.verify import verify_qr_image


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
    """Process a single logo in both contrast and cutout styles."""
    raw_bytes = logo_path.read_bytes()
    orig_img = load_image_from_bytes(raw_bytes, filename=logo_path.name)

    # Process mask
    mask = process_logo_mask(
        image=orig_img,
        thicken_pixels=thicken_pixels,
        crop_margin=0.08,
    )

    # 1. Contrast Style (Default)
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

    # Save B&W mask preview image
    mask_img = Image.fromarray((mask.astype(np.uint8) * 255)).convert("RGB")
    mask_path = samples_dir / f"{output_prefix}_mask.png"
    mask_img.save(mask_path, "PNG")

    return {
        "orig_img": orig_img,
        "mask_img": mask_img,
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
    """Build /samples/comparison.png showing:
    Original Logo | B&W Mask | Plain QR | Contrast Output | Cutout Output
    """
    headers = ["Original Logo", "B&W Mask", "Plain QR", "Contrast Style", "Cutout Style"]
    num_cols = len(headers)
    num_rows = len(logo_results)

    header_height = 50
    label_width = 100
    margin = 20

    img_w = label_width + num_cols * (cell_size + margin) + margin
    img_h = header_height + num_rows * (cell_size + margin) + margin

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

        cells = [img1, img2, img3, img4, img5]
        for c, cell_img in enumerate(cells):
            col_x = label_width + margin + c * (cell_size + margin)
            canvas.paste(cell_img, (col_x, row_y))
            # Border
            draw.rectangle([col_x, row_y, col_x + cell_size, row_y + cell_size], outline=(200, 210, 225), width=2)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output_path, "PNG")
    print(f"Generated comparison sheet: {output_path} ({img_w}x{img_h}px)")


def main():
    parser = argparse.ArgumentParser(description="Logo QR Card Generator Demo")
    parser.add_argument("--payload", default="https://example.com/c/abc123", help="Short URL payload")
    args = parser.parse_args()

    samples_dir = Path(__file__).resolve().parent
    lotus_path = samples_dir / "lotus.png"
    z_path = samples_dir / "letter_z.png"
    leaf_path = samples_dir / "leaf.png"

    print("================================================================================")
    print("PHASE 1 REVISION DEMO: Generating and verifying Contrast & Cutout styles")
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

        # Collect table stats
        c_ver = res["contrast_res"].verification
        c_rob = c_ver.robustness
        c_vis = res["contrast_res"].shape_visibility
        c_p = res["contrast_res"].params_used

        table_rows.append({
            "logo": item["name"],
            "style": "contrast",
            "ver": c_p["version"],
            "param": f"scale={c_p.get('bg_module_scale', 0.45)}",
            "scan": "PASS" if c_ver.scannable else "FAIL",
            "vis": f"{c_vis:.3f}",
            "s300": "OK" if c_rob.scale_300px else "FAIL",
            "blur": "OK" if c_rob.slight_blur else "FAIL",
            "rot": "OK" if c_rob.slight_rotation else "FAIL",
            "phone": "OK" if c_rob.phone_camera else "FAIL",
        })

        k_ver = res["cutout_res"].verification
        k_rob = k_ver.robustness
        k_vis = res["cutout_res"].shape_visibility
        k_p = res["cutout_res"].params_used

        table_rows.append({
            "logo": item["name"],
            "style": "cutout",
            "ver": k_p["version"],
            "param": f"strength={k_p.get('shape_strength', 1.0)}",
            "scan": "PASS" if k_ver.scannable else "FAIL",
            "vis": f"{k_vis:.3f}",
            "s300": "OK" if k_rob.scale_300px else "FAIL",
            "blur": "OK" if k_rob.slight_blur else "FAIL",
            "rot": "OK" if k_rob.slight_rotation else "FAIL",
            "phone": "OK" if k_rob.phone_camera else "FAIL",
        })

    # Also maintain compatibility by writing output_lotus.png, output_z.png, output.png
    Image.open(samples_dir / "output_lotus_contrast.png").save(samples_dir / "output_lotus.png")
    Image.open(samples_dir / "output_z_contrast.png").save(samples_dir / "output_z.png")
    Image.open(samples_dir / "output_lotus_contrast.png").save(Path("output.png"))

    # Generate comparison sheet
    comparison_path = samples_dir / "comparison.png"
    build_comparison_image(all_results, comparison_path)

    # Print Report Table
    print("\n" + "=" * 105)
    print("RESULTS & VERIFICATION SUMMARY TABLE")
    print("=" * 105)
    header_line = f"{'Logo':<14} | {'Style':<9} | {'Ver':<4} | {'Param':<13} | {'Scan':<6} | {'Visibility':<10} | {'300px':<6} | {'Blur':<6} | {'Rot':<5} | {'PhoneCam':<8}"
    print(header_line)
    print("-" * 105)
    for r in table_rows:
        line = f"{r['logo']:<14} | {r['style']:<9} | {r['ver']:<4} | {r['param']:<13} | {r['scan']:<6} | {r['vis']:<10} | {r['s300']:<6} | {r['blur']:<6} | {r['rot']:<5} | {r['phone']:<8}"
        print(line)
    print("=" * 105)

    # Acceptance verification: In contrast style, shape_visibility >= 0.60 AND all robustness checks pass
    contrast_rows = [r for r in table_rows if r["style"] == "contrast"]
    all_contrast_passed = all(
        float(r["vis"]) >= 0.60
        and r["scan"] == "PASS"
        and r["s300"] == "OK"
        and r["blur"] == "OK"
        and r["rot"] == "OK"
        and r["phone"] == "OK"
        for r in contrast_rows
    )

    if all_contrast_passed:
        print("\n>>> ACCEPTANCE TEST PASSED: All contrast style logos have shape_visibility >= 0.60 and passed all robustness checks! <<<\n")
    else:
        print("\n>>> WARNING: Some contrast style checks did not meet full criteria. <<<\n", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
