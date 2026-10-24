"""Module for fitting the logo mask to the QR grid, composing modules with contrast and cutout styles,
and rendering high-resolution crisp square modules.
"""

from typing import Tuple, Union, Optional, Dict, Any
import numpy as np
from PIL import Image
import cv2
import svgwrite

from app.engine.qr_matrix import QRMatrixInfo


def parse_color(color: Union[str, Tuple[int, int, int]]) -> Tuple[int, int, int]:
    """Parse color into an (R, G, B) integer tuple."""
    if isinstance(color, (tuple, list)):
        return int(color[0]), int(color[1]), int(color[2])
    color_str = color.strip()
    if color_str.startswith("#"):
        hex_val = color_str.lstrip("#")
        if len(hex_val) == 3:
            hex_val = "".join([c * 2 for c in hex_val])
        return int(hex_val[0:2], 16), int(hex_val[2:4], 16), int(hex_val[4:6], 16)
    named = {
        "black": (0, 0, 0),
        "white": (255, 255, 255),
        "red": (255, 0, 0),
        "green": (0, 128, 0),
        "blue": (0, 0, 255),
        "gray": (128, 128, 128),
        "lightgray": (180, 180, 180),
    }
    return named.get(color_str.lower(), (0, 0, 0))


def blend_tint_color(
    fg_color: Tuple[int, int, int],
    bg_color: Tuple[int, int, int],
    alpha: float = 0.40,
) -> Tuple[int, int, int]:
    """Blend foreground with background to create a readable lighter tint color."""
    return tuple(int(round(fg * alpha + bg * (1.0 - alpha))) for fg, bg in zip(fg_color, bg_color))


def fit_mask_to_grid(
    mask: np.ndarray,
    grid_size: int,
    coverage_threshold: float = 0.50,
    crop_to_content: bool = False,
) -> np.ndarray:
    """Fit a 2D boolean mask to an (N, N) QR grid maintaining aspect ratio and centering.

    Args:
        mask: 2D boolean array (H, W).
        grid_size: N, size of active QR matrix.
        coverage_threshold: Fraction of module cell area covered by mask to be considered 'inside' (default 0.50).
        crop_to_content: If True, crops to the bounding box of foreground pixels.

    Returns:
        np.ndarray: 2D boolean array of shape (grid_size, grid_size).
    """
    if not np.any(mask):
        return np.zeros((grid_size, grid_size), dtype=bool)

    if crop_to_content:
        rows = np.any(mask, axis=1)
        cols = np.any(mask, axis=0)
        rmin, rmax = np.where(rows)[0][[0, -1]]
        cmin, cmax = np.where(cols)[0][[0, -1]]
        cropped = mask[rmin : rmax + 1, cmin : cmax + 1]
    else:
        cropped = mask

    h, w = cropped.shape
    aspect = w / h

    # Fit into grid_size x grid_size preserving aspect ratio
    if aspect >= 1.0:
        nw = grid_size
        nh = max(1, int(round(grid_size / aspect)))
    else:
        nh = grid_size
        nw = max(1, int(round(grid_size * aspect)))

    float_cropped = cropped.astype(np.float32)
    # Area interpolation gives the fraction of coverage for each module cell
    resized = cv2.resize(float_cropped, (nw, nh), interpolation=cv2.INTER_AREA)
    fitted = resized >= coverage_threshold

    # Center in (grid_size, grid_size)
    grid_mask = np.zeros((grid_size, grid_size), dtype=bool)
    start_r = (grid_size - nh) // 2
    start_c = (grid_size - nw) // 2
    grid_mask[start_r : start_r + nh, start_c : start_c + nw] = fitted

    return grid_mask


def calculate_shape_visibility(
    image: Union[Image.Image, np.ndarray],
    grid_mask: np.ndarray,
    quiet_zone: int = 4,
    reserved_mask: Optional[np.ndarray] = None,
) -> float:
    """Compatibility name for the squint-test IoU metric."""
    return calculate_squint_metrics(image, grid_mask, quiet_zone, reserved_mask)["iou"]


