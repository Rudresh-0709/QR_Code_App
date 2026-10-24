"""Center-Logo QR code generation engine.

Implements two distinct visual treatments matching the brand reference:
1. Badge Center-Logo Style (Starbucks reference):
   - Deliberately centered badge composition with aspect-preserving logo fit
   - Transparent padding trimming so logo artwork centers cleanly
   - Snug shape-matched exclusion mask (circular exclusion for circular badges,
     avoiding unnecessary empty square cavities around the halo)
   - Brand-matched finder eyes (e.g. Starbucks green outer frame, black/green inner pupil)
   - Choice of container shape: circle, rounded_rect, square, or raw (no clipping)
   - Functional module protection: timing, alignment, format, version patterns are never cleared
2. Artistic Micro-Dots Style (Google reference):
   - Fine micro-dot modules (circular dots with breathing space)
   - Two-tone concentric circle eyes ("bulls-eye" target rings with outer frame color & inner pupil color)
   - Silhouette preservation & negative space integration: data dots show through transparent openings
   - Independent artwork scale and dot diameter controls
   - Configurable validated QR version/density for short payloads without modifying content
   - Reed-Solomon budget accounting and bounded auto-tuning
   - Genuine vector SVG generation
"""

from __future__ import annotations

import base64
import io
import math
from typing import Optional, Tuple, List, Dict, Any
import numpy as np
import segno
from PIL import Image, ImageColor, ImageDraw, ImageFilter, ImageOps

from app.engine.cta_frame import render_cta_frame
from app.engine.qr_matrix import get_reserved_pattern_mask
from app.engine.verify import verify_qr_image, VerificationResult


QUIET_ZONE_MODULES = 4


def _hex_to_rgb(hex_code: Optional[str], default: Tuple[int, int, int] = (0, 0, 0)) -> Tuple[int, int, int]:
    if not hex_code:
        return default
    try:
        rgb = ImageColor.getrgb(hex_code)
        return int(rgb[0]), int(rgb[1]), int(rgb[2])
    except Exception:
        return default


def _rgb_to_hex(rgb: Tuple[int, int, int]) -> str:
    return f"#{rgb[0]:02x}{rgb[1]:02x}{rgb[2]:02x}"


def _trim_transparent_padding(image: Image.Image) -> Image.Image:
    """Trim transparent or nearly transparent borders around an image."""
    rgba = image.convert("RGBA")
    alpha = rgba.split()[3]
    bbox = alpha.getbbox()
    if bbox and bbox != (0, 0, rgba.width, rgba.height):
        return rgba.crop(bbox)
    return rgba


def _fit_image(
    image: Image.Image,
    target_w: int,
    target_h: int,
    fit_mode: str = "contain",
) -> Image.Image:
    """Fit image into target dimensions while strictly preserving aspect ratio."""
    orig_w, orig_h = image.size
    if orig_w <= 0 or orig_h <= 0 or target_w <= 0 or target_h <= 0:
        return image

    if fit_mode == "crop":
        scale = max(target_w / orig_w, target_h / orig_h)
        scaled_w = max(1, int(round(orig_w * scale)))
        scaled_h = max(1, int(round(orig_h * scale)))
        resized = image.resize((scaled_w, scaled_h), Image.Resampling.LANCZOS)
        # Center-crop
        left = (scaled_w - target_w) // 2
        top = (scaled_h - target_h) // 2
        return resized.crop((left, top, left + target_w, top + target_h))
    else:  # contain (default)
        scale = min(target_w / orig_w, target_h / orig_h)
        scaled_w = max(1, int(round(orig_w * scale)))
        scaled_h = max(1, int(round(orig_h * scale)))
        return image.resize((scaled_w, scaled_h), Image.Resampling.LANCZOS)


