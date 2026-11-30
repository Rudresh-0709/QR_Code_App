"""Standard QR matrix creation and smooth rasterization."""

from __future__ import annotations

from dataclasses import dataclass
import math
import numpy as np
import segno
from PIL import Image, ImageColor, ImageDraw
from app.engine.vector_canvas import VectorDraw
from app.engine.qr_matrix import get_reserved_pattern_mask


QUIET_ZONE_MODULES = 4


@dataclass(frozen=True)
class MiniQR:
    payload: str
    version: int
    error_correction: str
    matrix: np.ndarray
    quiet_zone_modules: int = QUIET_ZONE_MODULES

    @property
    def symbol_modules(self) -> int:
        return int(self.matrix.shape[0])

    @property
    def footprint_modules(self) -> int:
        return self.symbol_modules + 2 * self.quiet_zone_modules

    def with_quiet_zone(self) -> np.ndarray:
        return np.pad(
            self.matrix,
            self.quiet_zone_modules,
            mode="constant",
            constant_values=False,
        )


class MiniQRGenerator:
    """Encode the payload at the shortest standard QR version that fits."""

    @staticmethod
    def generate(
        payload: str,
        error_correction: str = "H",
        *,
        quiet_zone_modules: int = QUIET_ZONE_MODULES,
    ) -> MiniQR:
        if quiet_zone_modules < 0:
            raise ValueError("quiet_zone_modules cannot be negative.")
        qr = segno.make(
            payload,
            error=error_correction.lower(),
            boost_error=False,
            micro=False,
        )
        matrix = np.asarray([[bool(cell) for cell in row] for row in qr.matrix], dtype=bool)
        return MiniQR(
            payload=payload,
            version=int(qr.version),
            error_correction=error_correction.upper(),
            matrix=matrix,
            quiet_zone_modules=quiet_zone_modules,
        )


def color_rgb(color: str) -> tuple[int, int, int]:
    rgb = ImageColor.getrgb(color)
    return int(rgb[0]), int(rgb[1]), int(rgb[2])


def luminance(rgb: tuple[int, int, int]) -> float:
    channels = []
    for value in rgb:
        component = value / 255.0
        channels.append(component / 12.92 if component <= 0.04045 else ((component + 0.055) / 1.055) ** 2.4)
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]


def ensure_scanner_contrast(foreground: str, background: str) -> None:
    dark = luminance(color_rgb(foreground))
    light = luminance(color_rgb(background))
    if light <= dark:
        raise ValueError("QR background color must be lighter than its foreground color.")
    ratio = (light + 0.05) / (dark + 0.05)
    if ratio < 4.5:
        raise ValueError(f"QR colors have insufficient contrast ({ratio:.2f}:1; at least 4.5:1 is required).")


def ensure_gradient_contrast(
    foreground_colors: tuple[str, str],
    background_colors: tuple[str, str],
) -> None:
    """Reject gradient palettes that lose scanner contrast along the fill."""
    foreground = [np.asarray(color_rgb(color), dtype=np.float64) for color in foreground_colors]
    background = [np.asarray(color_rgb(color), dtype=np.float64) for color in background_colors]
    for step in np.linspace(0.0, 1.0, 65):
        dark = np.rint(foreground[0] * (1 - step) + foreground[1] * step).astype(int)
        light = np.rint(background[0] * (1 - step) + background[1] * step).astype(int)
        dark_luma = luminance(tuple(int(value) for value in dark))
        light_luma = luminance(tuple(int(value) for value in light))
        if light_luma <= dark_luma:
            raise ValueError("Gradient background colors must remain lighter than their foreground colors.")
        ratio = (light_luma + 0.05) / (dark_luma + 0.05)
        if ratio < 4.5:
            raise ValueError(
                f"Gradient QR colors have insufficient contrast ({ratio:.2f}:1; at least 4.5:1 is required)."
            )


