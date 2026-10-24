"""Silhouette extraction and aspect-preserving mask scaling."""

from __future__ import annotations

from typing import Sequence

import cv2
import numpy as np
from PIL import Image, ImageColor


class ShapeMaskProcessor:
    """Build a binary silhouette without modifying the supplied image."""

    @staticmethod
    def extract(
        image: Image.Image,
        *,
        alpha_threshold: int = 8,
        remove_background_color: str | None = None,
        background_color_tolerance: int = 24,
        foreground_luma_threshold: int | None = None,
    ) -> np.ndarray:
        rgba = np.asarray(image.convert("RGBA"), dtype=np.uint8)
        rgb = rgba[..., :3]
        alpha = rgba[..., 3]

        has_alpha_channel = image.mode in {"RGBA", "LA"} or (
            image.mode == "P" and "transparency" in image.info
        )
        visible = alpha > alpha_threshold

        if remove_background_color is not None:
            background = np.asarray(ImageColor.getrgb(remove_background_color)[:3], dtype=np.int16)
            # Squared RGB distance can reach 3 * 255**2, so int16 would overflow.
            delta = rgb.astype(np.int32) - background.astype(np.int32)
            distance_squared = np.sum(delta * delta, axis=2)
            tolerance_squared = background_color_tolerance * background_color_tolerance
            return visible & (distance_squared > tolerance_squared)

        if foreground_luma_threshold is not None:
            gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
            return visible & (gray < foreground_luma_threshold)

        if has_alpha_channel:
            return visible

        # Without transparency or an explicit removal rule, the entire raster is the shape.
        return np.ones(alpha.shape, dtype=bool)

    @staticmethod
    def extract_coverage(
        image: Image.Image,
        *,
        alpha_threshold: int = 8,
        remove_background_color: str | None = None,
        background_color_tolerance: int = 24,
        foreground_luma_threshold: int | None = None,
    ) -> np.ndarray:
        """Return 8-bit shape membership for refinement, independent of source opacity."""
        visible = ShapeMaskProcessor.extract(
            image,
            alpha_threshold=alpha_threshold,
            remove_background_color=remove_background_color,
            background_color_tolerance=background_color_tolerance,
            foreground_luma_threshold=foreground_luma_threshold,
        )
        # Alpha defines the logo boundary; its maximum value is not used as
        # paint opacity so a partially transparent source still yields an
        # opaque QR fill with antialiased edges.
        return visible.astype(np.uint8) * 255

    @staticmethod
    def refine_coverage(
        coverage: np.ndarray,
        *,
        edge_smoothing: bool = True,
        mask_upscale_factor: int = 4,
    ) -> np.ndarray:
        """Refine binary pixel-art contours and retain existing soft alpha edges."""
        if coverage.ndim != 2 or not coverage.size:
            raise ValueError("The source silhouette must be a non-empty 2D coverage mask.")
        if not 1 <= mask_upscale_factor <= 16:
            raise ValueError("mask_upscale_factor must be between 1 and 16.")
        alpha = np.clip(coverage, 0, 255).astype(np.uint8)
        if not edge_smoothing or mask_upscale_factor == 1:
            return alpha

        binary = (alpha == 0) | (alpha == 255)
        if not bool(np.all(binary)):
            # The source already contains fractional edge coverage. Preserve it
            # instead of thresholding it back into a staircase.
            return alpha

        factor = mask_upscale_factor
        high_h, high_w = alpha.shape[0] * factor, alpha.shape[1] * factor
        high = np.zeros((high_h, high_w), dtype=np.uint8)
        contours, hierarchy = cv2.findContours(
            (alpha > 0).astype(np.uint8), cv2.RETR_TREE, cv2.CHAIN_APPROX_NONE
        )
        if not contours:
            return alpha

        hierarchy_row = hierarchy[0]
        def contour_depth(index: int) -> int:
            depth = 0
            parent = int(hierarchy_row[index][3])
            while parent >= 0:
                depth += 1
                parent = int(hierarchy_row[parent][3])
            return depth

        for index in sorted(range(len(contours)), key=contour_depth):
            contour = contours[index]
            points = contour[:, 0, :].astype(np.float32)
            if len(points) >= 8:
                following = np.roll(points, -1, axis=0)
                first = points * 0.75 + following * 0.25
                second = points * 0.25 + following * 0.75
                points = np.stack((first, second), axis=1).reshape(-1, 2)
            # Contour coordinates refer to source pixel centers. Mapping those
            # centers into the enlarged raster leaves subpixel room for smooth
            # curves when the mask is reduced to the requested output size.
            points = np.rint((points + 0.5) * factor - 0.5).astype(np.int32)
            depth = contour_depth(index)
            color = 255 if depth % 2 == 0 else 0
            cv2.fillPoly(high, [points], color, lineType=cv2.LINE_AA)

        refined = Image.fromarray(high, mode="L").resize(
            (alpha.shape[1], alpha.shape[0]), resample=Image.Resampling.LANCZOS
        )
        return np.asarray(refined, dtype=np.uint8)

    @staticmethod
    def scale_coverage_to_canvas(
        coverage: np.ndarray,
        output_resolution: int | tuple[int, int],
    ) -> np.ndarray:
        """Scale a soft mask without distortion and center it on the output canvas."""
        if coverage.ndim != 2 or not coverage.size:
            raise ValueError("The source silhouette must be a non-empty 2D coverage mask.")
        source_h, source_w = coverage.shape
        if isinstance(output_resolution, int):
            target_w = output_resolution
            target_h = max(1, round(source_h * target_w / source_w))
        else:
            target_w, target_h = output_resolution
        if target_w < 1 or target_h < 1:
            raise ValueError("Output dimensions must be positive.")

        scale = min(target_w / source_w, target_h / source_h)
        scaled_w = max(1, min(target_w, round(source_w * scale)))
        scaled_h = max(1, min(target_h, round(source_h * scale)))
        resized = Image.fromarray(coverage.astype(np.uint8), mode="L").resize(
            (scaled_w, scaled_h), resample=Image.Resampling.LANCZOS
        )
        canvas = np.zeros((target_h, target_w), dtype=np.uint8)
        left = (target_w - scaled_w) // 2
        top = (target_h - scaled_h) // 2
        canvas[top : top + scaled_h, left : left + scaled_w] = np.asarray(resized)
        return canvas

    @staticmethod
    def scale_to_canvas(
        mask: np.ndarray,
        output_resolution: int | tuple[int, int],
    ) -> np.ndarray:
        """Scale a mask with nearest-neighbor sampling and center it without distortion."""
        if mask.ndim != 2 or not mask.size:
            raise ValueError("The source silhouette must be a non-empty 2D mask.")
        source_h, source_w = mask.shape
        if isinstance(output_resolution, int):
            target_w = output_resolution
            target_h = max(1, round(source_h * target_w / source_w))
        else:
            target_w, target_h = output_resolution

        scale = min(target_w / source_w, target_h / source_h)
        scaled_w = max(1, min(target_w, round(source_w * scale)))
        scaled_h = max(1, min(target_h, round(source_h * scale)))
        resized = Image.fromarray(mask.astype(np.uint8) * 255, mode="L").resize(
            (scaled_w, scaled_h), resample=Image.Resampling.NEAREST
        )
        canvas = np.zeros((target_h, target_w), dtype=bool)
        left = (target_w - scaled_w) // 2
        top = (target_h - scaled_h) // 2
        canvas[top : top + scaled_h, left : left + scaled_w] = np.asarray(resized) > 0
        return canvas

    @staticmethod
    def erode_for_padding(mask: np.ndarray, padding_px: int) -> np.ndarray:
        if padding_px <= 0:
            return mask.copy()
        kernel_size = 2 * padding_px + 1
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (kernel_size, kernel_size))
        eroded = cv2.erode(
            mask.astype(np.uint8),
            kernel,
            borderType=cv2.BORDER_CONSTANT,
            borderValue=0,
        )
        return eroded.astype(bool)
