"""Tile one QR raster across a canvas, then clip the result to a silhouette."""

from __future__ import annotations

import json
import math
import numpy as np
from PIL import Image, ImageColor, ImageFilter

from .models import QRPlacement


class MultiQRRenderer:
    @staticmethod
    def render_tiled(
        silhouette_mask: np.ndarray,
        placements: list[QRPlacement],
        qr_tile: Image.Image,
        *,
        foreground: str,
        background: str,
        transparent_background: bool,
        decorative_mask: np.ndarray | None = None,
        gradient_enabled: bool = False,
        gradient_colors: tuple[str, str] = ("#000000", "#000000"),
        gradient_background_colors: tuple[str, str] = ("#FFFFFF", "#FFFFFF"),
        region_color_mode: str = "vertical_gradient",
        color_mode: str = "custom",
        custom_color_type: str = "gradient",
        solid_color: str = "#000000",
        gradient_type: str = "linear",
        gradient_angle: float = 90.0,
        gradient_stops_json: str | None = None,
        source_logo: Image.Image | None = None,
        original_color_saturation: float = 1.0,
        original_color_brightness: float = 1.0,
        original_color_contrast: float = 1.0,
        original_color_smoothing: float = 0.0,
        functional_qr_image: Image.Image | None = None,
        functional_placement: tuple[int, int] | None = None,
        clearance_mask: np.ndarray | None = None,
    ) -> Image.Image:
        height, width = silhouette_mask.shape
        pattern = Image.new("L", (width, height), 255)
        for placement in placements:
            if qr_tile.size != (placement.size_px, placement.size_px):
                raise ValueError("QR tile dimensions do not match their repeated placement.")
            # PIL clips negative and off-canvas coordinates, allowing edge tiles
            # to be cut naturally after the logo mask is applied.
            pattern.paste(qr_tile, (placement.x, placement.y))

        # Silence decorative tiles where functional QR clearance is reserved
        if clearance_mask is not None and np.any(clearance_mask):
            pattern_arr = np.asarray(pattern, dtype=np.uint8).copy()
            pattern_arr[clearance_mask] = 255
            pattern = Image.fromarray(pattern_arr, mode="L")

        coverage = np.asarray(silhouette_mask)
        if coverage.dtype == np.bool_:
            coverage = coverage.astype(np.uint8) * 255
        else:
            coverage = np.clip(coverage, 0, 255).astype(np.uint8)
        inside = coverage > 0
        pixels, dark_colors, _ = MultiQRRenderer._colorize(
            np.asarray(pattern, dtype=np.uint8),
            region=inside,
            foreground=foreground,
            background=background,
            gradient_enabled=gradient_enabled,
            gradient_colors=gradient_colors,
            gradient_background_colors=gradient_background_colors,
            region_color_mode=region_color_mode,
            color_mode=color_mode,
            custom_color_type=custom_color_type,
            solid_color=solid_color,
            gradient_type=gradient_type,
            gradient_angle=gradient_angle,
            gradient_stops_json=gradient_stops_json,
            source_logo=source_logo,
            original_color_saturation=original_color_saturation,
            original_color_brightness=original_color_brightness,
            original_color_contrast=original_color_contrast,
            original_color_smoothing=original_color_smoothing,
        )
        if decorative_mask is not None and np.any(decorative_mask):
            pixels[decorative_mask] = dark_colors[decorative_mask]

        if transparent_background:
            rgba = np.zeros((height, width, 4), dtype=np.uint8)
            # Opacity follows QR ink as well as silhouette coverage, leaving light
            # modules, finder holes and tile gaps transparent (without white fringes).
            ink = 1.0 - np.asarray(pattern, dtype=np.float32) / 255.0
            if decorative_mask is not None:
                ink[decorative_mask] = 1.0
            rgba[..., :3] = np.rint(dark_colors).clip(0, 255).astype(np.uint8)
            rgba[..., 3] = np.rint(coverage.astype(np.float32) * ink).astype(np.uint8)
            base_img = Image.fromarray(rgba, mode="RGBA")
        else:
            canvas_background = np.asarray(ImageColor.getrgb(background)[:3], dtype=np.float32)
            alpha = coverage.astype(np.float32)[..., None] / 255.0
            composited = np.rint(pixels.astype(np.float32) * alpha + canvas_background * (1 - alpha))
            composited[~inside] = canvas_background
            base_img = Image.fromarray(composited.clip(0, 255).astype(np.uint8), mode="RGB")

        # Composite functional QR image if provided
        if functional_qr_image is not None and functional_placement is not None:
            fx, fy = functional_placement
            if base_img.mode != "RGBA":
                base_img = base_img.convert("RGBA")
            base_img.alpha_composite(functional_qr_image.convert("RGBA"), (fx, fy))
            if not transparent_background:
                canvas_background = np.asarray(ImageColor.getrgb(background)[:3], dtype=np.uint8)
                rgb_arr = np.asarray(base_img.convert("RGB")).copy()
                rgb_arr[~inside] = canvas_background
                return Image.fromarray(rgb_arr, mode="RGB")
            else:
                rgba_arr = np.asarray(base_img).copy()
                rgba_arr[..., 3][~inside] = 0
                return Image.fromarray(rgba_arr, mode="RGBA")

        return base_img

    @staticmethod
    def colorize_mask_tile(
        mask_tile: Image.Image,
        *,
        foreground: str,
        background: str,
        gradient_enabled: bool,
        gradient_colors: tuple[str, str],
        gradient_background_colors: tuple[str, str],
        region_color_mode: str,
    ) -> Image.Image:
        mask = np.asarray(mask_tile.convert("L"), dtype=np.uint8)
        pixels, _, _ = MultiQRRenderer._colorize(
            mask,
            region=None,
            foreground=foreground,
            background=background,
            gradient_enabled=gradient_enabled,
            gradient_colors=gradient_colors,
            gradient_background_colors=gradient_background_colors,
            region_color_mode=region_color_mode,
        )
        return Image.fromarray(pixels, mode="RGB")

    @staticmethod
    def _colorize(
        mask: np.ndarray,
        *,
        region: np.ndarray | None,
        foreground: str,
        background: str,
        gradient_enabled: bool,
        gradient_colors: tuple[str, str],
        gradient_background_colors: tuple[str, str],
        region_color_mode: str,
        color_mode: str = "custom",
        custom_color_type: str = "gradient",
        solid_color: str = "#000000",
        gradient_type: str = "linear",
        gradient_angle: float = 90.0,
        gradient_stops_json: str | None = None,
        source_logo: Image.Image | None = None,
        original_color_saturation: float = 1.0,
        original_color_brightness: float = 1.0,
        original_color_contrast: float = 1.0,
        original_color_smoothing: float = 0.0,
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        height, width = mask.shape
        solid_background = np.asarray(ImageColor.getrgb(background)[:3], dtype=np.float32)

        # MODE 1: Original Image Colors spatially sampled from source logo
        if color_mode == "original_image" and source_logo is not None:
            # Resize source logo to canvas resolution
            resized = source_logo.resize((width, height), Image.Resampling.BILINEAR)
            if original_color_smoothing > 0.01:
                blur_radius = float(original_color_smoothing * 12.0)
                resized = resized.filter(ImageFilter.GaussianBlur(radius=blur_radius))

            src_rgb = np.asarray(resized.convert("RGB"), dtype=np.float32)

            # Brightness adjustment
            if original_color_brightness != 1.0:
                src_rgb = src_rgb * original_color_brightness

            # Contrast adjustment
            if original_color_contrast != 1.0:
                src_rgb = (src_rgb - 128.0) * original_color_contrast + 128.0

            # Saturation adjustment
            if original_color_saturation != 1.0:
                lum = 0.299 * src_rgb[..., 0] + 0.587 * src_rgb[..., 1] + 0.114 * src_rgb[..., 2]
                src_rgb = lum[..., None] + (src_rgb - lum[..., None]) * original_color_saturation

            src_rgb = np.clip(src_rgb, 0, 255)

            # Scannability contrast guarantee:
            # Scale dark modules to guarantee high contrast (luminance <= 60) against light background
            lum_calc = 0.2126 * src_rgb[..., 0] + 0.7152 * src_rgb[..., 1] + 0.0722 * src_rgb[..., 2]
            scale_factor = np.clip(55.0 / (lum_calc + 1e-4), 0.15, 0.65)
            dark = np.clip(src_rgb * scale_factor[..., None], 0, 160)
            light = np.broadcast_to(solid_background, (height, width, 3)).copy()

        # MODE 2: Custom Colors (Solid or Multi-stop Gradient)
        elif color_mode == "custom" and custom_color_type == "solid":
            col = np.asarray(ImageColor.getrgb(solid_color or foreground)[:3], dtype=np.float32)
            dark = np.broadcast_to(col, (height, width, 3)).copy()
            light = np.broadcast_to(solid_background, (height, width, 3)).copy()

        elif not gradient_enabled:
            solid_fg = np.asarray(ImageColor.getrgb(foreground)[:3], dtype=np.float32)
            dark = np.broadcast_to(solid_fg, (height, width, 3)).copy()
            light = np.broadcast_to(solid_background, (height, width, 3)).copy()

        else:
            # Gradient mode (Multi-stop or Two-stop)
            # Parse stops if provided
            stops: list[tuple[float, np.ndarray]] = []
            if gradient_stops_json:
                try:
                    parsed = json.loads(gradient_stops_json)
                    if isinstance(parsed, list) and len(parsed) >= 2:
                        for item in parsed:
                            offset = float(item.get("offset", 0.0))
                            c = np.asarray(ImageColor.getrgb(item["color"])[:3], dtype=np.float32)
                            stops.append((offset, c))
                        stops.sort(key=lambda s: s[0])
                except Exception:
                    stops = []

            if len(stops) < 2:
                stops = [
                    (0.0, np.asarray(ImageColor.getrgb(gradient_colors[0])[:3], dtype=np.float32)),
                    (1.0, np.asarray(ImageColor.getrgb(gradient_colors[1])[:3], dtype=np.float32)),
                ]

            # Calculate normalized parameter T (0 to 1) for each pixel
            effective_grad_type = gradient_type.lower()
            if effective_grad_type == "horizontal":
                xs = np.linspace(0.0, 1.0, width, dtype=np.float32)
                t_map = np.broadcast_to(xs[None, :], (height, width))
            elif effective_grad_type == "radial":
                cy, cx = (height - 1) / 2.0, (width - 1) / 2.0
                ys, xs = np.indices((height, width), dtype=np.float32)
                dist = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2)
                max_dist = max(1.0, math.sqrt(cx**2 + cy**2))
                t_map = np.clip(dist / max_dist, 0.0, 1.0)
            elif effective_grad_type == "diagonal":
                ys, xs = np.indices((height, width), dtype=np.float32)
                t_map = np.clip((xs / max(1, width - 1) + ys / max(1, height - 1)) * 0.5, 0.0, 1.0)
            elif effective_grad_type == "linear" and gradient_angle != 90.0:
                rad = math.radians(gradient_angle)
                dx, dy = math.cos(rad), math.sin(rad)
                cy, cx = (height - 1) / 2.0, (width - 1) / 2.0
                ys, xs = np.indices((height, width), dtype=np.float32)
                proj = (xs - cx) * dx + (ys - cy) * dy
                half_span = (abs(dx) * width + abs(dy) * height) / 2.0
                t_map = np.clip((proj + half_span) / max(1.0, 2.0 * half_span), 0.0, 1.0)
            else:
                # Standard vertical gradient (default)
                if region is not None and np.any(region):
                    y_idx = np.where(region)[0]
                    top, bottom = int(y_idx.min()), int(y_idx.max())
                else:
                    top, bottom = 0, max(0, height - 1)
                if bottom == top:
                    positions = np.zeros(height, dtype=np.float32)
                else:
                    positions = np.clip((np.arange(height, dtype=np.float32) - top) / (bottom - top), 0.0, 1.0)
                if region_color_mode == "upper_lower":
                    phase = np.clip((positions - 0.56) / 0.24, 0.0, 1.0)
                    positions = phase * phase * (3 - 2 * phase)
                t_map = np.broadcast_to(positions[:, None], (height, width))

            # Interpolate stops
            dark = np.zeros((height, width, 3), dtype=np.float32)
            # Before first stop
            first_mask = t_map <= stops[0][0]
            if np.any(first_mask):
                dark[first_mask] = stops[0][1]
            # Between stops
            for i in range(len(stops) - 1):
                off0, c0 = stops[i]
                off1, c1 = stops[i + 1]
                span = max(1e-5, off1 - off0)
                seg_mask = (t_map > off0) & (t_map <= off1)
                if np.any(seg_mask):
                    local_t = (t_map[seg_mask] - off0) / span
                    dark[seg_mask] = c0[None, :] * (1.0 - local_t[:, None]) + c1[None, :] * local_t[:, None]
            # After last stop
            last_mask = t_map > stops[-1][0]
            if np.any(last_mask):
                dark[last_mask] = stops[-1][1]

            # Background light gradient
            light_start = np.asarray(ImageColor.getrgb(gradient_background_colors[0])[:3], dtype=np.float32)
            light_end = np.asarray(ImageColor.getrgb(gradient_background_colors[1])[:3], dtype=np.float32)
            light = light_start[None, None, :] * (1.0 - t_map[..., None]) + light_end[None, None, :] * t_map[..., None]

        dark_weight = (255.0 - mask.astype(np.float32))[:, :, None] / 255.0
        pixels = np.rint(light * (1.0 - dark_weight) + dark * dark_weight)
        pixels = pixels.clip(0, 255).astype(np.uint8)
        return pixels, dark.clip(0, 255).astype(np.uint8), light.clip(0, 255).astype(np.uint8)

    @staticmethod
    def debug_preview(
        image: Image.Image,
        placements: list[QRPlacement],
        *,
        silhouette_mask: np.ndarray,
        background: str = "#292D33",
        functional_box: tuple[int, int, int, int] | None = None,
    ) -> Image.Image:
        # Keep the debug image focused on the silhouette and QR styling. Tile
        # outlines were visually mistaken for borders around every QR code.
        del placements, silhouette_mask
        backdrop = Image.new("RGBA", image.size, (*ImageColor.getrgb(background)[:3], 255))
        result = Image.alpha_composite(backdrop, image.convert("RGBA"))
        if functional_box is not None:
            from PIL import ImageDraw
            draw = ImageDraw.Draw(result)
            fx, fy, fw, fh = functional_box
            draw.rectangle([fx, fy, fx + fw, fy + fh], outline="#00FFFF", width=2)
        return result.convert("RGB")