def draw_eye_frame(draw: ImageDraw.ImageDraw, x0: int, y0: int, unit: int, style: str) -> None:
    """Draw the 7x7 outer finder frame."""
    outer = (x0, y0, x0 + 7 * unit - 1, y0 + 7 * unit - 1)
    inner = (x0 + unit, y0 + unit, x0 + 6 * unit - 1, y0 + 6 * unit - 1)

    if style == "circle":
        draw.ellipse(outer, fill=0)
        draw.ellipse(inner, fill=255)
    elif style == "thick_circle":
        draw.ellipse(outer, fill=0)
        thick_inner = (
            x0 + round(unit * 1.25),
            y0 + round(unit * 1.25),
            x0 + round(unit * 5.75) - 1,
            y0 + round(unit * 5.75) - 1,
        )
        draw.ellipse(thick_inner, fill=255)
    elif style == "rounded":
        r_out = max(1, round(unit * 1.5))
        r_in = max(1, round(unit * 0.8))
        draw.rounded_rectangle(outer, radius=r_out, fill=0)
        draw.rounded_rectangle(inner, radius=r_in, fill=255)
    elif style == "soft_square":
        r_out = max(1, round(unit * 0.7))
        r_in = max(1, round(unit * 0.35))
        draw.rounded_rectangle(outer, radius=r_out, fill=0)
        draw.rounded_rectangle(inner, radius=r_in, fill=255)
    elif style == "octagon":
        cut_out = max(1, round(unit * 1.5))
        cut_in = max(1, round(unit * 0.9))
        oct_out = [
            (x0 + cut_out, y0),
            (x0 + 7 * unit - 1 - cut_out, y0),
            (x0 + 7 * unit - 1, y0 + cut_out),
            (x0 + 7 * unit - 1, y0 + 7 * unit - 1 - cut_out),
            (x0 + 7 * unit - 1 - cut_out, y0 + 7 * unit - 1),
            (x0 + cut_out, y0 + 7 * unit - 1),
            (x0, y0 + 7 * unit - 1 - cut_out),
            (x0, y0 + cut_out),
        ]
        oct_in = [
            (x0 + unit + cut_in, y0 + unit),
            (x0 + 6 * unit - 1 - cut_in, y0 + unit),
            (x0 + 6 * unit - 1, y0 + unit + cut_in),
            (x0 + 6 * unit - 1, y0 + 6 * unit - 1 - cut_in),
            (x0 + 6 * unit - 1 - cut_in, y0 + 6 * unit - 1),
            (x0 + unit + cut_in, y0 + 6 * unit - 1),
            (x0 + unit, y0 + 6 * unit - 1 - cut_in),
            (x0 + unit, y0 + unit + cut_in),
        ]
        draw.polygon(oct_out, fill=0)
        draw.polygon(oct_in, fill=255)
    elif style == "dotted_square":
        for i in range(7):
            for j in range(7):
                if i in (0, 6) or j in (0, 6):
                    cx0 = x0 + j * unit
                    cy0 = y0 + i * unit
                    draw.ellipse((cx0, cy0, cx0 + unit - 1, cy0 + unit - 1), fill=0)
    elif style == "smooth_organic":
        r_out = max(1, round(unit * 2.2))
        r_in = max(1, round(unit * 1.2))
        draw.rounded_rectangle(outer, radius=r_out, fill=0)
        draw.rounded_rectangle(inner, radius=r_in, fill=255)
    elif style == "decorative_geometric":
        ch = max(1, round(unit * 0.8))
        dec_out = [
            (x0 + ch, y0),
            (x0 + 7 * unit - 1 - ch, y0),
            (x0 + 7 * unit - 1, y0 + ch),
            (x0 + 7 * unit - 1, y0 + 7 * unit - 1 - ch),
            (x0 + 7 * unit - 1 - ch, y0 + 7 * unit - 1),
            (x0 + ch, y0 + 7 * unit - 1),
            (x0, y0 + 7 * unit - 1 - ch),
            (x0, y0 + ch),
        ]
        draw.polygon(dec_out, fill=0)
        draw.rectangle(inner, fill=255)
    else:  # square default
        draw.rectangle(outer, fill=0)
        draw.rectangle(inner, fill=255)


