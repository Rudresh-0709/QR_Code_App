"""Fitted Single QR Generator with artificial module filler and background silhouette integration."""

from __future__ import annotations

import math
from typing import Any, Tuple, Optional
import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFilter

from app.multi_qr_shape.models import (
    MultiQRReport,
    QRPlacement,
    ShapeQRConfig,
    ShapeQRResult,
)
from app.multi_qr_shape.qr import (
    MiniQR,
    MiniQRGenerator,
    draw_body_module,
    draw_eye_ball,
    draw_eye_frame,
    render_qr_tile,
)
from app.multi_qr_shape.render import MultiQRRenderer
from app.engine.verify import verify_qr_image
from app.services.bg_removal import remove_background


def _pseudo_random_hash(i: int, j: int, seed: int = 104729) -> float:
    """Fast deterministic spatial hash returning float in [0.0, 1.0)."""
    h = (int(i) * 374761393 + int(j) * 668265263 + int(seed) * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = (h ^ (h >> 16)) & 0xFFFFFFFF
    return float(h & 0xFFFF) / 65535.0


class FittedQRGenerator:
    """Generate a fitted single QR code surrounded by artificial filler modules matching a logo silhouette."""

    @staticmethod
    def generate(logo: Image.Image, config: ShapeQRConfig) -> ShapeQRResult:
        # Step 1: Optional Background Removal Middleware
        effective_logo = logo
        if getattr(config, "auto_remove_background", False) or getattr(config, "remove_background_color", None):
            bg_target = getattr(config, "remove_background_color", None) or "auto"
            bg_tol = getattr(config, "background_color_tolerance", 24)
            invert = getattr(config, "invert_silhouette", False)
            effective_logo, _ = remove_background(
                logo,
                target_color=bg_target,
                tolerance=bg_tol,
                invert=invert,
            )

        # Step 2: Extract & Refine Silhouette Mask
        from app.multi_qr_shape.mask import ShapeMaskProcessor
        source_coverage = ShapeMaskProcessor.extract_coverage(
            effective_logo,
            alpha_threshold=config.alpha_threshold,
            remove_background_color=config.remove_background_color,
            background_color_tolerance=config.background_color_tolerance,
            foreground_luma_threshold=config.foreground_luma_threshold,
        )
        refined_coverage = ShapeMaskProcessor.refine_coverage(
            source_coverage,
            edge_smoothing=config.edge_smoothing,
            mask_upscale_factor=config.mask_upscale_factor,
        )
        silhouette_alpha = ShapeMaskProcessor.scale_coverage_to_canvas(
            refined_coverage, config.output_resolution
        )
        silhouette = silhouette_alpha > 0
        if not np.any(silhouette):
            raise ValueError("No visible silhouette pixels remain after mask extraction.")

        height, width = silhouette.shape

        # Step 3: Generate Base Scannable QR Matrix
        qr = MiniQRGenerator.generate(
            config.payload,
            config.normalized_error_correction,
            quiet_zone_modules=0,
        )
        n_modules = qr.symbol_modules

        # Step 4: Calculate Placement and Scale inside Silhouette Bounding Box
        ys, xs = np.where(silhouette)
        min_y, max_y = int(np.min(ys)), int(np.max(ys))
        min_x, max_x = int(np.min(xs)), int(np.max(xs))
        bbox_w = max(1, max_x - min_x + 1)
        bbox_h = max(1, max_y - min_y + 1)

        fit_scale = getattr(config, "fit_scale", 0.60)
        fit_pos_x = getattr(config, "fit_position_x", 0.50)
        fit_pos_y = getattr(config, "fit_position_y", 0.50)
        quiet_zone_modules = getattr(config, "fit_quiet_zone", 4)
        filler_density = getattr(config, "filler_density", 0.45)
        filler_opacity = getattr(config, "filler_opacity", 0.85)

        # Target QR symbol dimension
        target_size = min(bbox_w, bbox_h) * fit_scale
        total_modules = n_modules + 2 * quiet_zone_modules
        module_px = max(2, round(target_size / total_modules))

        qr_symbol_px = n_modules * module_px
        total_footprint_px = total_modules * module_px
        quiet_zone_px = quiet_zone_modules * module_px

        # Compute Center based on fit_position (0.0 to 1.0)
        center_x = min_x + fit_pos_x * bbox_w
        center_y = min_y + fit_pos_y * bbox_h

        # Snap top-left of the entire footprint to module grid
        footprint_x = int(round((center_x - total_footprint_px / 2.0) / module_px) * module_px)
        footprint_y = int(round((center_y - total_footprint_px / 2.0) / module_px) * module_px)

        # Clamp footprint to stay mostly within canvas
        footprint_x = max(0, min(width - total_footprint_px, footprint_x))
        footprint_y = max(0, min(height - total_footprint_px, footprint_y))

        symbol_x = footprint_x + quiet_zone_px
        symbol_y = footprint_y + quiet_zone_px

        # Step 5: Grid mapping across the canvas
        # Determine module coordinates relative to symbol origin
        # (c_mod, r_mod) where (0, 0) is symbol_x, symbol_y
        col_start = -int(math.ceil(symbol_x / module_px))
        col_end = int(math.ceil((width - symbol_x) / module_px)) + 1
        row_start = -int(math.ceil(symbol_y / module_px))
        row_end = int(math.ceil((height - symbol_y) / module_px)) + 1

        # We will render high-resolution raster or antialiased mask
        # Pattern mask: 255 = white background / empty, 0 = black ink
        pattern = Image.new("L", (width, height), 255)
        draw = ImageDraw.Draw(pattern)

        body_style = getattr(config, "body_style", "rounded")
        body_rounding = getattr(config, "body_rounding", 0.24)
        eye_frame_style = getattr(config, "eye_frame_style", "rounded")
        eye_ball_style = getattr(config, "eye_ball_style", "rounded")
        module_gap = getattr(config, "module_spacing_px", 0.0)

        # 1. Render the main functional QR symbol into a dedicated tile
        functional_qr = render_qr_tile(
            qr,
            module_px,
            foreground="#000000",
            background="#FFFFFF",
            style=body_style,
            body_style=body_style,
            body_rounding=body_rounding,
            eye_frame_style=eye_frame_style,
            eye_ball_style=eye_ball_style,
            module_gap=module_gap,
            transparent_background=False,
        )
        # Paste the functional QR code at (symbol_x, symbol_y)
        pattern.paste(functional_qr.convert("L"), (symbol_x, symbol_y))

        # 2. Quiet zone is left clean (white=255) around the QR code
        # The region between footprint_x..footprint_x+total_footprint_px
        # is already 255, except where functional_qr was pasted.

        # 3. Fill the remaining silhouette with artificial modules
        # Footprint module bounds relative to (symbol_x, symbol_y):
        # row: [-quiet_zone_modules, n_modules + quiet_zone_modules)
        # col: [-quiet_zone_modules, n_modules + quiet_zone_modules)
        fp_r_min = -quiet_zone_modules
        fp_r_max = n_modules + quiet_zone_modules
        fp_c_min = -quiet_zone_modules
        fp_c_max = n_modules + quiet_zone_modules

        # Track decorative filler modules
        filler_module_count = 0

        # Create a separate layer for artificial filler modules if opacity < 1.0
        filler_layer = Image.new("L", (width, height), 255)
        filler_draw = ImageDraw.Draw(filler_layer)

        for r in range(row_start, row_end):
            mod_y = symbol_y + r * module_px
            if mod_y + module_px <= 0 or mod_y >= height:
                continue

            for c in range(col_start, col_end):
                mod_x = symbol_x + c * module_px
                if mod_x + module_px <= 0 or mod_x >= width:
                    continue

                # Skip if inside functional footprint (QR symbol + quiet zone)
                if fp_r_min <= r < fp_r_max and fp_c_min <= c < fp_c_max:
                    continue

                # Check if this module intersects the silhouette
                cx0 = max(0, mod_x)
                cy0 = max(0, mod_y)
                cx1 = min(width, mod_x + module_px)
                cy1 = min(height, mod_y + module_px)

                patch = silhouette[cy0:cy1, cx0:cx1]
                if patch.size == 0 or np.mean(patch) < 0.35:
                    continue

                # Determine if artificial dark module goes here based on density
                h_val = _pseudo_random_hash(r, c)
                if h_val < filler_density:
                    # Draw artificial module matching QR body style
                    draw_body_module(
                        filler_draw,
                        mod_x,
                        mod_y,
                        module_px,
                        style=body_style,
                        rounding=body_rounding,
                        module_gap=module_gap,
                        module_px=module_px,
                    )
                    filler_module_count += 1

        # Composite filler layer with opacity onto pattern
        if filler_opacity < 0.99:
            filler_arr = np.asarray(filler_layer, dtype=np.float32)
            # ink intensity = (255 - filler_arr) * filler_opacity
            # target = 255 - ink
            filler_ink = (255.0 - filler_arr) * filler_opacity
            filler_blended = (255.0 - filler_ink).clip(0, 255).astype(np.uint8)
            filler_img = Image.fromarray(filler_blended, mode="L")
            # Combine pattern and filler using minimum (darkest wins)
            pattern_arr = np.minimum(
                np.asarray(pattern, dtype=np.uint8),
                np.asarray(filler_img, dtype=np.uint8),
            )
            pattern = Image.fromarray(pattern_arr, mode="L")
        else:
            pattern_arr = np.minimum(
                np.asarray(pattern, dtype=np.uint8),
                np.asarray(filler_layer, dtype=np.uint8),
            )
            pattern = Image.fromarray(pattern_arr, mode="L")

        # Step 6: Colorization and Transparency
        coverage = np.asarray(silhouette_alpha, dtype=np.uint8)
        inside = coverage > 0

        # Determine effective colors
        effective_fg = config.solid_color or config.foreground_color
        effective_bg = config.background_color

        pixels, dark_colors, light_colors = MultiQRRenderer._colorize(
            np.asarray(pattern, dtype=np.uint8),
            region=inside,
            foreground=effective_fg,
            background=effective_bg,
            gradient_enabled=config.gradient_enabled,
            gradient_colors=config.gradient_colors,
            gradient_background_colors=config.gradient_background_colors,
            region_color_mode=config.region_color_mode,
            color_mode=config.color_mode,
            custom_color_type=config.custom_color_type,
            solid_color=config.solid_color,
            gradient_type=config.gradient_type,
            gradient_angle=config.gradient_angle,
            gradient_stops_json=config.gradient_stops_json,
            source_logo=logo,
            original_color_saturation=config.original_color_saturation,
            original_color_brightness=config.original_color_brightness,
            original_color_contrast=config.original_color_contrast,
            original_color_smoothing=config.original_color_smoothing,
        )

        pattern_np = np.asarray(pattern, dtype=np.float32)

        if config.transparent_background:
            rgba = np.zeros((height, width, 4), dtype=np.uint8)
            ink = 1.0 - pattern_np / 255.0
            rgba[..., :3] = np.rint(dark_colors).clip(0, 255).astype(np.uint8)
            rgba[..., 3] = np.rint(coverage.astype(np.float32) * ink).astype(np.uint8)
            final_image = Image.fromarray(rgba, mode="RGBA")
        else:
            canvas_background = np.asarray(ImageColor.getrgb(effective_bg)[:3], dtype=np.float32)
            alpha = coverage.astype(np.float32)[..., None] / 255.0
            composite = np.rint(alpha * pixels.astype(np.float32) + (1.0 - alpha) * canvas_background)
            final_image = Image.fromarray(composite.clip(0, 255).astype(np.uint8), mode="RGB")

        # Optional Tight Border Cropping
        if getattr(config, "tight_border", False):
            pad = max(16, int(module_px * 2))
            crop_x0 = max(0, min_x - pad)
            crop_y0 = max(0, min_y - pad)
            crop_x1 = min(width, max_x + pad + 1)
            crop_y1 = min(height, max_y + pad + 1)
            final_image = final_image.crop((crop_x0, crop_y0, crop_x1, crop_y1))
            symbol_x -= crop_x0
            symbol_y -= crop_y0
            footprint_x -= crop_x0
            footprint_y -= crop_y0
            width = final_image.width
            height = final_image.height

        # Step 7: Optical Verification
        verification = verify_qr_image(final_image, config.payload)

        # Step 8: Build Comprehensive Report
        placement = QRPlacement(
            x=symbol_x,
            y=symbol_y,
            size_px=qr_symbol_px,
            module_px=module_px,
            version=qr.version,
            error_correction=qr.error_correction,
        )

        report = MultiQRReport(
            payload=config.payload,
            output_size=(width, height),
            qr_version=qr.version,
            error_correction=qr.error_correction,
            mode="fitted_single_qr",
            quiet_zone_modules=quiet_zone_modules,
            render_style=body_style,
            body_style=body_style,
            body_rounding=body_rounding,
            eye_frame_style=eye_frame_style,
            eye_ball_style=eye_ball_style,
            color_mode=config.color_mode,
            custom_color_type=config.custom_color_type,
            gradient_type=config.gradient_type,
            gradient_angle=config.gradient_angle,
            qr_rounding=config.qr_rounding,
            antialias=config.antialias,
            antialias_scale=config.antialias_scale,
            edge_smoothing=config.edge_smoothing,
            mask_upscale_factor=config.mask_upscale_factor,
            gradient_enabled=config.gradient_enabled,
            gradient_colors=config.gradient_colors,
            gradient_background_colors=config.gradient_background_colors,
            region_color_mode=config.region_color_mode,
            qr_sizes_px=[qr_symbol_px],
            module_sizes_px=[module_px],
            size_distribution={f"{qr_symbol_px}px": 1},
            qr_count=1,
            complete_tile_count=1,
            partial_tile_count=0,
            tile_size_px=qr_symbol_px,
            module_px=module_px,
            silhouette_area_px=int(np.count_nonzero(silhouette)),
            packed_area_px=qr_symbol_px * qr_symbol_px,
            coverage_percent=round(100.0 * (qr_symbol_px * qr_symbol_px) / max(1, np.count_nonzero(silhouette)), 2),
            boundary_violations=0,
            overlap_count=0,
            scan_scope="fitted_single_qr",
            scan_status="verified" if verification.scannable else "failed",
            scan_attempted=1,
            scan_successful=1 if verification.scannable else 0,
            scan_failed=0 if verification.scannable else 1,
            decoder_names=verification.decoders_passed,
            decorative_fill_enabled=True,
            decorative_fill_pixels=filler_module_count * (module_px * module_px),
            whole_image_scannable=verification.scannable,
            crop_scannable=verification.scannable,
            multiscale_scannable=verification.robustness.scale_300px,
            blur_resilient=verification.robustness.slight_blur,
            robustness_score=verification.robustness_score,
            functional_regions=[{
                "x": symbol_x,
                "y": symbol_y,
                "size_px": qr_symbol_px,
                "module_px": module_px,
                "quiet_zone_modules": quiet_zone_modules,
                "version": qr.version,
                "error_correction": qr.error_correction,
                "footprint_box": (footprint_x, footprint_y, total_footprint_px, total_footprint_px),
            }],
            validation=verification.to_dict(),
        )

        # Debug preview with Cyan functional footprint box
        debug_img = MultiQRRenderer.debug_preview(
            final_image,
            [placement],
            silhouette_mask=silhouette,
            functional_box=(footprint_x, footprint_y, total_footprint_px, total_footprint_px),
        )

        return ShapeQRResult(
            image=final_image,
            debug_image=debug_img,
            placements=[placement],
            report=report,
            silhouette_mask=silhouette,
            placement_mask=np.zeros_like(silhouette, dtype=bool),
            silhouette_alpha=silhouette_alpha,
            svg_data=None,
        )
