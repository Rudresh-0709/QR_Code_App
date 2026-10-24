"""Vector SVG export for multi-QR shape artwork."""

from __future__ import annotations

import base64
import io
import json
import math
from typing import Any
import cv2
import numpy as np
from PIL import Image

from .models import QRPlacement, ShapeQRConfig
from .qr import MiniQR


def generate_shape_qr_svg(
    silhouette_mask: np.ndarray,
    placements: list[QRPlacement],
    qr: MiniQR,
    config: ShapeQRConfig,
    *,
    functional_placement: Any = None,
    clearance_mask: np.ndarray | None = None,
    module_px: int = 4,
) -> str:
    """Generate a clean, scalable vector SVG representing the shape QR artwork.
    
    The SVG includes:
    1. Gradients matching the user's custom color configuration.
    2. Vector contour clip paths and antialiased alpha masks for the silhouette.
    3. Reusable <g id="qr-tile"> symbol with configurable module shapes and module spacing.
    4. Dedicated functional scannable QR overlay when active.
    """
    height, width = silhouette_mask.shape
    svg_lines: list[str] = []

    # SVG Header
    svg_lines.append(
        f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
        f'viewBox="0 0 {width} {height}" width="{width}" height="{height}">'
    )

    svg_lines.append('  <defs>')

    # 1. Gradient or Solid Color Definitions
    fill_attr = config.solid_color or config.foreground_color or "#000000"
    if config.gradient_enabled:
        angle_rad = math.radians(getattr(config, "gradient_angle", 90.0))
        # Map angle to bounding box coords (0% to 100%)
        x1 = round(50 - 50 * math.cos(angle_rad), 2)
        y1 = round(50 - 50 * math.sin(angle_rad), 2)
        x2 = round(50 + 50 * math.cos(angle_rad), 2)
        y2 = round(50 + 50 * math.sin(angle_rad), 2)

        svg_lines.append(
            f'    <linearGradient id="qr-gradient" x1="{x1}%" y1="{y1}%" x2="{x2}%" y2="{y2}%">'
        )

        stops_json = getattr(config, "gradient_stops_json", None)
        stops_loaded = False
        if stops_json:
            try:
                parsed_stops = json.loads(stops_json)
                if isinstance(parsed_stops, list) and len(parsed_stops) >= 2:
                    for stop in parsed_stops:
                        off = round(float(stop.get("offset", 0.0)) * 100, 2)
                        col = stop.get("color", "#000000")
                        svg_lines.append(f'      <stop offset="{off}%" stop-color="{col}" />')
                    stops_loaded = True
            except Exception:
                stops_loaded = False

        if not stops_loaded:
            c_start = config.gradient_colors[0] if len(config.gradient_colors) > 0 else "#A71550"
            c_end = config.gradient_colors[1] if len(config.gradient_colors) > 1 else "#145A3A"
            svg_lines.append(f'      <stop offset="0%" stop-color="{c_start}" />')
            svg_lines.append(f'      <stop offset="100%" stop-color="{c_end}" />')

        svg_lines.append('    </linearGradient>')
        fill_attr = "url(#qr-gradient)"

    # 2. Vector Silhouette ClipPath from mask contours
    try:
        bin_mask = (silhouette_mask > 0).astype(np.uint8) * 255
        contours, _ = cv2.findContours(bin_mask, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE)
        path_segments: list[str] = []
        for cnt in contours:
            if len(cnt) < 3:
                continue
            pts = cnt.reshape(-1, 2)
            seg = f"M {pts[0][0]} {pts[0][1]} " + " ".join(f"L {p[0]} {p[1]}" for p in pts[1:]) + " Z"
            path_segments.append(seg)
        if path_segments:
            svg_lines.append('    <clipPath id="silhouette-clip" clipPathUnits="userSpaceOnUse">')
            svg_lines.append(f'      <path d="{" ".join(path_segments)}" fill-rule="evenodd" />')
            svg_lines.append('    </clipPath>')
    except Exception:
        pass

    # 3. Antialiased Alpha Mask for pixel-perfect edge smoothing
    try:
        mask_u8 = silhouette_mask.astype(np.uint8) if silhouette_mask.dtype != np.uint8 else silhouette_mask
        mask_pil = Image.fromarray(mask_u8, mode="L")
        buf = io.BytesIO()
        mask_pil.save(buf, format="PNG")
        mask_b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        svg_lines.append(
            f'    <mask id="silhouette-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="{width}" height="{height}">'
        )
        svg_lines.append(
            f'      <image href="data:image/png;base64,{mask_b64}" x="0" y="0" width="{width}" height="{height}" />'
        )
        svg_lines.append('    </mask>')
    except Exception:
        pass

    # 4. QR Tile Vector Symbol Definition
    matrix = qr.matrix  # Shape (symbol_modules, symbol_modules)
    sym_size = qr.symbol_modules
    tile_px = sym_size * module_px
    unit = module_px
    gap = getattr(config, "module_spacing_px", 0.0) or 0.0
    inset = max(0.0, min(unit * 0.45, gap / 2.0)) if gap > 0 else 0.0

    b_style = getattr(config, "body_style", "rounded") or "rounded"
    b_rounding = getattr(config, "body_rounding", 0.24) or 0.24
    ef_style = getattr(config, "eye_frame_style", "rounded") or "rounded"
    eb_style = getattr(config, "eye_ball_style", "rounded") or "rounded"

    finder_origins = [
        (0, 0),
        (0, sym_size - 7),
        (sym_size - 7, 0),
    ]

    def in_finder(r: int, c: int) -> bool:
        for fr, fc in finder_origins:
            if fr <= r < fr + 7 and fc <= c < fc + 7:
                return True
        return False

    svg_lines.append(f'    <g id="qr-tile" width="{tile_px}" height="{tile_px}">')

    # Draw body data modules
    for r in range(sym_size):
        for c in range(sym_size):
            if matrix[r, c] and not in_finder(r, c):
                x0 = c * unit + inset
                y0 = r * unit + inset
                w = max(0.5, unit - 2 * inset)
                h = max(0.5, unit - 2 * inset)
                cx = x0 + w / 2.0
                cy = y0 + h / 2.0

                if b_style == "dots":
                    rad = max(0.25, min(w, h) / 2.0)
                    svg_lines.append(f'      <circle cx="{cx:.2f}" cy="{cy:.2f}" r="{rad:.2f}" />')
                elif b_style == "diamond":
                    pts = f"{cx:.2f},{y0:.2f} {x0+w:.2f},{cy:.2f} {cx:.2f},{y0+h:.2f} {x0:.2f},{cy:.2f}"
                    svg_lines.append(f'      <polygon points="{pts}" />')
                elif b_style in ("rounded", "soft_dots", "soft_rounded", "extra_rounded"):
                    mult = 0.40 if b_style == "extra_rounded" else (0.15 if b_style == "soft_rounded" else (0.45 if b_style == "soft_dots" else b_rounding * 0.5))
                    rx = round(max(0.5, unit * mult), 2)
                    svg_lines.append(f'      <rect x="{x0:.2f}" y="{y0:.2f}" width="{w:.2f}" height="{h:.2f}" rx="{rx}" ry="{rx}" />')
                else:  # square default
                    svg_lines.append(f'      <rect x="{x0:.2f}" y="{y0:.2f}" width="{w:.2f}" height="{h:.2f}" />')

    # Draw 3 Finder Patterns (Frame + Center Eyeball)
    for fr, fc in finder_origins:
        fx = fc * unit
        fy = fr * unit
        fw = 7 * unit

        # Outer Frame (7x7 with 5x5 cutout)
        if ef_style == "circle":
            # Outer circle
            svg_lines.append(f'      <circle cx="{fx + 3.5*unit:.2f}" cy="{fy + 3.5*unit:.2f}" r="{3.5*unit:.2f}" />')
            svg_lines.append(f'      <circle cx="{fx + 3.5*unit:.2f}" cy="{fy + 3.5*unit:.2f}" r="{2.5*unit:.2f}" fill="#FFFFFF" />')
        elif ef_style in ("rounded", "soft_square"):
            r_out = round(max(1.0, unit * 1.5), 2)
            r_in = round(max(0.5, unit * 0.8), 2)
            # Outer frame
            svg_lines.append(f'      <rect x="{fx}" y="{fy}" width="{fw}" height="{fw}" rx="{r_out}" ry="{r_out}" />')
            # Inner cutout (drawn in white / mask hole)
            svg_lines.append(f'      <rect x="{fx + unit}" y="{fy + unit}" width="{5*unit}" height="{5*unit}" rx="{r_in}" ry="{r_in}" fill="#FFFFFF" />')
        else:  # square
            svg_lines.append(f'      <rect x="{fx}" y="{fy}" width="{fw}" height="{fw}" />')
            svg_lines.append(f'      <rect x="{fx + unit}" y="{fy + unit}" width="{5*unit}" height="{5*unit}" fill="#FFFFFF" />')

        # Inner Eyeball (3x3 center)
        bx = fx + 2 * unit
        by = fy + 2 * unit
        bw = 3 * unit
        bcx = bx + 1.5 * unit
        bcy = by + 1.5 * unit

        if eb_style in ("circle", "organic"):
            svg_lines.append(f'      <circle cx="{bcx:.2f}" cy="{bcy:.2f}" r="{1.5*unit:.2f}" />')
        elif eb_style in ("diamond", "rounded_diamond"):
            d = 1.5 * unit
            svg_lines.append(f'      <polygon points="{bcx:.2f},{by} {bx+bw},{bcy:.2f} {bcx:.2f},{by+bw} {bx},{bcy:.2f}" />')
        elif eb_style in ("rounded", "soft_circle"):
            r_b = round(max(1.0, unit * 0.8), 2)
            svg_lines.append(f'      <rect x="{bx}" y="{by}" width="{bw}" height="{bw}" rx="{r_b}" ry="{r_b}" />')
        else:  # square
            svg_lines.append(f'      <rect x="{bx}" y="{by}" width="{bw}" height="{bw}" />')

    svg_lines.append('    </g>')
    svg_lines.append('  </defs>')

    # 5. Background Rect if not transparent
    if not config.transparent_background:
        bg_col = config.background_color or "#FFFFFF"
        svg_lines.append(f'  <rect x="0" y="0" width="{width}" height="{height}" fill="{bg_col}" />')

    # 6. Tiled Repeated QR Pattern clipped to silhouette
    mask_ref = ' mask="url(#silhouette-mask)"' if "id=\"silhouette-mask\"" in "\n".join(svg_lines) else ''
    clip_ref = ' clip-path="url(#silhouette-clip)"' if "id=\"silhouette-clip\"" in "\n".join(svg_lines) else ''

    svg_lines.append(f'  <g{clip_ref}{mask_ref} fill="{fill_attr}">')
    for p in placements:
        # Check clearance mask
        if clearance_mask is not None:
            cx_check = max(0, min(width - 1, p.x + p.size_px // 2))
            cy_check = max(0, min(height - 1, p.y + p.size_px // 2))
            if clearance_mask[cy_check, cx_check]:
                continue
        svg_lines.append(f'    <use href="#qr-tile" x="{p.x}" y="{p.y}" />')
    svg_lines.append('  </g>')

    # 7. Dedicated Functional QR overlay (if present)
    if functional_placement is not None:
        fp = functional_placement
        fp_x = getattr(fp, "x", fp.get("x") if isinstance(fp, dict) else 0)
        fp_y = getattr(fp, "y", fp.get("y") if isinstance(fp, dict) else 0)
        fp_size = getattr(fp, "size_px", fp.get("size_px") if isinstance(fp, dict) else 0)
        fp_mod = getattr(fp, "module_px", fp.get("module_px") if isinstance(fp, dict) else 3)
        fp_quiet = getattr(fp, "quiet_zone_modules", fp.get("quiet_zone_modules") if isinstance(fp, dict) else 2)

        # Functional QR card background for high optical contrast
        bg_card_col = config.background_color or "#FFFFFF"
        fg_card_col = config.foreground_color or "#000000"
        if config.gradient_enabled:
            fg_card_col = config.gradient_colors[0]

        svg_lines.append(f'  <g id="functional-qr" transform="translate({fp_x}, {fp_y})">')
        svg_lines.append(f'    <rect width="{fp_size}" height="{fp_size}" fill="{bg_card_col}" rx="4" />')
        svg_lines.append(f'    <g fill="{fg_card_col}">')

        # Draw functional QR modules with quiet zone
        mat = qr.matrix
        sym = qr.symbol_modules
        f_gap = getattr(config, "module_spacing_px", 0.0) or 0.0
        f_inset = max(0.0, min(fp_mod * 0.45, f_gap / 2.0)) if f_gap > 0 else 0.0

        for r in range(sym):
            for c in range(sym):
                if mat[r, c]:
                    mx = (c + fp_quiet) * fp_mod + f_inset
                    my = (r + fp_quiet) * fp_mod + f_inset
                    mw = max(0.5, fp_mod - 2 * f_inset)
                    mh = max(0.5, fp_mod - 2 * f_inset)
                    svg_lines.append(f'      <rect x="{mx:.2f}" y="{my:.2f}" width="{mw:.2f}" height="{mh:.2f}" />')

        svg_lines.append('    </g>')
        svg_lines.append('  </g>')

    svg_lines.append('</svg>')
    return '\n'.join(svg_lines)