def _draw_eye_pattern(
    draw: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    module_px: int,
    frame_style: str = "square",
    ball_style: str = "square",
    frame_color: Tuple[int, int, int] = (0, 0, 0),
    ball_color: Tuple[int, int, int] = (0, 0, 0),
    bg_color: Tuple[int, int, int] = (255, 255, 255),
    is_concentric_bullseye: bool = False,
) -> None:
    """Draw a 7x7 module finder pattern with custom geometry and colors."""
    outer_box = (x0, y0, x0 + 7 * module_px - 1, y0 + 7 * module_px - 1)
    inner_quiet_box = (
        x0 + module_px,
        y0 + module_px,
        x0 + 6 * module_px - 1,
        y0 + 6 * module_px - 1,
    )
    ball_box = (
        x0 + 2 * module_px,
        y0 + 2 * module_px,
        x0 + 5 * module_px - 1,
        y0 + 5 * module_px - 1,
    )

    if is_concentric_bullseye or frame_style in ("concentric_circle", "bullseye", "thick_circular"):
        # Reference Style 2: Two-tone concentric circle target rings
        draw.ellipse(outer_box, fill=frame_color)
        draw.ellipse(inner_quiet_box, fill=bg_color)
        draw.ellipse(ball_box, fill=ball_color)
        return

    # Frame styles
    if frame_style in ("dots", "dot_matrix"):
        dot_rad = max(1.0, (module_px * 0.88) / 2.0)
        for dr in range(7):
            for dc in range(7):
                if dr == 0 or dr == 6 or dc == 0 or dc == 6:
                    mcx = x0 + (dc + 0.5) * module_px
                    mcy = y0 + (dr + 0.5) * module_px
                    draw.ellipse([mcx - dot_rad, mcy - dot_rad, mcx + dot_rad, mcy + dot_rad], fill=frame_color)
    elif frame_style == "circle":
        draw.ellipse(outer_box, fill=frame_color)
        draw.ellipse(inner_quiet_box, fill=bg_color)
    elif frame_style == "rounded":
        r_out = max(2, round(module_px * 1.6))
        r_in = max(1, round(module_px * 0.9))
        draw.rounded_rectangle(outer_box, radius=r_out, fill=frame_color)
        draw.rounded_rectangle(inner_quiet_box, radius=r_in, fill=bg_color)
    elif frame_style == "soft_square":
        r_out = max(1, round(module_px * 0.7))
        r_in = max(1, round(module_px * 0.35))
        draw.rounded_rectangle(outer_box, radius=r_out, fill=frame_color)
        draw.rounded_rectangle(inner_quiet_box, radius=r_in, fill=bg_color)
    elif frame_style == "octagon":
        cut_out = max(1, round(module_px * 1.5))
        cut_in = max(1, round(module_px * 0.9))
        oct_out = [
            (x0 + cut_out, y0),
            (x0 + 7 * module_px - 1 - cut_out, y0),
            (x0 + 7 * module_px - 1, y0 + cut_out),
            (x0 + 7 * module_px - 1, y0 + 7 * module_px - 1 - cut_out),
            (x0 + 7 * module_px - 1 - cut_out, y0 + 7 * module_px - 1),
            (x0 + cut_out, y0 + 7 * module_px - 1),
            (x0, y0 + 7 * module_px - 1 - cut_out),
            (x0, y0 + cut_out),
        ]
        oct_in = [
            (x0 + module_px + cut_in, y0 + module_px),
            (x0 + 6 * module_px - 1 - cut_in, y0 + module_px),
            (x0 + 6 * module_px - 1, y0 + module_px + cut_in),
            (x0 + 6 * module_px - 1, y0 + 6 * module_px - 1 - cut_in),
            (x0 + 6 * module_px - 1 - cut_in, y0 + 6 * module_px - 1),
            (x0 + module_px + cut_in, y0 + 6 * module_px - 1),
            (x0 + module_px, y0 + 6 * module_px - 1 - cut_in),
            (x0 + module_px, y0 + module_px + cut_in),
        ]
        draw.polygon(oct_out, fill=frame_color)
        draw.polygon(oct_in, fill=bg_color)
    else:  # square default
        draw.rectangle(outer_box, fill=frame_color)
        draw.rectangle(inner_quiet_box, fill=bg_color)

    # Ball styles
    if ball_style in ("dots", "dot_matrix"):
        dot_rad = max(1.0, (module_px * 0.88) / 2.0)
        for dr in range(3):
            for dc in range(3):
                mcx = x0 + (2 + dc + 0.5) * module_px
                mcy = y0 + (2 + dr + 0.5) * module_px
                draw.ellipse([mcx - dot_rad, mcy - dot_rad, mcx + dot_rad, mcy + dot_rad], fill=ball_color)
    elif ball_style == "circle":
        draw.ellipse(ball_box, fill=ball_color)
    elif ball_style == "rounded":
        r = max(2, round(module_px * 0.9))
        draw.rounded_rectangle(ball_box, radius=r, fill=ball_color)
    elif ball_style in ("diamond", "rounded_diamond"):
        cx = x0 + 3.5 * module_px
        cy = y0 + 3.5 * module_px
        d = 1.5 * module_px
        draw.polygon([(cx, cy - d), (cx + d, cy), (cx, cy + d), (cx - d, cy)], fill=ball_color)
    elif ball_style == "hexagon":
        w = 3 * module_px
        hex_pts = [
            (ball_box[0] + w * 0.25, ball_box[1]),
            (ball_box[0] + w * 0.75, ball_box[1]),
            (ball_box[2], ball_box[1] + w * 0.5),
            (ball_box[0] + w * 0.75, ball_box[3]),
            (ball_box[0] + w * 0.25, ball_box[3]),
            (ball_box[0], ball_box[1] + w * 0.5),
        ]
        draw.polygon(hex_pts, fill=ball_color)
    else:  # square default
        draw.rectangle(ball_box, fill=ball_color)


def _draw_body_module(
    draw: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    module_px: int,
    style: str,
    color: Tuple[int, int, int],
    module_scale: float = 1.0,
    has_top: bool = False,
    has_bottom: bool = False,
    has_left: bool = False,
    has_right: bool = False,
) -> None:
    """Draw a single QR body module with specific shape and scale."""
    scaled_px = max(2.0, module_px * module_scale)
    inset = (module_px - scaled_px) / 2.0
    bx0 = x0 + inset
    by0 = y0 + inset
    bx1 = x0 + module_px - 1 - inset
    by1 = y0 + module_px - 1 - inset
    box = (bx0, by0, bx1, by1)
    cx = (bx0 + bx1) / 2.0
    cy = (by0 + by1) / 2.0

    if style in ("dots", "micro_dots") or (module_scale < 0.90 and style == "dots"):
        draw.ellipse(box, fill=color)
    elif style == "rounded":
        r = max(1, round(scaled_px * 0.28))
        draw.rounded_rectangle(box, radius=r, fill=color)
    elif style == "soft_dots":
        r = max(1, round(scaled_px * 0.44))
        draw.rounded_rectangle(box, radius=r, fill=color)
    elif style == "diamond":
        draw.polygon([(cx, by0), (bx1, cy), (cx, by1), (bx0, cy)], fill=color)
    elif style == "classy":
        ch = max(1, round(scaled_px * 0.35))
        poly = [
            (bx0 + ch, by0),
            (bx1, by0),
            (bx1, by1 - ch),
            (bx1 - ch, by1),
            (bx0, by1),
            (bx0, by0 + ch),
        ]
        draw.polygon(poly, fill=color)
    elif style == "classy_rounded":
        r = max(1, round(scaled_px * 0.38))
        draw.rounded_rectangle(box, radius=r, fill=color)
    elif style == "vertical_bars":
        # Capsule bar elongated vertically
        r = max(1, round((bx1 - bx0) / 2.0))
        y_top = y0 if has_top else by0
        y_bot = y0 + module_px - 1 if has_bottom else by1
        draw.rounded_rectangle((bx0, y_top, bx1, y_bot), radius=r, fill=color)
    elif style == "horizontal_bars":
        # Capsule bar elongated horizontally
        r = max(1, round((by1 - by0) / 2.0))
        x_left = x0 if has_left else bx0
        x_right = x0 + module_px - 1 if has_right else bx1
        draw.rounded_rectangle((x_left, by0, x_right, by1), radius=r, fill=color)
    elif style == "connected":
        # Bridged rounded module
        r = max(1, round(scaled_px * 0.22))
        draw.rounded_rectangle(box, radius=r, fill=color)
        # Draw bridges if neighbors present
        if has_top:
            draw.rectangle((bx0, y0, bx1, by0), fill=color)
        if has_bottom:
            draw.rectangle((bx0, by1, bx1, y0 + module_px - 1), fill=color)
        if has_left:
            draw.rectangle((x0, by0, bx0, by1), fill=color)
        if has_right:
            draw.rectangle((bx1, by0, x0 + module_px - 1, by1), fill=color)
    elif style in ("organic", "mosaic"):
        r = max(1, round(scaled_px * 0.35))
        draw.rounded_rectangle(box, radius=r, fill=color)
    else:  # square default
        draw.rectangle(box, fill=color)