def draw_eye_ball(draw: ImageDraw.ImageDraw, x0: int, y0: int, unit: int, style: str) -> None:
    """Draw the 3x3 inner eyeball center."""
    bx0 = x0 + 2 * unit
    by0 = y0 + 2 * unit
    bx1 = x0 + 5 * unit - 1
    by1 = y0 + 5 * unit - 1
    cx = x0 + 3.5 * unit
    cy = y0 + 3.5 * unit

    if style == "circle":
        draw.ellipse((bx0, by0, bx1, by1), fill=0)
    elif style == "rounded":
        r = max(1, round(unit * 0.8))
        draw.rounded_rectangle((bx0, by0, bx1, by1), radius=r, fill=0)
    elif style == "soft_circle":
        r = max(1, round(unit * 1.2))
        draw.rounded_rectangle((bx0, by0, bx1, by1), radius=r, fill=0)
    elif style in ("diamond", "rounded_diamond"):
        d = 1.5 * unit
        diamond = [(cx, cy - d), (cx + d, cy), (cx, cy + d), (cx - d, cy)]
        draw.polygon(diamond, fill=0)
    elif style == "hexagon":
        w = bx1 - bx0
        h = by1 - by0
        hex_pts = [
            (bx0 + w * 0.25, by0),
            (bx0 + w * 0.75, by0),
            (bx1, by0 + h * 0.5),
            (bx0 + w * 0.75, by1),
            (bx0 + w * 0.25, by1),
            (bx0, by0 + h * 0.5),
        ]
        draw.polygon(hex_pts, fill=0)
    elif style == "organic":
        # Rounded droplet / smooth soft bulb
        draw.ellipse((bx0 + round(unit * 0.1), by0 + round(unit * 0.1), bx1 - round(unit * 0.1), by1 - round(unit * 0.1)), fill=0)
    else:  # square default
        draw.rectangle((bx0, by0, bx1, by1), fill=0)


