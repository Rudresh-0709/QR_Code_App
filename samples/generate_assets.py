"""Script to generate test assets:
1. Thin-petal lotus flower (PNG and SVG)
2. Thick simple letter 'Z' shape (PNG)
3. Stylized leaf logo (PNG)
"""

import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import svgwrite


def generate_lotus_svg(output_path: Path, size: int = 800) -> None:
    """Generate a thin-petal lotus flower as SVG."""
    dwg = svgwrite.Drawing(str(output_path), size=(size, size), viewBox=f"0 0 {size} {size}")
    cx, cy = size / 2, size / 2 + 50

    petals = []
    # Center petal
    petals.append(
        f"M {cx} {cy - 240} "
        f"C {cx - 40} {cy - 160}, {cx - 45} {cy - 80}, {cx} {cy} "
        f"C {cx + 45} {cy - 80}, {cx + 40} {cy - 160}, {cx} {cy - 240} Z"
    )
    # Inner side petals
    petals.append(
        f"M {cx - 10} {cy} "
        f"C {cx - 60} {cy - 60}, {cx - 130} {cy - 140}, {cx - 80} {cy - 220} "
        f"C {cx - 40} {cy - 150}, {cx - 15} {cy - 80}, {cx - 10} {cy} Z"
    )
    petals.append(
        f"M {cx + 10} {cy} "
        f"C {cx + 60} {cy - 60}, {cx + 130} {cy - 140}, {cx + 80} {cy - 220} "
        f"C {cx + 40} {cy - 150}, {cx + 15} {cy - 80}, {cx + 10} {cy} Z"
    )
    # Outer side petals
    petals.append(
        f"M {cx - 20} {cy + 10} "
        f"C {cx - 100} {cy - 20}, {cx - 220} {cy - 70}, {cx - 180} {cy - 150} "
        f"C {cx - 120} {cy - 90}, {cx - 50} {cy - 40}, {cx - 20} {cy + 10} Z"
    )
    petals.append(
        f"M {cx + 20} {cy + 10} "
        f"C {cx + 100} {cy - 20}, {cx + 220} {cy - 70}, {cx + 180} {cy - 150} "
        f"C {cx + 120} {cy - 90}, {cx + 50} {cy - 40}, {cx + 20} {cy + 10} Z"
    )
    # Base petals
    petals.append(
        f"M {cx} {cy + 20} "
        f"C {cx - 120} {cy + 20}, {cx - 250} {cy - 20}, {cx - 220} {cy - 70} "
        f"C {cx - 160} {cy - 20}, {cx - 60} {cy + 10}, {cx} {cy + 20} Z"
    )
    petals.append(
        f"M {cx} {cy + 20} "
        f"C {cx + 120} {cy + 20}, {cx + 250} {cy - 20}, {cx + 220} {cy - 70} "
        f"C {cx + 160} {cy - 20}, {cx + 60} {cy + 10}, {cx} {cy + 20} Z"
    )

    for p in petals:
        dwg.add(dwg.path(d=p, fill="#2E7D32", stroke="#1B5E20", stroke_width=2))

    dwg.save()


def generate_lotus_png(output_path: Path, size: int = 800) -> None:
    """Generate a thin-petal lotus flower as a PNG with transparent background."""
    img = Image.new("RGBA", (size, size), (255, 255, 255, 0))
    draw = ImageDraw.Draw(img)

    cx, cy = size / 2, size / 2 + 50

    def draw_petal(angle_deg: float, length: float, width: float, fill_color=(40, 140, 60, 255)):
        rad = math.radians(angle_deg)
        cos_a = math.cos(rad)
        sin_a = math.sin(rad)

        pts = []
        for t in np.linspace(0, 1, 30):
            w = math.sin(t * math.pi) * (width / 2)
            l = t * length
            gx = cx + (l * sin_a - w * cos_a)
            gy = cy - (l * cos_a + w * sin_a)
            pts.append((gx, gy))
        for t in np.linspace(1, 0, 30):
            w = -math.sin(t * math.pi) * (width / 2)
            l = t * length
            gx = cx + (l * sin_a - w * cos_a)
            gy = cy - (l * cos_a + w * sin_a)
            pts.append((gx, gy))

        draw.polygon(pts, fill=fill_color)

    angles = [0, -22, 22, -45, 45, -68, 68, -85, 85]
    lengths = [320, 300, 300, 260, 260, 220, 220, 180, 180]
    widths = [45, 40, 40, 38, 38, 35, 35, 30, 30]

    for a, l, w in zip(angles, lengths, widths):
        draw_petal(a, l, w)

    draw.ellipse((cx - 30, cy - 60, cx + 30, cy), fill=(60, 180, 80, 255))
    img.save(output_path, "PNG")


