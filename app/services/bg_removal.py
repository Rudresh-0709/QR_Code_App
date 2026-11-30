"""Background removal middleware for extracting clean silhouettes from arbitrary logos."""

from __future__ import annotations

from typing import Optional, Tuple
import cv2
import numpy as np
from PIL import Image, ImageColor


def auto_detect_background_color(image: Image.Image) -> Tuple[int, int, int]:
    """Sample perimeter border pixels to determine the dominant exterior background color."""
    rgb = np.asarray(image.convert("RGB"), dtype=np.uint8)
    h, w, _ = rgb.shape

    # Sample top, bottom, left, right borders
    border_pixels = np.concatenate(
        [rgb[0, :], rgb[h - 1, :], rgb[:, 0], rgb[:, w - 1]], axis=0
    )
    # Median is robust against small border noise or logos touching the edge
    median_color = np.median(border_pixels, axis=0).astype(int)
    return int(median_color[0]), int(median_color[1]), int(median_color[2])


def remove_background(
    image: Image.Image,
    target_color: Optional[str] = None,
    tolerance: int = 24,
    invert: bool = False,
    edge_feathering: bool = True,
) -> Tuple[Image.Image, np.ndarray]:
    """Extract transparent silhouette from image using border flood-fill and color tolerance.

    Args:
        image: Source PIL Image (RGB, RGBA, etc.).
        target_color: Hex color string (e.g. '#FFFFFF'), or None / 'auto' for auto-detection.
        tolerance: Color distance tolerance (0 to 100, default 24).
        invert: If True, inverts the foreground/background mask.
        edge_feathering: If True, applies gentle antialiasing to the alpha boundary.

    Returns:
        Tuple of (transparent_RGBA_Image, 2D_boolean_mask).
    """
    rgba = np.asarray(image.convert("RGBA"), dtype=np.uint8)
    rgb = rgba[..., :3]
    alpha = rgba[..., 3]
    h, w, _ = rgb.shape

    # Check if the image already has significant non-trivial alpha transparency
    has_native_alpha = bool(np.any(alpha < 240))

    if has_native_alpha and (not target_color or target_color.lower() == "none"):
        # Image already has transparent background
        mask = alpha > 128
    else:
        # Determine background color to key out
        if target_color and target_color.lower() not in ("auto", "none"):
            try:
                bg_rgb = np.asarray(ImageColor.getrgb(target_color)[:3], dtype=np.int32)
            except Exception:
                bg_rgb = np.asarray(auto_detect_background_color(image), dtype=np.int32)
        else:
            bg_rgb = np.asarray(auto_detect_background_color(image), dtype=np.int32)

        # Compute Euclidean color distance from the target background color
        diff = rgb.astype(np.int32) - bg_rgb
        dist_sq = np.sum(diff * diff, axis=2)
        tol_sq = tolerance * tolerance

        # Identify candidate background pixels
        is_bg_candidate = (dist_sq <= tol_sq).astype(np.uint8)

        # Use boundary-seeded flood fill so internal white shapes are protected
        # (e.g., white eyes or letters inside a dark contour won't be erased)
        flood_mask = np.zeros((h + 2, w + 2), dtype=np.uint8)
        # Seeds at four corners and edge midpoints
        seeds = [
            (0, 0),
            (w - 1, 0),
            (0, h - 1),
            (w - 1, h - 1),
            (w // 2, 0),
            (w // 2, h - 1),
            (0, h // 2),
            (w - 1, h // 2),
        ]
        for sx, sy in seeds:
            if is_bg_candidate[sy, sx] == 1:
                cv2.floodFill(is_bg_candidate, flood_mask, (sx, sy), 2)

        # Pixels marked with 2 are confirmed exterior background
        exterior_bg = is_bg_candidate == 2
        mask = ~exterior_bg

    if invert:
        mask = ~mask

    # Morphological cleanup: remove single-pixel specks and bridge tiny gaps
    mask_uint8 = (mask.astype(np.uint8) * 255)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    cleaned = cv2.morphologyEx(mask_uint8, cv2.MORPH_OPEN, kernel)
    cleaned = cv2.morphologyEx(cleaned, cv2.MORPH_CLOSE, kernel)

    if edge_feathering:
        # Soft antialiased boundary
        alpha_channel = cv2.GaussianBlur(cleaned, (3, 3), 0)
    else:
        alpha_channel = cleaned

    boolean_mask = cleaned > 128

    out_rgba = rgba.copy()
    out_rgba[..., 3] = alpha_channel
    out_image = Image.fromarray(out_rgba, mode="RGBA")

    return out_image, boolean_mask
