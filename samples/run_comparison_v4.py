"""Generate the v4 art diagnostic board and a compact validation table."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from app.engine.compose import fit_mask_to_grid, render_high_res_qr, export_svg, calculate_squint_metrics
from app.engine.art import solve_art_matrix, outside_clean_check, outside_pixels_clean_check, _keep_functional
from app.engine.verify import verify_qr_image, ZXING_AVAILABLE
from app.engine.mask import process_logo_mask

OUT = ROOT / "samples"
PAYLOAD = "https://example.com/c/abc123"
NAMES = ("lotus", "letter_z", "leaf", "letter_n", "letter_h")
VERSION = 12
QUIET = 4


def heatmap(matrix, allowed):
    n = matrix.shape[0]
    tile = max(1, n // 8)
    canvas = Image.new("RGB", (n, n), "white")
    px = canvas.load()
    for r in range(n):
        for c in range(n):
            if allowed[r, c]:
                px[c, r] = (0, 0, 0) if matrix[r, c] else (220, 220, 220)
            else:
                px[c, r] = (245, 225, 225) if matrix[r, c] else (255, 255, 255)
    draw = ImageDraw.Draw(canvas)
    for i in range(0, n, tile):
        draw.line((i, 0, i, n), fill=(180, 195, 215), width=1)
        draw.line((0, i, n, i), fill=(180, 195, 215), width=1)
    return canvas


def density_metrics(matrix, allowed, tile=8):
    densities = []
    n = matrix.shape[0]
    for r in range(0, n, tile):
        for c in range(0, n, tile):
            region = allowed[r:r + tile, c:c + tile]
            if region.any():
                densities.append(float(matrix[r:r + tile, c:c + tile][region].mean()))
    left = allowed[:, :n // 2]
    right = allowed[:, n // 2:]
    ld = float(matrix[:, :n // 2][left].mean()) if left.any() else 0.0
    rd = float(matrix[:, n // 2:][right].mean()) if right.any() else 0.0
    return abs(ld - rd) * 100, float(np.std(densities) * 100) if densities else 0.0


def main():
    cell = 360
    gap, label_w, head = 16, 100, 70
    thumb = 150
    width = label_w + gap + len(NAMES) * (cell * 4 + gap * 3 + 16)
    height = head + len(NAMES) * (cell + 58) + 230
    board = Image.new("RGB", (width, height), "#f5f7fa")
    draw = ImageDraw.Draw(board)
    font = ImageFont.truetype("arial.ttf", 24) if Path("C:/Windows/Fonts/arial.ttf").exists() else ImageFont.load_default()
    small = ImageFont.truetype("arial.ttf", 17) if Path("C:/Windows/Fonts/arial.ttf").exists() else ImageFont.load_default()
    headers = ["Original", "B&W mask", "Art output", "Density heatmap"]
    for row_i, name in enumerate(NAMES):
        logo_path = OUT / f"{name}.png"
        original = Image.open(logo_path).convert("RGBA")
        mask = process_logo_mask(original, crop_margin=.08, thicken_pixels=1)
        fitted = fit_mask_to_grid(mask, 17 + 4 * VERSION, coverage_threshold=.42)
        solved = solve_art_matrix(PAYLOAD, fitted, VERSION, "L", "keep_outside", time_budget_seconds=5.0)
        v = VERSION
        clean, dark = outside_clean_check(solved.qr.matrix, solved.allowed_mask,
                                           _keep_functional(solved.allowed_mask, v))
        art = render_high_res_qr(solved.qr.matrix, quiet_zone=QUIET, min_resolution=2000)
        art.save(OUT / f"output_{name}_art_v4.png")
        (OUT / f"output_{name}_art_v4.svg").write_text(
            export_svg(solved.qr.matrix, quiet_zone=QUIET), encoding="utf-8")
        verify = verify_qr_image(art, expected_text=PAYLOAD, test_robustness=True)
        pixels_clean, outside_pixels = outside_pixels_clean_check(
            art, solved.allowed_mask, QUIET, _keep_functional(solved.allowed_mask, v))
        metrics = calculate_squint_metrics(art, fitted, QUIET, solved.qr.reserved_mask)
        lr_difference, tile_std = density_metrics(solved.qr.matrix, solved.allowed_mask)
        active = Image.fromarray(fitted.astype(np.uint8) * 255).convert("RGB")
        hm = heatmap(solved.qr.matrix, solved.allowed_mask)
        originals = original.convert("RGB")
        thumbs = [originals.resize((thumb, thumb)), active.resize((thumb, thumb)),
                  art.resize((thumb, thumb), Image.Resampling.NEAREST), hm.resize((thumb, thumb))]
        tiles = [originals, active, art, hm]
        scaled = [im.resize((cell, cell), Image.Resampling.LANCZOS if ix == 0 else Image.Resampling.NEAREST)
                  for ix, im in enumerate(tiles)]
        y = head + row_i * (cell + 58)
        draw.text((gap, y + cell // 2), name.replace("_", " "), fill="#172033", font=small)
        for col, im in enumerate(scaled):
            x = label_w + gap + col * (cell + gap)
            if row_i == 0:
                draw.text((x, 12), headers[col], fill="#172033", font=font)
            board.paste(im, (x, y))
            draw.rectangle((x, y, x + cell, y + cell), outline="#c8d0dc", width=1)
        text = (f"v{v} L mask{solved.mask_pattern} | white {solved.white_area_percent:.1f}% | "
                f"constraints {solved.constraints_satisfied}/{solved.constraints_total} | "
                f"erased {solved.erased_modules} | outside dark {dark} | pixels {outside_pixels} | clean {clean and pixels_clean} | "
                f"pyzbar/OpenCV/ZXing {verify.pyzbar_success}/{verify.opencv_success}/{verify.zxing_success} | "
                f"600/300/blur/rot/phone {verify.robustness.scale_600px}/{verify.robustness.scale_300px}/"
                f"{verify.robustness.slight_blur}/{verify.robustness.slight_rotation}/{verify.robustness.phone_camera}")
        draw.text((label_w + gap, y + cell + 6), text, fill="#273244", font=small)
        print(name, text, "IoU", round(metrics["iou"], 3), "candidate version", v,
              "left-right difference pp", round(lr_difference, 2), "8x8 tile stddev pp", round(tile_std, 2),
              "dropped patterns", solved.dropped_patterns, "restored patterns []",
              "block errors/budgets", solved.errors_by_block, solved.budget_by_block, flush=True)
        if row_i == len(NAMES) - 1:
            strip_y = height - 205
            draw.text((gap, strip_y - 25), "150 px thumbnail strip: original | mask | art | density", fill="#172033", font=font)
            for j, im in enumerate(thumbs):
                board.paste(im, (label_w + gap + j * (thumb + 16), strip_y))
    board.save(OUT / "comparison_v4.png")
    print(f"zxing_cpp_available={ZXING_AVAILABLE}; board={OUT / 'comparison_v4.png'}")


if __name__ == "__main__":
    main()