def _compute_module_color(
    r: int,
    c: int,
    total_modules: int,
    fg_rgb: Tuple[int, int, int],
    gradient_enabled: bool,
    gradient_colors: Tuple[str, str],
    gradient_type: str = "vertical",
    gradient_angle: float = 90.0,
    gradient_stops: Optional[List[Dict[str, Any]]] = None,
) -> Tuple[int, int, int]:
    """Compute module color supporting linear, radial, and multi-stop gradients."""
    if not gradient_enabled:
        return fg_rgb

    # Normalized coordinates 0.0 to 1.0
    u = float(c) / max(1.0, float(total_modules - 1))
    v = float(r) / max(1.0, float(total_modules - 1))

    if gradient_type == "horizontal":
        t = u
    elif gradient_type == "vertical":
        t = v
    elif gradient_type == "diagonal":
        t = (u + v) / 2.0
    elif gradient_type == "radial":
        du = u - 0.5
        dv = v - 0.5
        t = min(1.0, math.sqrt(du * du + dv * dv) * 1.414)
    else:  # linear with angle
        rad = math.radians(gradient_angle)
        # Project (u - 0.5, v - 0.5) along angle vector
        cos_a = math.cos(rad)
        sin_a = math.sin(rad)
        proj = (u - 0.5) * cos_a + (v - 0.5) * sin_a
        t = max(0.0, min(1.0, proj + 0.5))

    # Multi-stop interpolation if available
    if gradient_stops and len(gradient_stops) >= 2:
        stops_sorted = sorted(gradient_stops, key=lambda s: float(s.get("offset", 0.0)))
        if t <= stops_sorted[0].get("offset", 0.0):
            return _hex_to_rgb(stops_sorted[0].get("color", "#000000"))
        if t >= stops_sorted[-1].get("offset", 1.0):
            return _hex_to_rgb(stops_sorted[-1].get("color", "#000000"))
        for i in range(len(stops_sorted) - 1):
            s0 = stops_sorted[i]
            s1 = stops_sorted[i + 1]
            o0 = float(s0.get("offset", 0.0))
            o1 = float(s1.get("offset", 1.0))
            if o0 <= t <= o1:
                local_t = (t - o0) / max(1e-5, (o1 - o0))
                c0 = _hex_to_rgb(s0.get("color", "#000000"))
                c1 = _hex_to_rgb(s1.get("color", "#000000"))
                return (
                    int(c0[0] * (1.0 - local_t) + c1[0] * local_t),
                    int(c0[1] * (1.0 - local_t) + c1[1] * local_t),
                    int(c0[2] * (1.0 - local_t) + c1[2] * local_t),
                )

    grad_start = _hex_to_rgb(gradient_colors[0], fg_rgb)
    grad_end = _hex_to_rgb(gradient_colors[1], fg_rgb)
    return (
        int(grad_start[0] * (1.0 - t) + grad_end[0] * t),
        int(grad_start[1] * (1.0 - t) + grad_end[1] * t),
        int(grad_start[2] * (1.0 - t) + grad_end[2] * t),
    )


