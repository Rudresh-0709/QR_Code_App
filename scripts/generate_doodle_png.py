import os
import math
import cairosvg

def build_doodle_svg():
    width = 2400
    height = 2400

    elements = []

    # Helper function for adding paths
    def add_path(d, stroke, stroke_width, fill="none", opacity=1.0, transform=""):
        tr_attr = f' transform="{transform}"' if transform else ''
        elements.append(
            f'<path d="{d}" stroke="{stroke}" stroke-width="{stroke_width}" fill="{fill}" '
            f'stroke-linecap="round" stroke-linejoin="round" opacity="{opacity}"{tr_attr}/>'
        )

    def add_circle(cx, cy, r, fill, opacity=1.0):
        elements.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" opacity="{opacity}"/>')

    colors = {
        "yellow": "#f59e0b",
        "yellow_light": "#fbbf24",
        "sage": "#4d7c58",
        "sage_light": "#6b8f71",
        "charcoal": "#334155",
        "charcoal_light": "#64748b",
        "coral": "#c85a44",
        "coral_light": "#e07a5f",
    }

    # 1. LARGE CURVED SHAPES & LOOPS (Matching Reference 1 & curved doodle style)
    # Giant sweeping curves, loops, and arches across the canvas
    curves = [
        # (d, stroke, width, opacity)
        # Giant yellow curved loop 1
        ("M 150 400 C 150 150, 450 100, 500 350 C 550 550, 300 650, 200 500 C 150 400, 250 300, 380 320", colors["yellow"], 7.0, 0.75),
        # Giant charcoal serpentine squiggle 1
        ("M 100 800 C 250 850, 300 950, 200 1050 C 100 1150, 250 1250, 350 1200 C 450 1150, 400 1000, 280 980 C 180 950, 150 1100, 220 1250", colors["charcoal"], 6.5, 0.65),
        # Giant sage curved loop 1
        ("M 700 200 C 850 100, 1050 150, 1000 350 C 950 500, 750 450, 800 300 C 850 180, 1020 220, 1100 380", colors["sage"], 6.0, 0.70),
        # Giant coral loop 1
        ("M 1400 150 C 1600 80, 1750 220, 1650 400 C 1550 550, 1380 450, 1450 320 C 1520 200, 1700 280, 1750 450", colors["coral"], 6.0, 0.65),
        # Giant yellow arch & wave
        ("M 1950 250 C 2100 100, 2300 200, 2250 450 C 2200 650, 2000 600, 2050 450 C 2100 300, 2280 350, 2350 500", colors["yellow"], 7.0, 0.75),
        # Mid-level giant curved squiggle (left-center)
        ("M 250 1450 C 400 1400, 500 1550, 420 1700 C 320 1850, 150 1750, 200 1600 C 250 1480, 420 1520, 480 1680", colors["sage"], 6.5, 0.70),
        # Mid-center large wavy serpent
        ("M 800 1100 C 950 1050, 1100 1150, 1050 1300 C 1000 1450, 850 1400, 900 1250 C 950 1120, 1120 1180, 1180 1350", colors["yellow"], 6.5, 0.75),
        # Mid-right large flowing loop
        ("M 1900 950 C 2100 900, 2250 1050, 2150 1250 C 2050 1400, 1880 1300, 1950 1150 C 2020 1020, 2200 1100, 2250 1280", colors["charcoal"], 6.5, 0.65),
        # Lower-left giant sweeping arc
        ("M 150 2000 C 300 1900, 500 2000, 450 2200 C 400 2380, 200 2350, 250 2180 C 300 2050, 480 2100, 550 2250", colors["coral"], 6.5, 0.70),
        # Lower-center sweeping yellow loop
        ("M 900 1850 C 1100 1750, 1300 1900, 1200 2100 C 1100 2280, 920 2200, 1000 2050 C 1080 1920, 1250 1980, 1320 2150", colors["yellow"], 7.0, 0.75),
        # Lower-right giant sage loop
        ("M 1600 1800 C 1800 1700, 2000 1850, 1900 2050 C 1800 2250, 1620 2150, 1700 2000 C 1780 1880, 1950 1950, 2020 2120", colors["sage"], 6.5, 0.70),
        # Bottom-right giant charcoal wave
        ("M 2000 1600 C 2150 1550, 2300 1700, 2200 1900 C 2100 2050, 1950 1950, 2020 1820 C 2080 1700, 2250 1780, 2300 1950", colors["charcoal"], 6.0, 0.65),
    ]

    for d, stroke, w, op in curves:
        add_path(d, stroke, w, opacity=op)

    # 2. CONCENTRIC DIAMONDS WITH ROUNDED CORNERS (Signature Motif from Ref 1)
    def add_concentric_diamond(cx, cy, size, color, w=5.0):
        # Outer diamond
        r = size
        add_path(
            f"M {cx} {cy - r} L {cx + r} {cy} L {cx} {cy + r} L {cx - r} {cy} Z",
            color, w, opacity=0.8
        )
        # Inner diamond
        r2 = size * 0.55
        add_path(
            f"M {cx} {cy - r2} L {cx + r2} {cy} L {cx} {cy + r2} L {cx - r2} {cy} Z",
            color, w * 0.8, opacity=0.8
        )

    diamond_locs = [
        (250, 250, 70, colors["sage"]),
        (2100, 280, 80, colors["yellow"]),
        (150, 950, 75, colors["yellow"]),
        (2250, 900, 80, colors["sage"]),
        (350, 1850, 85, colors["yellow"]),
        (2150, 1850, 75, colors["sage"]),
        (1300, 300, 65, colors["charcoal"]),
        (1200, 1600, 70, colors["coral"]),
        (650, 850, 60, colors["sage"]),
        (1750, 1150, 65, colors["yellow"]),
    ]
    for cx, cy, sz, col in diamond_locs:
        add_concentric_diamond(cx, cy, sz, col)

    # 3. DENSE REFERENCE 2 DOODLES: Paper Planes, Crowns, Clouds, Pencils, Cubes, Ribbons, Arrows, etc.
    # Grid of locations across 2400x2400
    rows = 8
    cols = 8
    cell_w = width / cols
    cell_h = height / rows

    motif_types = [
        "plane", "crown", "cloud", "cube", "speech", "pencil",
        "ribbon", "arrow", "compass", "paperclip", "spring", "gem",
        "dots", "star", "cross", "double_arch"
    ]

    idx = 0
    for r in range(rows):
        for c in range(cols):
            base_x = c * cell_w + cell_w * 0.15 + (math.sin(r * 2 + c) * 35)
            base_y = r * cell_h + cell_h * 0.15 + (math.cos(r + c * 3) * 35)
            motif = motif_types[idx % len(motif_types)]
            idx += 1

            # Alternate colors
            col_list = [colors["charcoal"], colors["yellow"], colors["sage"], colors["coral"]]
            col = col_list[(r * 3 + c * 2) % len(col_list)]

            scale = 1.6 + ((r + c) % 3) * 0.35
            rot = ((r * 37 + c * 53) % 90) - 45

            tr = f"translate({base_x:.1f}, {base_y:.1f}) rotate({rot:.1f}) scale({scale:.2f})"

            if motif == "plane":
                # Paper airplane with dashed curved flight path!
                add_path("M 3 15 L 29 3 L 19 29 L 13 18 Z M 13 18 L 29 3", col, 2.0, opacity=0.85, transform=tr)
                # Curved dashed trail
                add_path("M 3 15 C -8 22, -18 18, -25 25", col, 1.8, opacity=0.5, transform=f"{tr} stroke-dasharray='3 3'")

            elif motif == "crown":
                add_path("M 4 22 L 7 8 L 16 15 L 25 8 L 28 22 Z M 4 22 L 28 22", col, 2.0, opacity=0.85, transform=tr)
                # Little crown tip dots
                add_circle(7, 6, 1.6, col, opacity=0.85) # transformed via parent group if we used group, but let's do path dots:
                add_path("M 7 5.5 a 1.2 1.2 0 1 0 0.1 0 Z M 16 12.5 a 1.2 1.2 0 1 0 0.1 0 Z M 25 5.5 a 1.2 1.2 0 1 0 0.1 0 Z", col, 2.0, fill=col, opacity=0.85, transform=tr)

            elif motif == "cloud":
                add_path("M 8 24 A 6 6 0 0 1 12 14 A 8 8 0 0 1 26 13 A 6 6 0 0 1 32 20 A 5 5 0 0 1 30 24 Z", col, 2.0, opacity=0.85, transform=tr)

            elif motif == "cube":
                add_path("M 16 3 L 28 10 L 16 17 L 4 10 Z M 4 10 L 4 24 L 16 31 L 16 17 M 28 10 L 28 24 L 16 31", col, 2.0, opacity=0.85, transform=tr)

            elif motif == "speech":
                add_path("M 4 8 C 4 5 7 4 10 4 L 26 4 C 29 4 32 5 32 8 L 32 18 C 32 21 29 22 26 22 L 11 22 L 5 28 L 6 22 C 4 22 4 21 4 18 Z", col, 2.0, opacity=0.85, transform=tr)
                add_path("M 10 13 a 1 1 0 1 0 0.1 0 Z M 16 13 a 1 1 0 1 0 0.1 0 Z M 22 13 a 1 1 0 1 0 0.1 0 Z", col, 2.0, fill=col, opacity=0.85, transform=tr)

            elif motif == "pencil":
                add_path("M 5 27 L 10 28 L 27 11 L 22 6 L 5 23 Z M 5 23 L 3 29 L 9 27 M 20 8 L 25 13", col, 2.0, opacity=0.85, transform=tr)

            elif motif == "ribbon":
                add_path("M 6 3 L 26 3 L 26 29 L 16 22 L 6 29 Z", col, 2.0, opacity=0.85, transform=tr)

            elif motif == "arrow":
                add_path("M 5 25 C 12 10 24 8 28 12 M 21 8 L 28 12 L 25 19", col, 2.2, opacity=0.85, transform=tr)

            elif motif == "compass":
                add_path("M 28 16 A 12 12 0 1 1 4 16 A 12 12 0 1 1 28 16 M 16 4 L 16 8 M 16 24 L 16 28 M 4 16 L 8 16 M 24 16 L 28 16 M 16 16 L 20 10 L 16 13 L 12 10 Z", col, 2.0, opacity=0.85, transform=tr)

            elif motif == "paperclip":
                add_path("M 12 24 L 12 8 C 12 4 18 4 18 8 L 18 25 C 18 30 9 30 9 25 L 9 10 C 9 7 14 7 14 10 L 14 21", col, 2.0, opacity=0.85, transform=tr)

            elif motif == "spring":
                add_path("M 4 22 C 4 12 12 12 12 18 C 12 24 20 24 20 18 C 20 12 28 12 28 18 C 28 24 36 24 36 18", col, 2.2, opacity=0.85, transform=tr)

            elif motif == "gem":
                add_path("M 8 8 L 24 8 L 30 15 L 16 28 L 2 15 Z M 2 15 L 30 15 M 8 8 L 16 15 L 24 8 M 16 15 L 16 28", col, 2.0, opacity=0.85, transform=tr)

            elif motif == "dots":
                add_path(
                    "M 14 4 a 1.8 1.8 0 1 0 0.1 0 Z M 9 11 a 1.8 1.8 0 1 0 0.1 0 Z M 19 11 a 1.8 1.8 0 1 0 0.1 0 Z "
                    "M 4 18 a 1.8 1.8 0 1 0 0.1 0 Z M 14 18 a 1.8 1.8 0 1 0 0.1 0 Z M 24 18 a 1.8 1.8 0 1 0 0.1 0 Z",
                    col, 2.0, fill=col, opacity=0.85, transform=tr
                )

            elif motif == "star":
                add_path("M 16 2 C 16 9 23 16 30 16 C 23 16 16 23 16 30 C 16 23 9 16 2 16 C 9 16 16 9 16 2 Z", col, 2.0, opacity=0.85, transform=tr)

            elif motif == "cross":
                add_path("M 16 6 L 16 26 M 6 16 L 26 16", col, 4.0, opacity=0.85, transform=tr)

            elif motif == "double_arch":
                add_path("M 5 29 L 5 13 C 5 6 15 6 15 13 L 15 29 M 15 29 L 15 13 C 15 6 25 6 25 13 L 25 29", col, 2.0, opacity=0.85, transform=tr)

    # 4. ADDITIONAL EXTRA CURVED SQUIGGLES & SCRIBBLES TO CLUTTER
    # Add 25 extra playful curved scribbles and loops between cells
    extra_squiggles = [
        ("M 500 500 C 550 420, 620 480, 580 560 C 540 640, 650 680, 720 600", colors["sage"], 4.5, 0.7),
        ("M 1200 450 C 1250 380, 1350 420, 1300 500 C 1250 580, 1400 620, 1450 520", colors["yellow"], 4.5, 0.75),
        ("M 1800 550 C 1850 480, 1950 520, 1900 600 C 1850 680, 2000 700, 2050 600", colors["charcoal"], 4.5, 0.65),
        ("M 350 1000 C 420 920, 500 980, 460 1060 C 420 1140, 540 1180, 600 1080", colors["coral"], 4.5, 0.7),
        ("M 1450 900 C 1520 820, 1600 880, 1560 960 C 1520 1040, 1640 1080, 1700 980", colors["sage"], 4.5, 0.7),
        ("M 600 1450 C 660 1380, 750 1420, 700 1500 C 650 1580, 780 1620, 840 1520", colors["yellow"], 4.5, 0.75),
        ("M 1600 1450 C 1660 1380, 1750 1420, 1700 1500 C 1650 1580, 1780 1620, 1840 1520", colors["charcoal"], 4.5, 0.65),
        ("M 750 1950 C 820 1880, 900 1920, 860 2000 C 820 2080, 950 2120, 1000 2020", colors["sage"], 4.5, 0.7),
        ("M 1400 1950 C 1460 1880, 1550 1920, 1500 2000 C 1450 2080, 1580 2120, 1640 2020", colors["coral"], 4.5, 0.7),
    ]
    for d, stroke, w, op in extra_squiggles:
        add_path(d, stroke, w, opacity=op)

    svg_content = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">
  <rect width="100%" height="100%" fill="#fcfbf7"/>
  {''.join(elements)}
</svg>'''

    return svg_content

def main():
    print("Generating dense doodle SVG...")
    svg_data = build_doodle_svg()
    
    os.makedirs("frontend/public", exist_ok=True)
    svg_path = "frontend/public/doodle-bg.svg"
    with open(svg_path, "w", encoding="utf-8") as f:
        f.write(svg_data)
    print(f"Saved SVG to {svg_path}")

    png_path = "frontend/public/doodle-bg.png"
    print(f"Rendering high-res PNG to {png_path}...")
    cairosvg.svg2png(
        bytestring=svg_data.encode("utf-8"),
        write_to=png_path,
        output_width=2400,
        output_height=2400
    )
    print(f"Successfully generated {png_path} (size: {os.path.getsize(png_path)} bytes)!")

if __name__ == "__main__":
    main()
