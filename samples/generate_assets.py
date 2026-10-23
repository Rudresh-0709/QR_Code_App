"""Script to generate test assets:
1. Thin-petal lotus flower (PNG and SVG)
2. Thick simple letter 'Z' shape (PNG)
"""

import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import svgwrite


def generate_lotus_svg(output_path: Path, size: int = 800) -> None:
    """Generate a thin-petal lotus flower as SVG."""
    dwg = svgwrite.Drawing(str(output_path), size=(size, size), viewBox=f"0 0 {size} {size}")
    # Transparent background
    cx, cy = size / 2, size / 2 + 50

    # Draw lotus petals: center petal + 4 symmetrical side petals + base leaves
    petals = []

    # Center petal
    center_d = (
        f"M {cx} {cy - 240} "
        f"C {cx - 40} {cy - 160}, {cx - 45} {cy - 80}, {cx} {cy} "
        f"C {cx + 45} {cy - 80}, {cx + 40} {cy - 160}, {cx} {cy - 240} Z"
    )
    petals.append(center_d)

    # Inner left petal
    in_left = (
        f"M {cx - 10} {cy} "
        f"C {cx - 60} {cy - 60}, {cx - 130} {cy - 140}, {cx - 80} {cy - 220} "
        f"C {cx - 40} {cy - 150}, {cx - 15} {cy - 80}, {cx - 10} {cy} Z"
    )
    petals.append(in_left)

    # Inner right petal
    in_right = (
        f"M {cx + 10} {cy} "
        f"C {cx + 60} {cy - 60}, {cx + 130} {cy - 140}, {cx + 80} {cy - 220} "
        f"C {cx + 40} {cy - 150}, {cx + 15} {cy - 80}, {cx + 10} {cy} Z"
    )
    petals.append(in_right)

    # Outer left petal
    out_left = (
        f"M {cx - 20} {cy + 10} "
        f"C {cx - 100} {cy - 20}, {cx - 220} {cy - 70}, {cx - 180} {cy - 150} "
        f"C {cx - 120} {cy - 90}, {cx - 50} {cy - 40}, {cx - 20} {cy + 10} Z"
    )
    petals.append(out_left)

    # Outer right petal
    out_right = (
        f"M {cx + 20} {cy + 10} "
        f"C {cx + 100} {cy - 20}, {cx + 220} {cy - 70}, {cx + 180} {cy - 150} "
        f"C {cx + 120} {cy - 90}, {cx + 50} {cy - 40}, {cx + 20} {cy + 10} Z"
    )
    petals.append(out_right)

    # Lower base horizontal petals
    base_left = (
        f"M {cx} {cy + 20} "
        f"C {cx - 120} {cy + 20}, {cx - 250} {cy - 20}, {cx - 220} {cy - 70} "
        f"C {cx - 160} {cy - 20}, {cx - 60} {cy + 10}, {cx} {cy + 20} Z"
    )
    petals.append(base_left)

    base_right = (
        f"M {cx} {cy + 20} "
        f"C {cx + 120} {cy + 20}, {cx + 250} {cy - 20}, {cx + 220} {cy - 70} "
        f"C {cx + 160} {cy - 20}, {cx + 60} {cy + 10}, {cx} {cy + 20} Z"
    )
    petals.append(base_right)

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

        # Generate points along a slender curved petal
        pts = []
        # Left side
        for t in np.linspace(0, 1, 30):
            # parabolic width
            w = math.sin(t * math.pi) * (width / 2)
            l = t * length
            # local coords (l, w)
            x_loc = l
            y_loc = w
            # rotated
            gx = cx + (x_loc * sin_a - y_loc * cos_a)
            gy = cy - (x_loc * cos_a + y_loc * sin_a)
            pts.append((gx, gy))
        # Right side
        for t in np.linspace(1, 0, 30):
            w = -math.sin(t * math.pi) * (width / 2)
            l = t * length
            gx = cx + (x_loc * sin_a - y_loc * cos_a)
            gy = cy - (x_loc * cos_a + y_loc * sin_a)
            # Recompute with negative width
            gx = cx + (l * sin_a - w * cos_a)
            gy = cy - (l * cos_a + w * sin_a)
            pts.append((gx, gy))

        draw.polygon(pts, fill=fill_color)

    # Draw thin radial petals
    angles = [0, -22, 22, -45, 45, -68, 68, -85, 85]
    lengths = [320, 300, 300, 260, 260, 220, 220, 180, 180]
    widths = [45, 40, 40, 38, 38, 35, 35, 30, 30]

    for a, l, w in zip(angles, lengths, widths):
        draw_petal(a, l, w)

    # Small central lotus bud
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

    # Draw polygonal bold 'Z'
    # Top horizontal bar, diagonal, bottom horizontal bar
    pts = [
        (x0, y0),                        # top-left
        (x1, y0),                        # top-right
        (x1, y0 + bar_thick),            # top bar bottom-right
        (x0 + bar_thick * 1.5, y1 - bar_thick), # diagonal inner
        (x1, y1 - bar_thick),            # bottom bar top-right
        (x1, y1),                        # bottom-right
        (x0, y1),                        # bottom-left
        (x0, y1 - bar_thick),            # bottom bar top-left
        (x1 - bar_thick * 1.5, y0 + bar_thick), # diagonal outer
        (x0, y0 + bar_thick),            # top bar bottom-left
    ]

    draw.polygon(pts, fill=(20, 30, 60, 255))
    img.save(output_path, "PNG")


if __name__ == "__main__":
    out_dir = Path(__file__).parent
    out_dir.mkdir(parents=True, exist_ok=True)
    generate_lotus_svg(out_dir / "lotus.svg")
    generate_lotus_png(out_dir / "lotus.png")
    generate_letter_z_png(out_dir / "letter_z.png")
    print("Generated sample assets in", out_dir)