def generate_letter_z_png(output_path: Path, size: int = 800) -> None:
    """Generate a bold, thick letter 'Z' logo as a PNG."""
    img = Image.new("RGBA", (size, size), (255, 255, 255, 0))
    draw = ImageDraw.Draw(img)

    margin = 120
    bar_thick = 130
    x0, y0 = margin, margin
    x1, y1 = size - margin, size - margin

    pts = [
        (x0, y0),
        (x1, y0),
        (x1, y0 + bar_thick),
        (x0 + bar_thick * 1.5, y1 - bar_thick),
        (x1, y1 - bar_thick),
        (x1, y1),
        (x0, y1),
        (x0, y1 - bar_thick),
        (x1 - bar_thick * 1.5, y0 + bar_thick),
        (x0, y0 + bar_thick),
    ]

    draw.polygon(pts, fill=(20, 30, 60, 255))
    img.save(output_path, "PNG")


def generate_leaf_png(output_path: Path, size: int = 800) -> None:
    """Generate a stylized organic leaf logo as a PNG with transparent background."""
    img = Image.new("RGBA", (size, size), (255, 255, 255, 0))
    draw = ImageDraw.Draw(img)

    # Center coordinates
    cx, cy = size / 2, size / 2
    # Leaf tip pointing top-right, stem pointing bottom-left (angle ~ -45 deg)
    angle = -math.pi / 4
    cos_a = math.cos(angle)
    sin_a = math.sin(angle)

    length = 500
    max_w = 220

    pts = []
    # Right contour
    for t in np.linspace(0, 1, 60):
        # Asymmetric natural leaf curvature
        w = math.sin(t * math.pi) * max_w * (1.1 - 0.3 * t)
        l = (t - 0.5) * length
        gx = cx + (l * cos_a - w * sin_a)
        gy = cy + (l * sin_a + w * cos_a)
        pts.append((gx, gy))

    # Left contour back
    for t in np.linspace(1, 0, 60):
        w = -math.sin(t * math.pi) * (max_w * 0.85) * (1.0 - 0.2 * t)
        l = (t - 0.5) * length
        gx = cx + (l * cos_a - w * sin_a)
        gy = cy + (l * sin_a + w * cos_a)
        pts.append((gx, gy))

    draw.polygon(pts, fill=(34, 139, 34, 255))

    # Stem extending outward
    stem_pts = []
    for t in np.linspace(0, 1, 20):
        l = -length * 0.5 - t * 80
        w = math.sin(t * math.pi * 0.5) * 20
        gx = cx + (l * cos_a - w * sin_a)
        gy = cy + (l * sin_a + w * cos_a)
        stem_pts.append((gx, gy))

    if len(stem_pts) > 1:
        draw.line(stem_pts, fill=(34, 139, 34, 255), width=18)

    img.save(output_path, "PNG")


def generate_letter_png(output_path: Path, letter: str, size: int = 800) -> None:
    """Generate bold N/H silhouette samples for art-engine regression checks."""
    img = Image.new("RGBA", (size, size), (255, 255, 255, 0))
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("arialbd.ttf", 610)
    except OSError:
        font = ImageFont.load_default(size=610)
    box = draw.textbbox((0, 0), letter, font=font, stroke_width=0)
    x = (size - (box[2] - box[0])) // 2 - box[0]
    y = (size - (box[3] - box[1])) // 2 - box[1]
    draw.text((x, y), letter, font=font, fill=(20, 30, 60, 255))
    img.save(output_path, "PNG")


if __name__ == "__main__":
    out_dir = Path(__file__).parent
    out_dir.mkdir(parents=True, exist_ok=True)
    generate_lotus_svg(out_dir / "lotus.svg")
    generate_lotus_png(out_dir / "lotus.png")
    generate_letter_z_png(out_dir / "letter_z.png")
    generate_leaf_png(out_dir / "leaf.png")
    generate_letter_png(out_dir / "letter_n.png", "N")
    generate_letter_png(out_dir / "letter_h.png", "H")
    print("Generated sample assets in", out_dir)
