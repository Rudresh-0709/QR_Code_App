"""Module for loading logos, converting to grayscale binary masks, and cleaning up shapes."""

import io
from typing import Optional, Union
import numpy as np
from PIL import Image
import cv2

try:
    import cairosvg
except ImportError:
    cairosvg = None


def load_image_from_bytes(image_bytes: bytes, filename: Optional[str] = None) -> Image.Image:
    """Load an image from bytes, supporting PNG, JPG, WEBP, and SVG."""
    is_svg = False
    if filename and filename.lower().endswith(".svg"):
        is_svg = True
    else:
        # Check start of byte stream for svg markers
        stripped = image_bytes.lstrip()[:100].lower()
        if stripped.startswith(b"<svg") or stripped.startswith(b"<?xml"):
            is_svg = True

    if is_svg:
        if cairosvg is None:
            raise RuntimeError("CairoSVG is required to process SVG images.")
        png_bytes = cairosvg.svg2png(bytestring=image_bytes)
        return Image.open(io.BytesIO(png_bytes)).convert("RGBA")

    # Raster formats: PNG, JPG, WEBP, etc.
    img = Image.open(io.BytesIO(image_bytes))
    return img


def process_logo_mask(
    image: Image.Image,
    threshold: Optional[int] = None,
    invert: bool = False,
    use_alpha: bool = True,
    min_speck_size: int = 15,
    close_kernel_size: int = 3,
) -> np.ndarray:
    """Process an image into a clean 2D boolean mask where True indicates foreground (inside shape).

    Args:
        image: PIL Image object.
        threshold: 0-255 threshold value. If None or < 0, Otsu thresholding is applied.
        invert: If True, inverts the resulting foreground/background.
        use_alpha: If True and the image has non-trivial alpha transparency, uses alpha as shape.
        min_speck_size: Minimum connected component area in pixels to keep (removes tiny specks).
        close_kernel_size: Kernel size for morphological closing to thicken thin parts (0 to disable).

    Returns:
        np.ndarray: 2D boolean array of shape (H, W).
    """
    has_alpha = image.mode in ("RGBA", "LA") or (image.mode == "P" and "transparency" in image.info)

    if has_alpha:
        img_rgba = image.convert("RGBA")
        alpha = np.array(img_rgba.split()[-1])
        alpha_has_transparency = bool(np.any(alpha < 250))
    else:
        img_rgba = image.convert("RGBA")
        alpha = None
        alpha_has_transparency = False

    if use_alpha and alpha_has_transparency and alpha is not None:
        # Alpha channel defines the logo silhouette
        binary = (alpha > 128).astype(np.uint8) * 255
    else:
        # Flatten transparency onto white background
        white_bg = Image.new("RGBA", img_rgba.size, (255, 255, 255, 255))
        flattened = Image.alpha_composite(white_bg, img_rgba).convert("RGB")
        gray = cv2.cvtColor(np.array(flattened), cv2.COLOR_RGB2GRAY)

        if threshold is None or threshold < 0:
            # Otsu thresholding: dark pixels (logo foreground) become 255
            _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
        else:
            # User defined threshold: pixels darker than threshold are foreground
            binary = (gray < threshold).astype(np.uint8) * 255

    # Invert if requested
    if invert:
        binary = cv2.bitwise_not(binary)

    # Cleanup: remove tiny specks using connected components
    if min_speck_size > 0:
        num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(binary, connectivity=8)
        for label in range(1, num_labels):
            area = stats[label, cv2.CC_STAT_AREA]
            if area < min_speck_size:
                binary[labels == label] = 0

    # Cleanup: morphological closing to bridge gaps and thicken thin petals/lines
    if close_kernel_size > 1:
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (close_kernel_size, close_kernel_size))
        binary = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, kernel)

    return binary > 0