def draw_body_module(
    draw: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    unit: int,
    style: str,
    rounding: float,
    has_top: bool = False,
    has_bottom: bool = False,
    has_left: bool = False,
    has_right: bool = False,
    module_gap: float = 0.0,
    module_px: int = 1,
) -> None:
    """Draw a single QR body module with the selected shape style."""
    scale = max(1.0, float(unit) / max(1, module_px))
    inset = max(0.0, min(unit * 0.45, (module_gap * scale) / 2.0)) if module_gap > 0 else 0.0
    bx0 = x0 + inset
    by0 = y0 + inset
    bx1 = x0 + unit - 1 - inset
    by1 = y0 + unit - 1 - inset
    box = (bx0, by0, bx1, by1)
    cx = (bx0 + bx1) / 2.0
    cy = (by0 + by1) / 2.0

    if style == "dots":
        draw.ellipse(box, fill=0)
    elif style == "soft_dots":
        r = max(1, round(unit * 0.45))
        draw.rounded_rectangle(box, radius=r, fill=0)
    elif style == "diamond":
        draw.polygon([(cx, y0), (x0 + unit - 1, cy), (cx, y0 + unit - 1), (x0, cy)], fill=0)
    elif style == "soft_rounded":
        r = max(1, round(unit * 0.15))
        draw.rounded_rectangle(box, radius=r, fill=0)
    elif style == "extra_rounded":
        r = max(1, round(unit * 0.40))
        draw.rounded_rectangle(box, radius=r, fill=0)
    elif style in ("classy", "classy_rounded"):
        ch = max(1, round(unit * 0.32))
        poly = [
            (x0 + ch, y0),
            (x0 + unit - 1, y0),
            (x0 + unit - 1, y0 + unit - 1 - ch),
            (x0 + unit - 1 - ch, y0 + unit - 1),
            (x0, y0 + unit - 1),
            (x0, y0 + ch),
        ]
        draw.polygon(poly, fill=0)
    elif style == "vertical_bars":
        in_x = max(1, round(unit * 0.12))
        r = max(1, round(unit * 0.36))
        draw.rounded_rectangle((x0 + in_x, y0, x0 + unit - 1 - in_x, y0 + unit - 1), radius=r, fill=0)
    elif style == "horizontal_bars":
        in_y = max(1, round(unit * 0.12))
        r = max(1, round(unit * 0.36))
        draw.rounded_rectangle((x0, y0 + in_y, x0 + unit - 1, y0 + unit - 1 - in_y), radius=r, fill=0)
    elif style == "mosaic":
        sub = max(1, unit // 2)
        draw.rectangle((x0, y0, x0 + sub - 1, y0 + sub - 1), fill=0)
        draw.rectangle((x0 + sub, y0 + sub, x0 + unit - 1, y0 + unit - 1), fill=0)
    elif style == "connected":
        r = max(1, round(unit * 0.30))
        # Draw center rounded module, extend rectangles toward dark neighbors
        draw.rounded_rectangle(box, radius=r, fill=0)
        if has_top:
            draw.rectangle((x0 + r, y0, x0 + unit - 1 - r, y0 + r), fill=0)
        if has_bottom:
            draw.rectangle((x0 + r, y0 + unit - 1 - r, x0 + unit - 1 - r, y0 + unit - 1), fill=0)
        if has_left:
            draw.rectangle((x0, y0 + r, x0 + r, y0 + unit - 1 - r), fill=0)
        if has_right:
            draw.rectangle((x0 + unit - 1 - r, y0 + r, x0 + unit - 1, y0 + unit - 1 - r), fill=0)
    elif style == "rounded":
        r = max(1, round(unit * rounding * 0.5)) if rounding > 0 else 0
        if r > 0:
            draw.rounded_rectangle(box, radius=r, fill=0)
        else:
            draw.rectangle(box, fill=0)
    else:  # square
        draw.rectangle(box, fill=0)


def render_qr_mask_tile(
    qr: MiniQR,
    module_px: int,
    style: str = "square",
    round_finder_patterns: bool = False,
    *,
    antialias: bool = True,
    antialias_scale: int = 8,
    qr_rounding: float = 0.24,
    body_style: str | None = None,
    body_rounding: float | None = None,
    eye_frame_style: str | None = None,
    eye_ball_style: str | None = None,
    module_gap: float = 0.0,
    record_vector: bool = False,
) -> Image.Image:
    """Render a grayscale QR mask: black modules at 0, quiet field at 255."""
    if module_px < 1:
        raise ValueError("A QR module must occupy at least one output pixel.")
    if not 0 <= qr_rounding <= 0.5:
        raise ValueError("qr_rounding must be between 0 and 0.5.")
    if not 1 <= antialias_scale <= 16:
        raise ValueError("antialias_scale must be between 1 and 16.")

    effective_body_style = body_style or style or "rounded"
    effective_body_rounding = body_rounding if body_rounding is not None else qr_rounding

    # Determine finder frame and ball styles
    if eye_frame_style:
        effective_eye_frame = eye_frame_style
    elif round_finder_patterns:
        effective_eye_frame = "rounded"
    else:
        effective_eye_frame = "square"

    if eye_ball_style:
        effective_eye_ball = eye_ball_style
    elif round_finder_patterns:
        effective_eye_ball = "rounded"
    else:
        effective_eye_ball = "square"

    effective_eye_frame = {"rounded_octagon": "octagon", "thick_circular": "thick_circle"}.get(effective_eye_frame, effective_eye_frame)
    complete_matrix = qr.with_quiet_zone()
    height, width = complete_matrix.shape
    scale = antialias_scale if antialias else 1
    side = height * module_px
    canvas = Image.new("L", (side * scale, side * scale), 255)
    draw = VectorDraw(canvas) if record_vector else ImageDraw.Draw(canvas)
    quiet = qr.quiet_zone_modules
    symbol = qr.symbol_modules
    unit = module_px * scale

    # The three standard finder pattern origins (row, col)
    finder_origins = [
        (quiet, quiet),
        (quiet, quiet + symbol - 7),
        (quiet + symbol - 7, quiet),
    ]

    def is_in_any_finder_box(row: int, col: int) -> bool:
        for fr, fc in finder_origins:
            if fr <= row < fr + 7 and fc <= col < fc + 7:
                return True
        return False

    # 1. Render all Body modules (excluding 7x7 finder regions)
    for row in range(height):
        for col in range(width):
            if complete_matrix[row, col] and not is_in_any_finder_box(row, col):
                x0 = col * unit
                y0 = row * unit
                has_t = row > 0 and bool(complete_matrix[row - 1, col])
                has_b = row < height - 1 and bool(complete_matrix[row + 1, col])
                has_l = col > 0 and bool(complete_matrix[row, col - 1])
                has_r = col < width - 1 and bool(complete_matrix[row, col + 1])
                draw_body_module(
                    draw,
                    x0,
                    y0,
                    unit,
                    effective_body_style,
                    effective_body_rounding,
                    has_t,
                    has_b,
                    has_l,
                    has_r,
                    module_gap=module_gap,
                    module_px=module_px,
                )

    # Restore all non-finder functional cells as full-size squares, including light cells.
    reserved = get_reserved_pattern_mask(qr.version)
    for r in range(symbol):
        for c in range(symbol):
            if reserved[r, c] and not is_in_any_finder_box(r + quiet, c + quiet):
                x, y = (c + quiet) * unit, (r + quiet) * unit
                draw.rectangle((x, y, x + unit - 1, y + unit - 1), fill=0 if qr.matrix[r, c] else 255)

    # 2. Render the 3 Finder Patterns (Frame + Ball) independently
    for fr, fc in finder_origins:
        fx0 = fc * unit
        fy0 = fr * unit
        # Draw outer 7x7 frame
        draw_eye_frame(draw, fx0, fy0, unit, effective_eye_frame)
        # Draw inner 3x3 eyeball
        draw_eye_ball(draw, fx0, fy0, unit, effective_eye_ball)

    result = canvas if scale == 1 else canvas.resize((side, side), Image.Resampling.LANCZOS)
    if record_vector:
        result.info["vector_parts"] = f'<g transform="scale({1/scale})">' + "".join(draw.parts) + "</g>"
    return result


def render_qr_tile(
    qr: MiniQR,
    module_px: int,
    foreground: str,
    background: str,
    style: str = "square",
    round_finder_patterns: bool = False,
    *,
    antialias: bool = True,
    antialias_scale: int = 8,
    qr_rounding: float = 0.24,
    body_style: str | None = None,
    body_rounding: float | None = None,
    eye_frame_style: str | None = None,
    eye_ball_style: str | None = None,
    module_gap: float = 0.0,
    transparent_background: bool = False,
) -> Image.Image:
    """Render a colored QR tile while preserving the grayscale module coverage."""
    mask_image = render_qr_mask_tile(
            qr,
            module_px,
            style,
            round_finder_patterns,
            antialias=antialias,
            antialias_scale=antialias_scale,
            qr_rounding=qr_rounding,
            body_style=body_style,
            body_rounding=body_rounding,
            eye_frame_style=eye_frame_style,
            eye_ball_style=eye_ball_style,
            module_gap=module_gap,
            record_vector=True,
        )
    mask = np.asarray(mask_image, dtype=np.uint8)
    fg = np.asarray(color_rgb(foreground), dtype=np.float32)
    bg = np.asarray(color_rgb(background), dtype=np.float32)
    dark = (255 - mask.astype(np.float32))[..., None] / 255.0
    pixels = np.rint(bg + (fg - bg) * dark).clip(0, 255).astype(np.uint8)
    if transparent_background:
        image = Image.new("RGBA", mask_image.size, (*color_rgb(foreground), 0))
        image.putalpha(Image.fromarray(255 - mask, mode="L"))
        # Preserve exact alpha in SVG/PDF too; luminance-mask support differs
        # between SVG renderers, so embed this transparent functional region.
        from app.engine.vector_canvas import raster_element
        alpha_mask = Image.new("RGBA", image.size, "white")
        alpha_mask.putalpha(image.getchannel("A"))
        image.info["vector_parts"] = (
            f'<defs><mask id="functional-ink" maskUnits="userSpaceOnUse" x="0" y="0" width="{image.width}" height="{image.height}">'
            f'{raster_element(alpha_mask)}</mask></defs>'
            f'<rect width="{image.width}" height="{image.height}" fill="{foreground}" mask="url(#functional-ink)"/>'
        )
        return image
    image = Image.fromarray(pixels, mode="RGB")
    parts = mask_image.info["vector_parts"].replace("#000000", foreground).replace("#ffffff", background)
    image.info["vector_parts"] = f'<rect width="{image.width}" height="{image.height}" fill="{background}"/>' + parts
    return image