def generate_center_logo_svg(
    matrix: np.ndarray,
    reserved_mask: np.ndarray,
    excluded_mask: np.ndarray,
    symbol_modules: int,
    module_px: int,
    quiet_zone: int,
    body_style: str,
    module_scale: float,
    fg_rgb: Tuple[int, int, int],
    bg_rgb: Tuple[int, int, int],
    frame_rgb: Tuple[int, int, int],
    ball_rgb: Tuple[int, int, int],
    eye_frame_style: str,
    eye_ball_style: str,
    is_concentric_bullseye: bool,
    logo_rgba: Optional[Image.Image] = None,
    is_watermark: bool = False,
    logo_size_ratio: float = 0.22,
    badge_shape: str = "circle",
    badge_box: Optional[Tuple[int, int, int, int]] = None,
    logo_border_color: Optional[str] = None,
    logo_border_width_px: int = 0,
    cta_text: Optional[str] = None,
    cta_frame_style: str = "none",
    cta_text_color: str = "#FFFFFF",
    cta_frame_bg_color: str = "#000000",
    transparent_bg: bool = False,
) -> str:
    """Generate genuine, scalable vector SVG for the QR code and embedded logo."""
    total_modules = symbol_modules + 2 * quiet_zone
    base_dim = total_modules * module_px
    canvas_w = base_dim
    canvas_h = base_dim

    extra_bottom = 0
    if cta_frame_style == "bottom_badge" and cta_text:
        extra_bottom = max(60, int(base_dim * 0.16))
        canvas_h += extra_bottom

    svg_parts: List[str] = []
    svg_parts.append(
        f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
        f'viewBox="0 0 {canvas_w} {canvas_h}" width="{canvas_w}" height="{canvas_h}">'
    )

    # Canvas Background
    bg_hex = _rgb_to_hex(bg_rgb)
    if not transparent_bg:
        svg_parts.append(f'<rect width="{canvas_w}" height="{canvas_h}" fill="{bg_hex}"/>')

    # Finder Eyes (3 locations)
    eye_coords = [
        (quiet_zone, quiet_zone),
        (quiet_zone, quiet_zone + symbol_modules - 7),
        (quiet_zone + symbol_modules - 7, quiet_zone),
    ]
    frame_hex = _rgb_to_hex(frame_rgb)
    ball_hex = _rgb_to_hex(ball_rgb)

    for er, ec in eye_coords:
        ex = ec * module_px
        ey = er * module_px
        ew = 7 * module_px
        if is_concentric_bullseye or eye_frame_style in ("concentric_circle", "bullseye", "thick_circular"):
            # Target concentric rings
            cx = ex + ew / 2.0
            cy = ey + ew / 2.0
            r_out = ew / 2.0
            r_mid = 5 * module_px / 2.0
            r_in = 3 * module_px / 2.0
            svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r_out:.1f}" fill="{frame_hex}"/>')
            svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r_mid:.1f}" fill="{bg_hex}"/>')
            svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r_in:.1f}" fill="{ball_hex}"/>')
        elif eye_frame_style in ("dots", "dot_matrix"):
            dot_r = max(1.0, (module_px * 0.88) / 2.0)
            for dr in range(7):
                for dc in range(7):
                    if dr == 0 or dr == 6 or dc == 0 or dc == 6:
                        mcx = ex + (dc + 0.5) * module_px
                        mcy = ey + (dr + 0.5) * module_px
                        svg_parts.append(f'<circle cx="{mcx:.1f}" cy="{mcy:.1f}" r="{dot_r:.1f}" fill="{frame_hex}"/>')
            if eye_ball_style in ("dots", "dot_matrix"):
                for dr in range(3):
                    for dc in range(3):
                        mcx = ex + (2 + dc + 0.5) * module_px
                        mcy = ey + (2 + dr + 0.5) * module_px
                        svg_parts.append(f'<circle cx="{mcx:.1f}" cy="{mcy:.1f}" r="{dot_r:.1f}" fill="{ball_hex}"/>')
            elif eye_ball_style == "circle":
                cx = ex + ew / 2.0
                cy = ey + ew / 2.0
                r_in = 3 * module_px / 2.0
                svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r_in:.1f}" fill="{ball_hex}"/>')
            else:
                bx = ex + 2 * module_px
                by = ey + 2 * module_px
                bw = 3 * module_px
                svg_parts.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bw}" fill="{ball_hex}"/>')
        elif eye_frame_style == "circle":
            cx = ex + ew / 2.0
            cy = ey + ew / 2.0
            r_out = ew / 2.0
            r_mid = 5 * module_px / 2.0
            r_in = 3 * module_px / 2.0
            svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r_out:.1f}" fill="{frame_hex}"/>')
            svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r_mid:.1f}" fill="{bg_hex}"/>')
            if eye_ball_style == "square":
                bx = ex + 2 * module_px
                by = ey + 2 * module_px
                bw = 3 * module_px
                svg_parts.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bw}" fill="{ball_hex}"/>')
            else:
                svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r_in:.1f}" fill="{ball_hex}"/>')
        else:  # square default (Starbucks reference)
            svg_parts.append(f'<rect x="{ex}" y="{ey}" width="{ew}" height="{ew}" fill="{frame_hex}"/>')
            svg_parts.append(f'<rect x="{ex + module_px}" y="{ey + module_px}" width="{5 * module_px}" height="{5 * module_px}" fill="{bg_hex}"/>')
            bx = ex + 2 * module_px
            by = ey + 2 * module_px
            bw = 3 * module_px
            if eye_ball_style == "circle":
                cx = bx + bw / 2.0
                cy = by + bw / 2.0
                svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{bw / 2.0:.1f}" fill="{ball_hex}"/>')
            else:
                svg_parts.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bw}" fill="{ball_hex}"/>')

    # Body Data Modules
    fg_hex = _rgb_to_hex(fg_rgb)
    for r in range(symbol_modules):
        for c in range(symbol_modules):
            # Skip finders
            if (r < 8 and c < 8) or (r < 8 and c >= symbol_modules - 8) or (r >= symbol_modules - 8 and c < 8):
                continue
            # Skip excluded dead zone
            if excluded_mask[r, c]:
                continue
            # Skip light modules
            if not matrix[r, c]:
                continue

            mx = (quiet_zone + c) * module_px
            my = (quiet_zone + r) * module_px
            scaled_px = max(2.0, module_px * module_scale)
            inset = (module_px - scaled_px) / 2.0
            bx = mx + inset
            by = my + inset

            cur_fg_hex = fg_hex
            if is_watermark and logo_rgba is not None:
                cx_px = mx + module_px / 2.0
                cy_px = my + module_px / 2.0
                lw, lh = logo_rgba.size
                lx = (canvas_w - lw) / 2.0
                ly = (base_dim - lh) / 2.0
                rx = int(cx_px - lx)
                ry = int(cy_px - ly)
                if 0 <= rx < lw and 0 <= ry < lh:
                    lp = logo_rgba.getpixel((rx, ry))
                    if len(lp) >= 4 and lp[3] > 40:
                        lum = 0.299 * lp[0] + 0.587 * lp[1] + 0.114 * lp[2]
                        if lum > 140:
                            f = 140.0 / lum
                            cur_fg_hex = _rgb_to_hex((int(lp[0] * f), int(lp[1] * f), int(lp[2] * f)))
                        else:
                            cur_fg_hex = _rgb_to_hex((lp[0], lp[1], lp[2]))

            if body_style in ("dots", "micro_dots"):
                cx = mx + module_px / 2.0
                cy = my + module_px / 2.0
                rad = scaled_px / 2.0
                svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{rad:.1f}" fill="{cur_fg_hex}"/>')
            elif body_style == "rounded":
                rad = max(1.0, scaled_px * 0.28)
                svg_parts.append(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{scaled_px:.1f}" height="{scaled_px:.1f}" rx="{rad:.1f}" fill="{cur_fg_hex}"/>')
            else:
                svg_parts.append(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{scaled_px:.1f}" height="{scaled_px:.1f}" fill="{cur_fg_hex}"/>')

    # Badge & Center Logo
    if badge_box is not None:
        bx0, by0, bx1, by1 = badge_box
        bw = bx1 - bx0
        bh = by1 - by0
        if badge_shape == "circle":
            cx = (bx0 + bx1) / 2.0
            cy = (by0 + by1) / 2.0
            rad = min(bw, bh) / 2.0
            svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{rad:.1f}" fill="{bg_hex}"/>')
            if logo_border_color and logo_border_width_px > 0:
                svg_parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{rad:.1f}" fill="none" stroke="{logo_border_color}" stroke-width="{logo_border_width_px}"/>')
        elif badge_shape == "rounded_rect":
            r_badge = max(4.0, bw * 0.22)
            svg_parts.append(f'<rect x="{bx0}" y="{by0}" width="{bw}" height="{bh}" rx="{r_badge:.1f}" fill="{bg_hex}"/>')
            if logo_border_color and logo_border_width_px > 0:
                svg_parts.append(f'<rect x="{bx0}" y="{by0}" width="{bw}" height="{bh}" rx="{r_badge:.1f}" fill="none" stroke="{logo_border_color}" stroke-width="{logo_border_width_px}"/>')
        elif badge_shape == "square":
            svg_parts.append(f'<rect x="{bx0}" y="{by0}" width="{bw}" height="{bh}" fill="{bg_hex}"/>')
            if logo_border_color and logo_border_width_px > 0:
                svg_parts.append(f'<rect x="{bx0}" y="{by0}" width="{bw}" height="{bh}" fill="none" stroke="{logo_border_color}" stroke-width="{logo_border_width_px}"/>')

    if logo_rgba is not None and (not is_watermark or (logo_size_ratio <= 0.35 and badge_shape != "raw")):
        buf = io.BytesIO()
        logo_rgba.save(buf, format="PNG")
        b64_logo = base64.b64encode(buf.getvalue()).decode("ascii")
        lw, lh = logo_rgba.size
        lx = (canvas_w - lw) / 2.0
        ly = (base_dim - lh) / 2.0
        svg_parts.append(
            f'<image xlink:href="data:image/png;base64,{b64_logo}" x="{lx:.1f}" y="{ly:.1f}" width="{lw}" height="{lh}" preserveAspectRatio="xMidYMid meet"/>'
        )

    # CTA Frame Banner in SVG
    if cta_frame_style == "bottom_badge" and cta_text:
        badge_h = extra_bottom - 20
        badge_w = min(canvas_w - 40, max(int(canvas_w * 0.65), 240))
        bx = (canvas_w - badge_w) / 2.0
        by = base_dim + 10
        bradius = badge_h / 2.0
        f_hex = cta_frame_bg_color or "#000000"
        t_hex = cta_text_color or "#FFFFFF"
        font_size = max(14, int(badge_h * 0.44))
        svg_parts.append(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{badge_w}" height="{badge_h}" rx="{bradius:.1f}" fill="{f_hex}"/>')
        svg_parts.append(
            f'<text x="{canvas_w / 2.0:.1f}" y="{by + badge_h / 2.0 + font_size * 0.35:.1f}" '
            f'fill="{t_hex}" font-family="Arial, Helvetica, sans-serif" font-weight="bold" '
            f'font-size="{font_size}" text-anchor="middle">{cta_text.upper()}</text>'
        )

    svg_parts.append("</svg>")
    return "\n".join(svg_parts)


def generate_center_logo_qr(
    payload: str,
    logo_image: Optional[Image.Image] = None,
    *,
    error_correction: str = "H",
    center_style: str = "badge",  # 'badge' (Starbucks) or 'watermark_dots' (Google)
    body_style: Optional[str] = None,
    eye_frame_style: Optional[str] = None,
    eye_ball_style: Optional[str] = None,
    module_scale: Optional[float] = None,
    foreground_color: str = "#000000",
    background_color: str = "#FFFFFF",
    eye_frame_color: Optional[str] = None,
    eye_ball_color: Optional[str] = None,
    gradient_enabled: bool = False,
    gradient_colors: Tuple[str, str] = ("#000000", "#000000"),
    gradient_type: str = "vertical",
    gradient_angle: float = 90.0,
    gradient_stops: Optional[List[Dict[str, Any]]] = None,
    logo_shape: str = "circle",  # 'circle', 'rounded_rect', 'square', 'raw'
    logo_size_ratio: float = 0.22,  # 0.15 to 0.35
    logo_padding_modules: float = 1.5,  # Quiet margin around logo
    logo_border_color: Optional[str] = None,
    logo_border_width_px: int = 0,
    trim_padding: bool = True,
    fit_mode: str = "contain",
    clip_artwork: bool = True,
    qr_version: Optional[int] = None,
    cta_frame_style: str = "none",
    cta_text: str = "SCAN ME",
    cta_text_color: str = "#FFFFFF",
    cta_frame_bg_color: str = "#000000",
    output_resolution: int = 1000,
    transparent_background: bool = False,
    verify_scannability: bool = True,
) -> Tuple[Image.Image, Dict[str, Any]]:
    """Generate a validated, scannable QR code matching Starbucks or Google references."""
    if not payload or not str(payload).strip():
        raise ValueError("Payload cannot be empty.")

    clean_payload = str(payload).strip()
    ecl = error_correction.upper() if error_correction and error_correction.upper() in ("H", "Q", "M", "L") else "H"

    # Resolve treatment defaults when caller leaves parameter unspecified (None)
    is_watermark = center_style == "watermark_dots"
    if body_style is None:
        resolved_body_style = "dots" if is_watermark else "square"
    else:
        resolved_body_style = str(body_style)

    if eye_frame_style is None:
        resolved_eye_frame_style = "concentric_circle" if is_watermark else "square"
    else:
        resolved_eye_frame_style = str(eye_frame_style)

    if eye_ball_style is None:
        resolved_eye_ball_style = "circle" if is_watermark else "square"
    else:
        resolved_eye_ball_style = str(eye_ball_style)

    if module_scale is None:
        resolved_module_scale = 0.55 if is_watermark else 1.0
    else:
        resolved_module_scale = float(module_scale)

    body_style = resolved_body_style
    eye_frame_style = resolved_eye_frame_style
    eye_ball_style = resolved_eye_ball_style
    module_scale = resolved_module_scale

    requested_settings = {
        "center_style": center_style,
        "body_style": body_style,
        "module_scale": module_scale,
        "eye_frame_style": eye_frame_style,
        "eye_ball_style": eye_ball_style,
        "logo_shape": logo_shape,
        "logo_size_ratio": logo_size_ratio,
        "logo_padding_modules": logo_padding_modules,
        "error_correction": ecl,
        "qr_version": qr_version,
    }
    reported_adjustments: List[str] = []

    # Maximum recovery budget per ISO/IEC 18004
    ec_budgets = {"H": 0.30, "Q": 0.25, "M": 0.15, "L": 0.07}
    max_safe_budget = ec_budgets.get(ecl, 0.30)

    # Resolve style defaults without clobbering explicit user settings
    is_watermark = center_style == "watermark_dots"
    is_concentric_bullseye = is_watermark or eye_frame_style in ("concentric_circle", "bullseye", "thick_circular")

    # Target resolution
    target_canvas_px = max(600, output_resolution)

    # Candidate evaluation loop for bounded auto-adjustments
    best_candidate_img: Optional[Image.Image] = None
    best_candidate_report: Optional[Dict[str, Any]] = None
    best_ver: Optional[VerificationResult] = None

    attempts = [
        {"scale": module_scale, "size_ratio": logo_size_ratio, "pad": logo_padding_modules, "v_boost": 0},
    ]
    if verify_scannability:
        # Adjustment attempt 1: Boost dot diameter if too sparse
        if is_watermark and module_scale < 0.52:
            attempts.append({"scale": 0.58, "size_ratio": logo_size_ratio, "pad": logo_padding_modules, "v_boost": 0})
        # Adjustment attempt 2: Reduce logo size & halo if large
        if logo_size_ratio > 0.22 or logo_padding_modules > 1.5:
            attempts.append({
                "scale": max(0.55, module_scale),
                "size_ratio": max(0.18, logo_size_ratio * 0.85),
                "pad": max(1.0, logo_padding_modules - 0.5),
                "v_boost": 0,
            })
        # Adjustment attempt 3: Increase QR version to provide higher codeword capacity
        attempts.append({
            "scale": max(0.55, module_scale),
            "size_ratio": max(0.18, logo_size_ratio * 0.82),
            "pad": 1.0,
            "v_boost": 2,
        })

    for attempt_idx, attempt in enumerate(attempts):
        cur_scale = attempt["scale"]
        cur_ratio = attempt["size_ratio"]
        cur_pad = attempt["pad"]
        v_boost = attempt["v_boost"]

        # Make QR matrix
        chosen_version = (qr_version + v_boost) if qr_version else (None if v_boost == 0 else v_boost)
        try:
            qr = segno.make(clean_payload, error=ecl.lower(), version=chosen_version, boost_error=False, micro=False)
        except Exception:
            qr = segno.make(clean_payload, error=ecl.lower(), boost_error=False, micro=False)

        matrix = np.asarray([[bool(cell) for cell in row] for row in qr.matrix], dtype=bool)
        symbol_modules = int(matrix.shape[0])
        actual_version = int(qr.version)

        # Get ISO/IEC 18004 reserved functional pattern mask
        reserved_mask = get_reserved_pattern_mask(actual_version)

        total_modules = symbol_modules + 2 * QUIET_ZONE_MODULES
        module_px = max(4, target_canvas_px // total_modules)
        canvas_w = total_modules * module_px
        canvas_h = total_modules * module_px

        fg_rgb = _hex_to_rgb(foreground_color, (0, 0, 0))
        bg_rgb = _hex_to_rgb(background_color, (255, 255, 255))
        frame_rgb = _hex_to_rgb(eye_frame_color, fg_rgb)
        ball_rgb = _hex_to_rgb(eye_ball_color, frame_rgb if not is_concentric_bullseye else fg_rgb)

        # Base image
        bg_alpha = 0 if transparent_background else 255
        base_img = Image.new("RGBA", (canvas_w, canvas_h), (*bg_rgb, bg_alpha))
        draw = ImageDraw.Draw(base_img)

        # 1. Render Finder Patterns (3 corners)
        eye_positions = [
            (QUIET_ZONE_MODULES, QUIET_ZONE_MODULES),
            (QUIET_ZONE_MODULES, QUIET_ZONE_MODULES + symbol_modules - 7),
            (QUIET_ZONE_MODULES + symbol_modules - 7, QUIET_ZONE_MODULES),
        ]
        for ey, ex in eye_positions:
            _draw_eye_pattern(
                draw,
                ex * module_px,
                ey * module_px,
                module_px,
                frame_style=eye_frame_style,
                ball_style=eye_ball_style,
                frame_color=frame_rgb,
                ball_color=ball_rgb,
                bg_color=bg_rgb,
                is_concentric_bullseye=is_concentric_bullseye,
            )

        # 2. Prepare Logo Artwork if provided
        prepared_logo: Optional[Image.Image] = None
        has_logo = logo_image is not None
        excluded_mask = np.zeros((symbol_modules, symbol_modules), dtype=bool)
        badge_box: Optional[Tuple[int, int, int, int]] = None

        center_px_x = canvas_w // 2
        center_px_y = canvas_h // 2

        if has_logo and logo_image is not None:
            # Step A: Optional transparent-padding trimming
            processed_logo = _trim_transparent_padding(logo_image) if trim_padding else logo_image.convert("RGBA")

            # Step B: Determine allocated box
            logo_box_w = max(4 * module_px, int(canvas_w * cur_ratio))
            logo_box_h = max(4 * module_px, int(canvas_h * cur_ratio))

            # Step C: Fit image into allocated box preserving aspect ratio
            prepared_logo = _fit_image(processed_logo, logo_box_w, logo_box_h, fit_mode=fit_mode)
            lw, lh = prepared_logo.size

            # Step D: Shape clipping if requested
            if clip_artwork and logo_shape == "circle":
                c_mask = Image.new("L", (lw, lh), 0)
                ImageDraw.Draw(c_mask).ellipse((0, 0, lw - 1, lh - 1), fill=255)
                prepared_logo = Image.composite(prepared_logo, Image.new("RGBA", (lw, lh), (0, 0, 0, 0)), c_mask)
            elif clip_artwork and logo_shape == "rounded_rect":
                r_mask = Image.new("L", (lw, lh), 0)
                ImageDraw.Draw(r_mask).rounded_rectangle((0, 0, lw - 1, lh - 1), radius=max(2, int(min(lw, lh) * 0.2)), fill=255)
                prepared_logo = Image.composite(prepared_logo, Image.new("RGBA", (lw, lh), (0, 0, 0, 0)), r_mask)

            # Step E: Badge and halo geometry
            pad_px = int(cur_pad * module_px)
            if is_watermark:
                # Artistic Micro-Dots:
                # When dots are colored from the logo, data modules are rendered as colored dots (not deleted).
                # Only clear modules if the user explicitly chose artwork clipping with a small badge.
                if clip_artwork and cur_ratio <= 0.30 and logo_shape != "raw":
                    logo_alpha = np.array(prepared_logo.split()[3])
                    lx0 = center_px_x - lw // 2
                    ly0 = center_px_y - lh // 2

                    for r in range(symbol_modules):
                        for c in range(symbol_modules):
                            if reserved_mask[r, c]:
                                continue
                            mx = (QUIET_ZONE_MODULES + c + 0.5) * module_px
                            my = (QUIET_ZONE_MODULES + r + 0.5) * module_px
                            # Check if module center maps inside non-transparent artwork
                            im_x = int(round(mx - lx0))
                            im_y = int(round(my - ly0))
                            if 0 <= im_x < lw and 0 <= im_y < lh:
                                if logo_alpha[im_y, im_x] > 40:
                                    excluded_mask[r, c] = True
            else:
                # Brand Center Badge:
                # Snug shape-matched exclusion mask
                badge_total_w = lw + pad_px * 2
                badge_total_h = lh + pad_px * 2
                badge_x0 = center_px_x - badge_total_w // 2
                badge_y0 = center_px_y - badge_total_h // 2
                badge_box = (badge_x0, badge_y0, badge_x0 + badge_total_w, badge_y0 + badge_total_h)

                if logo_shape == "circle":
                    radius = min(badge_total_w, badge_total_h) / 2.0
                    for r in range(symbol_modules):
                        for c in range(symbol_modules):
                            if reserved_mask[r, c]:
                                continue
                            mx = (QUIET_ZONE_MODULES + c + 0.5) * module_px
                            my = (QUIET_ZONE_MODULES + r + 0.5) * module_px
                            dist = math.hypot(mx - center_px_x, my - center_px_y)
                            if dist < radius:
                                excluded_mask[r, c] = True
                elif logo_shape == "rounded_rect":
                    r_badge = max(4.0, badge_total_w * 0.22)
                    for r in range(symbol_modules):
                        for c in range(symbol_modules):
                            if reserved_mask[r, c]:
                                continue
                            mx = (QUIET_ZONE_MODULES + c + 0.5) * module_px
                            my = (QUIET_ZONE_MODULES + r + 0.5) * module_px
                            dx = abs(mx - center_px_x) - (badge_total_w / 2.0 - r_badge)
                            dy = abs(my - center_px_y) - (badge_total_h / 2.0 - r_badge)
                            if dx <= 0 or dy <= 0:
                                if abs(mx - center_px_x) <= badge_total_w / 2.0 and abs(my - center_px_y) <= badge_total_h / 2.0:
                                    excluded_mask[r, c] = True
                            elif dx * dx + dy * dy < r_badge * r_badge:
                                excluded_mask[r, c] = True
                else:  # square or raw
                    for r in range(symbol_modules):
                        for c in range(symbol_modules):
                            if reserved_mask[r, c]:
                                continue
                            mx = (QUIET_ZONE_MODULES + c + 0.5) * module_px
                            my = (QUIET_ZONE_MODULES + r + 0.5) * module_px
                            if abs(mx - center_px_x) < badge_total_w / 2.0 and abs(my - center_px_y) < badge_total_h / 2.0:
                                excluded_mask[r, c] = True

        # Safety Check: Functional regions must never be excluded
        excluded_mask[reserved_mask] = False

        # Calculate exact codeword damage / data module occlusion
        total_data_modules = int(np.sum(~reserved_mask))
        occluded_data_modules = int(np.sum(excluded_mask & (~reserved_mask)))
        occlusion_ratio = (occluded_data_modules / total_data_modules) if total_data_modules > 0 else 0.0
        occlusion_percent = round(occlusion_ratio * 100, 1)

        # 3. Render Body Modules
        for r in range(symbol_modules):
            for c in range(symbol_modules):
                # Skip finders
                if (r < 8 and c < 8) or (r < 8 and c >= symbol_modules - 8) or (r >= symbol_modules - 8 and c < 8):
                    continue
                # Skip excluded modules
                if excluded_mask[r, c]:
                    continue
                # Skip light modules
                if not matrix[r, c]:
                    continue

                mod_color = _compute_module_color(
                    r, c, symbol_modules,
                    fg_rgb=fg_rgb,
                    gradient_enabled=gradient_enabled,
                    gradient_colors=gradient_colors,
                    gradient_type=gradient_type,
                    gradient_angle=gradient_angle,
                    gradient_stops=gradient_stops,
                )

                # In watermark_dots mode with a logo, sample the module color from the logo image
                if is_watermark and has_logo and prepared_logo is not None:
                    cx_px = (QUIET_ZONE_MODULES + c + 0.5) * module_px
                    cy_px = (QUIET_ZONE_MODULES + r + 0.5) * module_px
                    rel_x = int(cx_px - (center_px_x - prepared_logo.width // 2))
                    rel_y = int(cy_px - (center_px_y - prepared_logo.height // 2))
                    if 0 <= rel_x < prepared_logo.width and 0 <= rel_y < prepared_logo.height:
                        logo_px = prepared_logo.getpixel((rel_x, rel_y))
                        if len(logo_px) >= 4 and logo_px[3] > 40:
                            lum = 0.299 * logo_px[0] + 0.587 * logo_px[1] + 0.114 * logo_px[2]
                            if lum > 140:
                                factor = 140.0 / lum
                                mod_color = (int(logo_px[0] * factor), int(logo_px[1] * factor), int(logo_px[2] * factor))
                            else:
                                mod_color = (logo_px[0], logo_px[1], logo_px[2])

                x0 = (QUIET_ZONE_MODULES + c) * module_px
                y0 = (QUIET_ZONE_MODULES + r) * module_px

                has_t = r > 0 and matrix[r - 1, c] and not excluded_mask[r - 1, c]
                has_b = r < symbol_modules - 1 and matrix[r + 1, c] and not excluded_mask[r + 1, c]
                has_l = c > 0 and matrix[r, c - 1] and not excluded_mask[r, c - 1]
                has_r = c < symbol_modules - 1 and matrix[r, c + 1] and not excluded_mask[r, c + 1]

                _draw_body_module(
                    draw,
                    x0,
                    y0,
                    module_px,
                    style=body_style,
                    color=mod_color,
                    module_scale=cur_scale,
                    has_top=has_t,
                    has_bottom=has_b,
                    has_left=has_l,
                    has_right=has_r,
                )

        # 4. Composite Badge Background & User Logo
        if has_logo and prepared_logo is not None:
            lw, lh = prepared_logo.size
            if badge_box is not None and not is_watermark and logo_shape != "raw":
                # Draw white halo / quiet margin badge
                badge_draw = ImageDraw.Draw(base_img)
                bx0, by0, bx1, by1 = badge_box
                b_width = max(1, logo_border_width_px)
                b_color = _hex_to_rgb(logo_border_color) if logo_border_color else None

                if logo_shape == "circle":
                    badge_draw.ellipse(badge_box, fill=(*bg_rgb, 255))
                    if b_color and logo_border_width_px > 0:
                        badge_draw.ellipse(badge_box, outline=b_color, width=b_width)
                elif logo_shape == "rounded_rect":
                    r_badge = max(4, int((bx1 - bx0) * 0.22))
                    badge_draw.rounded_rectangle(badge_box, radius=r_badge, fill=(*bg_rgb, 255))
                    if b_color and logo_border_width_px > 0:
                        badge_draw.rounded_rectangle(badge_box, radius=r_badge, outline=b_color, width=b_width)
                else:  # square
                    badge_draw.rectangle(badge_box, fill=(*bg_rgb, 255))
                    if b_color and logo_border_width_px > 0:
                        badge_draw.rectangle(badge_box, outline=b_color, width=b_width)

            # Paste logo centered
            if not is_watermark or (logo_size_ratio <= 0.35 and logo_shape != "raw"):
                lx = center_px_x - lw // 2
                ly = center_px_y - lh // 2
                base_img.paste(prepared_logo, (lx, ly), prepared_logo)

        # 5. Composite CTA Frame if requested
        final_output = base_img
        if cta_frame_style and cta_frame_style != "none":
            final_output = render_cta_frame(
                base_img,
                cta_text=cta_text,
                frame_style=cta_frame_style,
                text_color=cta_text_color,
                frame_bg_color=cta_frame_bg_color,
                card_bg_color=background_color,
                padding_px=max(30, int(module_px * 2.5)),
            )

        # 6. Verification
        if verify_scannability:
            try:
                ver = verify_qr_image(final_output, clean_payload, test_robustness=True)
            except Exception as e:
                ver = VerificationResult(
                    scannable=False,
                    decoded_text="",
                    pyzbar_success=False,
                    opencv_success=False,
                    zxing_success=False,
                    matches_expected=False,
                    status="validation_error",
                    robustness_score=0.0,
                )
        else:
            ver = VerificationResult(
                scannable=False,
                decoded_text="",
                pyzbar_success=False,
                opencv_success=False,
                zxing_success=False,
                matches_expected=False,
                status="not_checked",
                robustness_score=0.0,
            )

        # Build candidate report
        applied_settings = {
            "center_style": center_style,
            "body_style": body_style,
            "module_scale": cur_scale,
            "eye_frame_style": eye_frame_style,
            "eye_ball_style": eye_ball_style,
            "logo_shape": logo_shape,
            "logo_size_ratio": cur_ratio,
            "logo_padding_modules": cur_pad,
            "error_correction": ecl,
            "qr_version": actual_version,
        }

        # Track adjustments made compared to requested
        candidate_adjustments: List[str] = []
        if cur_scale != module_scale:
            candidate_adjustments.append(f"Adjusted module scale from {module_scale:.2f} to {cur_scale:.2f} for optical resolution.")
        if cur_ratio != logo_size_ratio:
            candidate_adjustments.append(f"Reduced logo ratio from {int(logo_size_ratio * 100)}% to {int(cur_ratio * 100)}% to satisfy Reed-Solomon budget.")
        if cur_pad != logo_padding_modules:
            candidate_adjustments.append(f"Adjusted halo margin from {logo_padding_modules} to {cur_pad} modules.")
        if v_boost > 0:
            candidate_adjustments.append(f"Selected QR Version {actual_version} (+{v_boost}) for increased codeword capacity.")

        candidate_report: Dict[str, Any] = {
            "payload": clean_payload,
            "output_size": [final_output.width, final_output.height],
            "dimensions": [final_output.width, final_output.height],
            "qr_version": actual_version,
            "symbol_modules": symbol_modules,
            "error_correction": ecl,
            "mode": "center_logo",
            "render_style": center_style,
            "center_style": center_style,
            "body_style": body_style,
            "eye_frame_style": eye_frame_style,
            "eye_ball_style": eye_ball_style,
            "module_scale": cur_scale,
            "tile_size_px": canvas_w,
            "module_px": module_px,
            "qr_count": 1,
            "complete_tile_count": 1,
            "partial_tile_count": 0,
            "coverage_percent": 100.0,
            "boundary_violations": 0,
            "has_logo": has_logo,
            "logo_shape": logo_shape,
            "logo_ratio": cur_ratio,
            "cta_frame": cta_frame_style,
            "occluded_data_modules": occluded_data_modules,
            "total_data_modules": total_data_modules,
            "occlusion_percent": occlusion_percent,
            "max_safe_budget_percent": int(max_safe_budget * 100),
            "is_within_budget": occlusion_ratio <= max_safe_budget,
            "scannable": ver.scannable,
            "scan_status": ver.status,
            "decoders_tested": ver.decoders_tested,
            "decoders_passed": ver.decoders_passed,
            "decoder_names": ver.decoders_passed if ver.decoders_passed else ver.decoders_tested,
            "whole_image_scannable": ver.scannable,
            "multiscale_scannable": ver.robustness.scale_300px,
            "blur_resilient": ver.robustness.slight_blur,
            "rotation_resilient": ver.robustness.slight_rotation,
            "simulated_camera_scannable": ver.robustness.phone_camera,
            "robustness_score": ver.robustness_score,
            "requested_settings": requested_settings,
            "applied_settings": applied_settings,
            "reported_adjustments": candidate_adjustments,
            "limitations": [],
            "functional_regions": [],
            "shape_analysis": {},
        }

        # Keep candidate
        if best_candidate_img is None or (ver.scannable and not (best_ver and best_ver.scannable)):
            best_candidate_img = final_output
            best_candidate_report = candidate_report
            best_ver = ver

        # If scannable and reliable, accept immediately
        if ver.scannable and (ver.status == "software_checks_passed" or not verify_scannability):
            break

    final_img = best_candidate_img if best_candidate_img is not None else base_img
    report = best_candidate_report if best_candidate_report is not None else {}

    # If verification ultimately failed, record clear reasons and actionable tips
    if verify_scannability and not report.get("scannable", False):
        report["scan_status"] = "scan_checks_failed"
        lims = report.get("limitations", [])
        lims.append(
            f"Automated scan checks failed across decoders ({', '.join(report.get('decoders_tested', []))})."
        )
        if report.get("occlusion_percent", 0) > report.get("max_safe_budget_percent", 30):
            lims.append(
                f"Logo occludes {report.get('occlusion_percent')}% of data codewords, exceeding Level {ecl} "
                f"maximum recovery budget ({report.get('max_safe_budget_percent')}%). Reduce logo size ratio or halo padding."
            )
        if cur_scale < 0.50:
            lims.append("Dot diameter may be too small for optical binarizers. Increase module scale to >= 0.55.")
        report["limitations"] = lims

    # Generate genuine vector SVG
    try:
        svg_code = generate_center_logo_svg(
            matrix=matrix,
            reserved_mask=reserved_mask,
            excluded_mask=excluded_mask,
            symbol_modules=symbol_modules,
            module_px=module_px,
            quiet_zone=QUIET_ZONE_MODULES,
            body_style=body_style,
            module_scale=report.get("applied_settings", {}).get("module_scale", module_scale),
            fg_rgb=fg_rgb,
            bg_rgb=bg_rgb,
            frame_rgb=frame_rgb,
            ball_rgb=ball_rgb,
            eye_frame_style=eye_frame_style,
            eye_ball_style=eye_ball_style,
            is_concentric_bullseye=is_concentric_bullseye,
            logo_rgba=prepared_logo,
            is_watermark=is_watermark,
            logo_size_ratio=logo_size_ratio,
            badge_shape=logo_shape,
            badge_box=badge_box,
            logo_border_color=logo_border_color,
            logo_border_width_px=logo_border_width_px,
            cta_text=cta_text if cta_frame_style != "none" else None,
            cta_frame_style=cta_frame_style,
            cta_text_color=cta_text_color,
            cta_frame_bg_color=cta_frame_bg_color,
            transparent_bg=transparent_background,
        )
        report["svg_data"] = svg_code
    except Exception as svg_err:
        report["svg_error"] = str(svg_err)

    return final_img, report
