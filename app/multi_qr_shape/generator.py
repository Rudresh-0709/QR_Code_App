"""Generate a repeated QR matrix and clip it to an image silhouette."""

from __future__ import annotations

from collections import Counter

import numpy as np
from PIL import Image, ImageColor

from .analysis import ShapeAnalyzer
from .mask import ShapeMaskProcessor
from .models import MultiQRReport, QRPlacement, ShapeQRConfig, ShapeQRResult
from .optimizer import UniversalScanOptimizer
from .packing import QRPatternTiler, count_placement_overlaps
from .qr import (
    MiniQR,
    MiniQRGenerator,
    ensure_gradient_contrast,
    ensure_scanner_contrast,
    render_qr_mask_tile,
)
from .render import MultiQRRenderer
from .validation import QRScanValidator


class PayloadTooLargeError(ValueError):
    """The QR matrix cannot meet the requested minimum printed module size."""


class MultiQRShapeGenerator:
    """Fill a silhouette with touching copies of one QR matrix."""

    def __init__(self, placement_engine: QRPatternTiler | None = None) -> None:
        self.pattern_tiler = placement_engine or QRPatternTiler()

    def generate(self, logo: Image.Image, config: ShapeQRConfig) -> ShapeQRResult:
        if config.mode == "fitted_single_qr":
            from app.engine.fitted_qr import FittedQRGenerator
            return FittedQRGenerator.generate(logo, config)
        contrast_warnings = []
        try:
            if config.color_mode == "original_image":
                pass  # Spatial sampling automatically balances contrast for scannability
            elif config.color_mode == "custom" and config.custom_color_type == "solid":
                ensure_scanner_contrast(config.solid_color or config.foreground_color, config.background_color)
            elif config.gradient_enabled:
                ensure_gradient_contrast(config.gradient_colors, config.gradient_background_colors)
            else:
                ensure_scanner_contrast(config.foreground_color, config.background_color)
        except ValueError as exc:
            contrast_warnings.append(f"Low contrast may make this QR difficult to scan: {exc}")
        source_coverage = ShapeMaskProcessor.extract_coverage(
            logo,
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

        # The tiled layer contains the symbol matrix only, with no quiet-zone
        # margin. A separately rendered standard QR is used for payload checking.
        qr = MiniQRGenerator.generate(
            config.payload,
            config.normalized_error_correction,
            quiet_zone_modules=0,
        )
        checked_qr = MiniQRGenerator.generate(
            config.payload,
            config.normalized_error_correction,
            quiet_zone_modules=4,
        )
        if not np.array_equal(qr.matrix, checked_qr.matrix):
            raise RuntimeError("The tiled and checked QR encodings do not match.")

        requested_size = config.effective_tile_size_px
        module_px = requested_size // qr.symbol_modules
        if module_px < config.min_module_pixels:
            minimum_size = qr.symbol_modules * config.min_module_pixels
            raise PayloadTooLargeError(
                f"Payload needs QR version {qr.version} with a {qr.symbol_modules}-module symbol. "
                f"At least {minimum_size}px is required at {config.min_module_pixels}px per module; "
                f"the requested tile size is {requested_size}px. Shorten the payload or increase tile_size_px."
            )

        # 1. Topological & geometric silhouette analysis (Chebyshev distance, components, thickness)
        shape_analysis = ShapeAnalyzer.analyze(silhouette)

        # 2. Universal scan optimization plan (placement, clearance, quiet zone)
        plan = UniversalScanOptimizer.plan(silhouette, qr, config, shape_analysis)

        functional_placement_coords: tuple[int, int] | None = None
        functional_qr_image: Image.Image | None = None
        functional_box: tuple[int, int, int, int] | None = None
        functional_regions_info: list[dict[str, Any]] = []

        if plan.can_fit_functional_qr and plan.functional_placement is not None:
            fp = plan.functional_placement
            if config.color_mode == "custom" and config.custom_color_type == "solid":
                effective_fg = config.solid_color or config.foreground_color
            elif config.gradient_enabled:
                effective_fg = config.gradient_colors[0]
            else:
                effective_fg = config.foreground_color
            effective_bg = config.background_color

            functional_qr_image = UniversalScanOptimizer.render_functional_qr(
                qr,
                fp,
                mode=plan.mode,
                foreground_color=effective_fg,
                background_color=effective_bg,
                body_style=config.body_style,
                body_rounding=config.body_rounding,
                eye_frame_style=config.eye_frame_style,
                eye_ball_style=config.eye_ball_style,
                module_gap=config.module_spacing_px,
                transparent_background=config.transparent_background,
            )
            functional_placement_coords = (fp.x, fp.y)
            functional_box = fp.box
            functional_regions_info = [{
                "x": fp.x,
                "y": fp.y,
                "size_px": fp.size_px,
                "module_px": fp.module_px,
                "quiet_zone_modules": fp.quiet_zone_modules,
                "version": fp.version,
                "error_correction": fp.error_correction,
            }]

        stagger_options = (
            [False, True]
            if config.effective_mode == "seamless_staggered_fill" and not config.stagger_rows
            else [config.use_stagger]
        )
        selected_pattern: tuple[list[QRPlacement], np.ndarray, bool] | None = None
        selected_score: tuple[int, int, int, int, int] | None = None
        for staggered in stagger_options:
            candidate_placements, candidate_coverage = self.pattern_tiler.tile(
                silhouette,
                qr,
                module_px=module_px,
                horizontal_spacing_px=config.effective_spacing_x_px,
                vertical_spacing_px=config.effective_spacing_y_px,
                row_offset_px=config.row_offset_px,
                stagger_rows=staggered,
                overlap_px=config.overlap_px,
            )
            candidate_complete = self._count_complete_tiles(candidate_placements, silhouette)
            candidate_packed = int(np.count_nonzero(candidate_coverage & silhouette))
            candidate_overlaps = count_placement_overlaps(candidate_placements)
            tie_preference = (
                int(staggered)
                if config.effective_mode == "seamless_staggered_fill"
                else int(not staggered)
            )
            score = (
                candidate_packed,
                candidate_complete,
                len(candidate_placements),
                -candidate_overlaps,
                tie_preference,
            )
            if selected_score is None or score > selected_score:
                selected_score = score
                selected_pattern = (candidate_placements, candidate_coverage, staggered)
        assert selected_pattern is not None
        placements, tile_coverage, staggered_rows = selected_pattern
        tile = render_qr_mask_tile(
            qr,
            module_px,
            style=config.preferred_style,
            round_finder_patterns=config.use_round_finder_patterns,
            antialias=config.antialias,
            antialias_scale=config.antialias_scale,
            qr_rounding=config.qr_rounding,
            body_style=config.body_style,
            body_rounding=config.body_rounding,
            eye_frame_style=config.eye_frame_style,
            eye_ball_style=config.eye_ball_style,
            module_gap=config.module_spacing_px,
        )

        decorative = (
            self._decorative_mask(silhouette, tile_coverage)
            if config.use_decorative_fill
            else None
        )
        image = MultiQRRenderer.render_tiled(
            silhouette_alpha,
            placements,
            tile,
            foreground=config.foreground_color,
            background=config.background_color,
            transparent_background=config.transparent_background,
            decorative_mask=decorative,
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
            functional_qr_image=functional_qr_image,
            functional_placement=functional_placement_coords,
            clearance_mask=plan.clearance_mask,
        )
        debug_image = MultiQRRenderer.debug_preview(
            image,
            placements,
            silhouette_mask=silhouette_alpha,
            functional_box=functional_box,
        )

        # Edge tiles are allowed to be partial. Count all matrix copies that
        # contribute visible pixels, and report full versus mask-clipped tiles.
        complete_count = self._count_complete_tiles(placements, silhouette)
        partial_count = len(placements) - complete_count
        silhouette_area = int(np.count_nonzero(silhouette))
        packed_area = int(np.count_nonzero(tile_coverage & silhouette))
        size_counts = Counter(item.size_px for item in placements)
        boundary_violations = self._count_outside_pattern(image, silhouette, config)
        if boundary_violations:
            raise RuntimeError(f"The clipped render contains {boundary_violations} pixels outside the logo mask.")

        # Real scan validation across full artwork, multiscale, optical blur, and crops
        validator = QRScanValidator()
        if getattr(config, "skip_scan_validation", False):
            from .validation import UniversalScanReport
            scan_report = UniversalScanReport(
                scan_status="not_checked",
                whole_image_scannable=False,
                crop_scannable=False,
                multiscale_scannable=False,
                blur_resilient=False,
                robustness_score=0.0,
                decoders=[],
                conditions_tested=[],
                successful_conditions=[],
                codes=[],
            )
        else:
            candidate_boxes = [c.box for c in shape_analysis.candidate_regions]
            scan_report = validator.verify_rendered_artwork(
                image,
                config.payload,
                functional_box=functional_box,
                candidate_boxes=candidate_boxes,
            )

        decorative_pixels = int(np.count_nonzero(decorative)) if decorative is not None else 0
        report = MultiQRReport(
            payload=config.payload,
            output_size=image.size,
            qr_version=qr.version,
            error_correction=qr.error_correction,
            mode=config.mode,
            quiet_zone_modules=0,
            render_style=config.preferred_style,
            body_style=config.body_style,
            body_rounding=config.body_rounding,
            eye_frame_style=config.eye_frame_style,
            eye_ball_style=config.eye_ball_style,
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
            qr_sizes_px=sorted(size_counts, reverse=True),
            module_sizes_px=[module_px] if placements else [],
            size_distribution={f"{size}px": size_counts[size] for size in sorted(size_counts, reverse=True)},
            qr_count=len(placements),
            complete_tile_count=complete_count,
            partial_tile_count=partial_count,
            tile_size_px=tile.width,
            module_px=module_px,
            horizontal_spacing_px=config.effective_spacing_x_px,
            vertical_spacing_px=config.effective_spacing_y_px,
            row_offset_px=config.row_offset_px,
            staggered_rows=staggered_rows,
            silhouette_area_px=silhouette_area,
            packed_area_px=packed_area,
            coverage_percent=round(100 * packed_area / silhouette_area, 2) if silhouette_area else 0.0,
            boundary_violations=boundary_violations,
            overlap_count=count_placement_overlaps(placements),
            scan_scope="one unclipped base QR with universal rendered artwork validation",
            scan_status=scan_report.scan_status,
            scan_attempted=len(scan_report.conditions_tested),
            scan_successful=len(scan_report.successful_conditions),
            scan_failed=len(scan_report.conditions_tested) - len(scan_report.successful_conditions),
            decoder_names=scan_report.decoders,
            scan_codes=scan_report.codes,
            decorative_fill_enabled=config.use_decorative_fill,
            decorative_fill_pixels=decorative_pixels,
            decorative_fill_coverage_percent=(
                round(100 * decorative_pixels / silhouette_area, 2) if silhouette_area else 0.0
            ),
            generation_mode=plan.mode,
            whole_image_scannable=scan_report.whole_image_scannable,
            crop_scannable=scan_report.crop_scannable,
            multiscale_scannable=scan_report.multiscale_scannable,
            blur_resilient=scan_report.blur_resilient,
            robustness_score=scan_report.robustness_score,
            functional_regions=functional_regions_info,
            shape_analysis=shape_analysis.to_dict(),
            reported_adjustments=plan.reported_adjustments,
        )
        report.limitations.extend(contrast_warnings)
        if scan_report.scan_status == "not_performed" and not scan_report.decoders:
            report.limitations.append("No QR decoder is available; the scan check was not performed.")
        elif scan_report.scan_status == "unverified":
            report.limitations.append("Artwork could not be decoded under full-image or crop conditions.")
        if partial_count:
            report.limitations.append(
                f"{partial_count} repeated QR tile(s) are clipped by the canvas or logo silhouette; this is intentional."
            )
        if config.use_decorative_fill:
            report.limitations.append(
                "Decorative marks are optional visual filler only; they are not encoded QR codes."
            )

        status = scan_report.scan_status
        if status == "verified_full_image":
            status = "software_checks_passed" if scan_report.robustness_score >= 0.8 else "limited_scan_reliability"
        elif status == "verified_crop_only":
            status = "limited_scan_reliability"
        elif status == "unverified":
            status = "scan_checks_failed"
        elif status == "not_performed":
            status = "validation_unavailable"
        report.validation = {"status": status, "scannable": scan_report.whole_image_scannable,
            "matches_expected": scan_report.whole_image_scannable,
            "decoder_states": scan_report.decoder_states, "decoders_tested": scan_report.decoders,
            "decoders_passed": [name for name, state in scan_report.decoder_states.items() if state == "passed"],
            "robustness_score": scan_report.robustness_score, "robustness_performed": bool(scan_report.conditions_tested),
            "physical_phone_guarantee": False}
        if functional_qr_image is not None:
            report.functional_render_settings = functional_qr_image.info.get("applied_settings", {})

        # Preserve the exact decorative raster, with genuine shared QR geometry for the
        # dedicated functional region. Complex image coloring/edge alpha stays embedded.
        from app.engine.vector_canvas import compose_svg, raster_element
        layer = image.copy()
        parts = []
        if functional_box is not None and functional_qr_image is not None:
            fx, fy, fw, fh = functional_box
            layer.paste((0, 0, 0, 0), (fx, fy, fx + fw, fy + fh))
            vector = functional_qr_image.info.get("vector_parts")
            if vector:
                parts.append(f'<g transform="translate({fx} {fy})">{vector}</g>')
            else:
                parts.append(raster_element(functional_qr_image, fx, fy))
        svg_data = compose_svg([raster_element(layer)] + parts, image.width, image.height)
        if config.transparent_background:
            report.limitations.append("SVG/PDF embed transparent QR artwork as raster to preserve exact alpha.")
        else:
            report.limitations.append("SVG/PDF embed decorative silhouette artwork as raster; only the functional QR is vector.")

        return ShapeQRResult(
            image=image,
            debug_image=debug_image,
            placements=placements,
            report=report,
            silhouette_mask=silhouette,
            placement_mask=silhouette.copy(),
            silhouette_alpha=silhouette_alpha,
            svg_data=svg_data,
        )

    @staticmethod
    def _count_complete_tiles(placements: list[QRPlacement], silhouette: np.ndarray) -> int:
        height, width = silhouette.shape
        count = 0
        for item in placements:
            if item.x < 0 or item.y < 0 or item.right > width or item.bottom > height:
                continue
            if bool(np.all(silhouette[item.y : item.bottom, item.x : item.right])):
                count += 1
        return count

    @staticmethod
    def _count_outside_pattern(image: Image.Image, silhouette: np.ndarray, config: ShapeQRConfig) -> int:
        pixels = np.asarray(image.convert("RGBA"))
        if config.transparent_background:
            return int(np.count_nonzero(pixels[..., 3][~silhouette]))
        background = np.asarray(ImageColor.getrgb(config.background_color)[:3], dtype=np.uint8)
        return int(np.count_nonzero(np.any(pixels[..., :3][~silhouette] != background, axis=1)))

    @staticmethod
    def _decorative_mask(silhouette: np.ndarray, tile_coverage: np.ndarray) -> np.ndarray:
        free = silhouette & ~tile_coverage
        yy, xx = np.indices(silhouette.shape)
        size = 2
        pitch = 8
        motif = ((xx % pitch) < size) & ((yy % pitch) < size)
        return free & motif