def calculate_squint_metrics(
    image: Union[Image.Image, np.ndarray], grid_mask: np.ndarray,
    quiet_zone: int = 4, reserved_mask: Optional[np.ndarray] = None,
    exclude_reserved_from_iou: bool = False,
    inverse_observed_for_iou: bool = False,
    iou_valid_mask: Optional[np.ndarray] = None,
) -> Dict[str, float]:
    """Downsample and Otsu-threshold the QR, then compare its silhouette to the logo."""
    if isinstance(image, Image.Image):
        img_np = np.array(image.convert("RGB"))
    else:
        img_np = image

    gray = cv2.cvtColor(img_np, cv2.COLOR_RGB2GRAY)
    h, w = gray.shape[:2]
    n = grid_mask.shape[0]
    total_modules = n + 2 * quiet_zone
    m_px = h // total_modules

    # Crop active QR matrix (excluding quiet zone)
    start_px = quiet_zone * m_px
    end_px = (quiet_zone + n) * m_px
    active_gray = gray[start_px:end_px, start_px:end_px]

    squint_gray = cv2.resize(active_gray, (48, 48), interpolation=cv2.INTER_AREA)
    _, dark = cv2.threshold(squint_gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    observed = dark > 0
    target = cv2.resize(grid_mask.astype(np.uint8), (48, 48), interpolation=cv2.INTER_AREA) >= 0.5
    valid_iou = np.ones((48, 48), dtype=bool)
    if iou_valid_mask is not None:
        if iou_valid_mask.shape != grid_mask.shape:
            raise ValueError("IoU validity mask must match the logo grid")
        valid_iou &= cv2.resize(iou_valid_mask.astype(np.uint8), (48, 48),
                                interpolation=cv2.INTER_NEAREST) > 0
    if exclude_reserved_from_iou and reserved_mask is not None:
        valid_iou &= cv2.resize((~reserved_mask).astype(np.uint8), (48, 48),
                                interpolation=cv2.INTER_NEAREST) > 0
    observed_for_iou = ~observed if inverse_observed_for_iou else observed
    observed_for_iou &= valid_iou
    target &= valid_iou
    intersection = np.count_nonzero(observed_for_iou & target)
    union = np.count_nonzero(observed_for_iou | target)
    iou = float(intersection / union) if union else 0.0
    eval_mask = ~reserved_mask if reserved_mask is not None else np.ones_like(grid_mask, dtype=bool)
    inside = eval_mask & grid_mask
    outside = eval_mask & ~grid_mask
    module_dark = (module_density_from_image(active_gray, n) < 128)
    return {
        "iou": iou,
        "inside_dark_fraction": float(module_dark[inside].mean()) if inside.any() else 0.0,
        "outside_dark_fraction": float(module_dark[outside].mean()) if outside.any() else 0.0,
    }


def module_density_from_image(active_gray: np.ndarray, n: int) -> np.ndarray:
    return cv2.resize(active_gray, (n, n), interpolation=cv2.INTER_AREA)


def compose_qr_grid(
    qr_info: QRMatrixInfo,
    mask: np.ndarray,
    shape_strength: float = 1.0,
    coverage_threshold: float = 0.50,
) -> Tuple[np.ndarray, np.ndarray]:
    """Compose the QR modules with the fitted logo mask in cutout mode."""
    n = qr_info.size
    grid_mask = fit_mask_to_grid(mask, n, coverage_threshold=coverage_threshold)
    composed = np.zeros((n, n), dtype=bool)

    strength = max(0.0, min(1.0, float(shape_strength)))
    keep_density_outside = 1.0 - strength

    for r in range(n):
        for c in range(n):
            if qr_info.reserved_mask[r, c]:
                composed[r, c] = qr_info.matrix[r, c]
            elif grid_mask[r, c]:
                composed[r, c] = qr_info.matrix[r, c]
            else:
                if strength >= 1.0:
                    composed[r, c] = False
                elif strength <= 0.0:
                    composed[r, c] = qr_info.matrix[r, c]
                else:
                    hash_val = ((r * 37 + c * 17 + (r ^ c) * 31) % 1000) / 1000.0
                    if hash_val < keep_density_outside:
                        composed[r, c] = qr_info.matrix[r, c]
                    else:
                        composed[r, c] = False

    return composed, grid_mask


def render_contrast_qr(
    qr_info: QRMatrixInfo,
    grid_mask: np.ndarray,
    bg_style: str = "dots",
    bg_module_scale: float = 0.45,
    quiet_zone: int = 4,
    min_resolution: int = 1500,
    module_color: Union[str, Tuple[int, int, int]] = (0, 0, 0),
    background_color: Union[str, Tuple[int, int, int]] = (255, 255, 255),
    bg_tint_color: Optional[Union[str, Tuple[int, int, int]]] = None,
) -> Image.Image:
    """Render a logo-shaped QR code using contrast style.

    Guarantees:
    - EVERY QR module is retained (zero modules are deleted).
    - Inside logo mask: full-size dark modules (scale 1.0).
    - Outside logo mask:
        - If bg_style == 'dots': smaller dark dots (size = bg_module_scale, centered).
        - If bg_style == 'tint': full-size modules with lighter tint color.
    - Reserved patterns (finders, timing, alignment, format, version): ALWAYS full size and full dark.
    - Quiet zone: 4 modules clean background.
    """
    n = qr_info.size
    total_modules = n + 2 * quiet_zone

    m_px = max(1, int(np.ceil(min_resolution / total_modules)))
    total_px = total_modules * m_px

    fg_rgb = parse_color(module_color)
    bg_rgb = parse_color(background_color)
    if bg_tint_color is not None:
        tint_rgb = parse_color(bg_tint_color)
    else:
        tint_rgb = blend_tint_color(fg_rgb, bg_rgb, alpha=0.45)

    # Initialize full background canvas
    img = np.zeros((total_px, total_px, 3), dtype=np.uint8)
    img[:, :] = bg_rgb

    # Dot sizing for outside modules
    scale = max(0.20, min(1.0, float(bg_module_scale)))
    dot_px = max(1, int(round(m_px * scale)))
    dot_offset = (m_px - dot_px) // 2

    for r in range(n):
        for c in range(n):
            if not qr_info.matrix[r, c]:
                # Light module: remains background
                continue

            pr = (r + quiet_zone) * m_px
            pc = (c + quiet_zone) * m_px

            if qr_info.reserved_mask[r, c] or grid_mask[r, c]:
                # Full-size dark module
                img[pr : pr + m_px, pc : pc + m_px] = fg_rgb
            else:
                # Outside dark module
                if bg_style == "tint":
                    img[pr : pr + m_px, pc : pc + m_px] = tint_rgb
                else:
                    # 'dots' style (centered smaller dot)
                    r_start = pr + dot_offset
                    c_start = pc + dot_offset
                    img[r_start : r_start + dot_px, c_start : c_start + dot_px] = fg_rgb

    return Image.fromarray(img, mode="RGB")


def render_high_res_qr(
    composed_grid: np.ndarray,
    quiet_zone: int = 4,
    min_resolution: int = 1500,
    module_color: Union[str, Tuple[int, int, int]] = (0, 0, 0),
    background_color: Union[str, Tuple[int, int, int]] = (255, 255, 255),
    module_gradient: Optional[Tuple[str, str]] = None,
    caption: Optional[str] = None,
    alignment_pattern_mask: Optional[np.ndarray] = None,
    pattern_accent_color: Optional[str] = None,
) -> Image.Image:
    """Render a cutout-style composed grid into high resolution with crisp square modules."""
    n = composed_grid.shape[0]
    total_modules = n + 2 * quiet_zone

    m = max(1, int(np.ceil(min_resolution / total_modules)))
    total_px = total_modules * m

    padded = np.pad(composed_grid, quiet_zone, mode="constant", constant_values=False)
    expanded = np.repeat(np.repeat(padded, m, axis=0), m, axis=1)

    fg_rgb = parse_color(module_color)
    bg_rgb = parse_color(background_color)

    footer_px = m * 2 if caption else 0
    img_array = np.zeros((total_px + footer_px, total_px, 3), dtype=np.uint8)
    img_array[:, :] = bg_rgb
    if module_gradient:
        start, end = (np.asarray(parse_color(c), dtype=np.float32) for c in module_gradient)
        ramp = np.linspace(start, end, total_px, dtype=np.uint8)
        img_array[:total_px][expanded] = np.broadcast_to(ramp, (total_px, total_px, 3))[expanded]
    else:
        img_array[:total_px][expanded] = fg_rgb
    if alignment_pattern_mask is not None and pattern_accent_color:
        if alignment_pattern_mask.shape != composed_grid.shape:
            raise ValueError("alignment pattern mask must match the QR grid")
        padded_alignment = np.pad(alignment_pattern_mask, quiet_zone, mode="constant", constant_values=False)
        expanded_alignment = np.repeat(np.repeat(padded_alignment, m, axis=0), m, axis=1)
        accent_area = expanded & expanded_alignment
        img_array[:total_px][accent_area] = parse_color(pattern_accent_color)
    image = Image.fromarray(img_array, mode="RGB")
    if caption:
        from PIL import ImageDraw, ImageFont
        draw = ImageDraw.Draw(image)
        try:
            font = ImageFont.truetype("arial.ttf", max(10, m // 2))
        except OSError:
            font = ImageFont.load_default()
        box = draw.textbbox((0, 0), caption, font=font)
        x = max(0, (total_px - (box[2] - box[0])) // 2)
        draw.text((x, total_px + max(1, (footer_px - (box[3] - box[1])) // 2)), caption,
                  fill=fg_rgb, font=font)
    return image


def export_svg(
    composed_grid: np.ndarray,
    quiet_zone: int = 4,
    module_color: str = "#000000",
    background_color: str = "#FFFFFF",
    grid_mask: Optional[np.ndarray] = None,
    render_style: str = "cutout",
    bg_module_scale: float = 0.45,
    module_gradient: Optional[Tuple[str, str]] = None,
    caption: Optional[str] = None,
    alignment_pattern_mask: Optional[np.ndarray] = None,
    pattern_accent_color: Optional[str] = None,
) -> str:
    """Export the composed QR grid as an SVG string."""
    n = composed_grid.shape[0]
    total_modules = n + 2 * quiet_zone

    footer = 2 if caption else 0
    dwg = svgwrite.Drawing(size=(f"{total_modules}0px", f"{total_modules + footer}0px"), profile="tiny")
    dwg.viewbox(0, 0, total_modules, total_modules + footer)

    fill = module_color
    if module_gradient:
        gradient = dwg.linearGradient(start=(0, 0), end=(1, 0), id="module-gradient")
        gradient.add_stop_color(0, module_gradient[0])
        gradient.add_stop_color(1, module_gradient[1])
        dwg.defs.add(gradient)
        fill = "url(#module-gradient)"

    dwg.add(dwg.rect(insert=(0, 0), size=(total_modules, total_modules + footer), fill=background_color))

    padded = np.pad(composed_grid, quiet_zone, mode="constant", constant_values=False)
    padded_alignment = (np.pad(alignment_pattern_mask, quiet_zone, mode="constant", constant_values=False)
                        if alignment_pattern_mask is not None else None)
    if alignment_pattern_mask is not None and alignment_pattern_mask.shape != composed_grid.shape:
        raise ValueError("alignment pattern mask must match the QR grid")
    for r in range(total_modules):
        for c in range(total_modules):
            if padded[r, c]:
                module_fill = (pattern_accent_color if pattern_accent_color and padded_alignment is not None
                               and padded_alignment[r, c] else fill)
                # If contrast style and outside mask
                if (
                    render_style == "contrast"
                    and grid_mask is not None
                    and quiet_zone <= r < quiet_zone + n
                    and quiet_zone <= c < quiet_zone + n
                    and not grid_mask[r - quiet_zone, c - quiet_zone]
                ):
                    dot_s = bg_module_scale
                    offset = (1.0 - dot_s) / 2.0
                    dwg.add(dwg.rect(insert=(c + offset, r + offset), size=(dot_s, dot_s), fill=module_fill))
                else:
                    dwg.add(dwg.rect(insert=(c, r), size=(1, 1), fill=module_fill))

    if caption:
        dwg.add(dwg.text(caption, insert=(total_modules / 2, total_modules + 1.45),
                         text_anchor="middle", font_size=0.7, fill=module_color))

    return dwg.tostring()
