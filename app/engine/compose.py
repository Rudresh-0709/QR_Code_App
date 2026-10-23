"""Module for fitting the logo mask to the QR grid, composing modules with shape_strength,
and rendering high-resolution crisp square modules.
"""

from typing import Tuple, Union, Optional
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
    }
    return named.get(color_str.lower(), (0, 0, 0))


def fit_mask_to_grid(
    mask: np.ndarray,
    grid_size: int,
    coverage_threshold: float = 0.35,
    crop_to_content: bool = True,
) -> np.ndarray:
    """Fit a 2D boolean mask to an (N, N) QR grid maintaining aspect ratio and centering.

    Args:
        mask: 2D boolean array (H, W).
        grid_size: N, size of active QR matrix.
        coverage_threshold: Fraction of module area that must be covered by mask to be considered 'inside'.
        crop_to_content: If True, crops to the bounding box of foreground pixels.

    Returns:
        np.ndarray: 2D boolean array of shape (grid_size, grid_size).
    """
    if not np.any(mask):
        # Empty mask
        return np.zeros((grid_size, grid_size), dtype=bool)

    if crop_to_content:
        # Find bounding box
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


def compose_qr_grid(
    qr_info: QRMatrixInfo,
    mask: np.ndarray,
    shape_strength: float = 1.0,
    coverage_threshold: float = 0.35,
) -> Tuple[np.ndarray, np.ndarray]:
    """Compose the QR modules with the fitted logo mask.

    Guarantees:
    - ISO/IEC 18004 reserved patterns (finders, separators, timing, alignment, format, version)
      are ALWAYS drawn exactly as mandated by the QR matrix.
    - Inside the logo mask: data modules are drawn normally.
    - Outside the logo mask:
        - at shape_strength = 1.0: modules outside are omitted (rendered as background).
        - at shape_strength = 0.0: normal square QR (all modules outside are retained).
        - at 0.0 < shape_strength < 1.0: a fraction (1.0 - shape_strength) of modules outside
          is retained deterministically to ensure scannability.

    Returns:
        Tuple[np.ndarray, np.ndarray]: (composed_grid, grid_mask), both shape (N, N).
    """
    n = qr_info.size
    grid_mask = fit_mask_to_grid(mask, n, coverage_threshold=coverage_threshold)
    composed = np.zeros((n, n), dtype=bool)

    strength = max(0.0, min(1.0, float(shape_strength)))
    keep_density_outside = 1.0 - strength

    for r in range(n):
        for c in range(n):
            if qr_info.reserved_mask[r, c]:
                # ALWAYS drawn according to QR spec
                composed[r, c] = qr_info.matrix[r, c]
            elif grid_mask[r, c]:
                # Inside logo: drawn normally
                composed[r, c] = qr_info.matrix[r, c]
            else:
                # Outside logo
                if strength >= 1.0:
                    composed[r, c] = False
                elif strength <= 0.0:
                    composed[r, c] = qr_info.matrix[r, c]
                else:
                    # Deterministic hash for uniform spatial distribution
                    hash_val = ((r * 37 + c * 17 + (r ^ c) * 31) % 1000) / 1000.0
                    if hash_val < keep_density_outside:
                        composed[r, c] = qr_info.matrix[r, c]
                    else:
                        composed[r, c] = False

    return composed, grid_mask


def render_high_res_qr(
    composed_grid: np.ndarray,
    quiet_zone: int = 4,
    min_resolution: int = 1500,
    module_color: Union[str, Tuple[int, int, int]] = (0, 0, 0),
    background_color: Union[str, Tuple[int, int, int]] = (255, 255, 255),
) -> Image.Image:
    """Render the composed grid into a high-resolution PIL Image with crisp square modules.

    Args:
        composed_grid: (N, N) boolean array.
        quiet_zone: Number of modules for quiet zone on each border (default 4).
        min_resolution: Minimum output image dimension in pixels (at least 1500px).
        module_color: Color of dark modules (hex string or RGB tuple).
        background_color: Color of light modules and quiet zone (hex string or RGB tuple).

    Returns:
        PIL Image with dimensions >= min_resolution x min_resolution.
    """
    n = composed_grid.shape[0]
    total_modules = n + 2 * quiet_zone

    # Calculate integer scale factor M to meet or exceed min_resolution
    m = max(1, int(np.ceil(min_resolution / total_modules)))
    total_px = total_modules * m

    # Pad quiet zone with False (background)
    padded = np.pad(composed_grid, quiet_zone, mode="constant", constant_values=False)

    # Expand each module into an M x M square block
    expanded = np.repeat(np.repeat(padded, m, axis=0), m, axis=1)

    fg_rgb = parse_color(module_color)
    bg_rgb = parse_color(background_color)

    # Construct RGB array
    img_array = np.zeros((total_px, total_px, 3), dtype=np.uint8)
    img_array[expanded] = fg_rgb
    img_array[~expanded] = bg_rgb

    return Image.fromarray(img_array, mode="RGB")


def export_svg(
    composed_grid: np.ndarray,
    quiet_zone: int = 4,
    module_color: str = "#000000",
    background_color: str = "#FFFFFF",
) -> str:
    """Export the composed QR grid as an SVG string."""
    n = composed_grid.shape[0]
    total_modules = n + 2 * quiet_zone

    dwg = svgwrite.Drawing(size=(f"{total_modules}0px", f"{total_modules}0px"), profile="tiny")
    dwg.viewbox(0, 0, total_modules, total_modules)

    # Background
    dwg.add(dwg.rect(insert=(0, 0), size=(total_modules, total_modules), fill=background_color))

    # Dark modules
    padded = np.pad(composed_grid, quiet_zone, mode="constant", constant_values=False)
    for r in range(total_modules):
        for c in range(total_modules):
            if padded[r, c]:
                dwg.add(dwg.rect(insert=(c, r), size=(1, 1), fill=module_color))

    return dwg.tostring()
