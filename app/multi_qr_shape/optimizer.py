"""Universal scan-safe mosaic and functional region optimization for arbitrary silhouettes."""

from __future__ import annotations

from dataclasses import dataclass, field
import math
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageColor, ImageDraw

from .analysis import CandidateRegion, ShapeAnalysisResult, ShapeAnalyzer
from .models import QRPlacement, ShapeQRConfig
from .qr import MiniQR, MiniQRGenerator, render_qr_mask_tile, render_qr_tile


@dataclass(frozen=True)
class FunctionalRegionPlacement:
    """Exact coordinates and dimensions for a dedicated scannable QR footprint."""
    x: int
    y: int
    size_px: int
    module_px: int
    quiet_zone_modules: int
    quiet_zone_px: int
    symbol_size_px: int
    symbol_x: int
    symbol_y: int
    version: int
    error_correction: str
    box: tuple[int, int, int, int]  # (x, y, w, h)


@dataclass
class OptimizationPlan:
    """Actionable layout and rendering decisions determined dynamically by the optimizer."""
    mode: str  # "artistic" | "balanced" | "scan_priority"
    can_fit_functional_qr: bool
    functional_placement: FunctionalRegionPlacement | None
    recommended_tile_size_px: int
    grid_offset: tuple[int, int]
    reported_adjustments: list[str] = field(default_factory=list)
    clearance_mask: np.ndarray | None = None  # (height, width) boolean mask where decorative tiles are silenced


class UniversalScanOptimizer:
    """Analyze silhouette geometry and dynamically construct the optimal scan-safe layout."""

    @staticmethod
    def plan(
        silhouette: np.ndarray,
        qr: MiniQR,
        config: ShapeQRConfig,
        analysis: ShapeAnalysisResult | None = None,
    ) -> OptimizationPlan:
        height, width = silhouette.shape
        if analysis is None:
            analysis = ShapeAnalyzer.analyze(silhouette)

        mode = (getattr(config, "generation_mode", None) or "balanced").lower()
        if mode not in {"artistic", "balanced", "scan_priority"}:
            mode = "balanced"

        adjustments: list[str] = []

        # ARTISTIC MODE: Pure seamless mosaic, no functional cutout
        if mode == "artistic":
            return OptimizationPlan(
                mode="artistic",
                can_fit_functional_qr=False,
                functional_placement=None,
                recommended_tile_size_px=config.effective_tile_size_px,
                grid_offset=(0, config.row_offset_px),
                reported_adjustments=["Artistic Mode active: pure repeating mosaic without scan-safety intervention."],
                clearance_mask=None,
            )

        # Minimum required modules for a functional QR: symbol + quiet zone margin
        # Mobile scanners typically require at least 2 modules of quiet zone
        quiet_zone_mod = 2 if mode == "balanced" else 3
        total_modules = qr.symbol_modules + 2 * quiet_zone_mod
        min_module_px = max(2, config.min_module_pixels)

        # Minimum physical size needed for a functional QR
        min_required_size = total_modules * min_module_px

        candidates = analysis.candidate_regions
        best_candidate: CandidateRegion | None = None
        for cand in candidates:
            if cand.size_px >= min_required_size:
                best_candidate = cand
                break

        if best_candidate is None and analysis.max_inscribed_square_size >= min_required_size:
            # Fallback to absolute largest inscribed square center
            cx, cy = analysis.max_inscribed_square_center
            sq = analysis.max_inscribed_square_size
            half = sq // 2
            best_candidate = CandidateRegion(
                center_x=cx,
                center_y=cy,
                size_px=sq,
                clearance_px=int(round(sq / 2)),
                component_id=1,
                score=1.0,
                box=(cx - half, cy - half, sq, sq),
            )

        # If silhouette cannot fit a complete QR anywhere
        if best_candidate is None:
            msg = (
                f"Silhouette maximum local thickness ({analysis.max_thickness_px}px) "
                f"is too narrow to fit a complete scannable QR symbol with quiet zone "
                f"(minimum required: {min_required_size}px). Tiled decorative mosaic used."
            )
            adjustments.append(msg)
            return OptimizationPlan(
                mode=mode,
                can_fit_functional_qr=False,
                functional_placement=None,
                recommended_tile_size_px=config.effective_tile_size_px,
                grid_offset=(0, config.row_offset_px),
                reported_adjustments=adjustments,
                clearance_mask=None,
            )

        # Calculate optimal module size for the functional region
        avail_size = best_candidate.size_px
        max_possible_module_px = max(2, avail_size // total_modules)
        if mode == "scan_priority":
            module_px = max_possible_module_px
        else:
            # Balanced mode: use generous module size that fits the chamber well
            target_module_px = max(4 if qr.symbol_modules > 45 else 3, max_possible_module_px - 1)
            module_px = min(max_possible_module_px, target_module_px)

        symbol_size_px = qr.symbol_modules * module_px
        quiet_zone_px = quiet_zone_mod * module_px
        total_size_px = symbol_size_px + 2 * quiet_zone_px

        # Center placement inside candidate region
        cx, cy = best_candidate.center_x, best_candidate.center_y
        x0 = max(0, min(width - total_size_px, cx - total_size_px // 2))
        y0 = max(0, min(height - total_size_px, cy - total_size_px // 2))

        sym_x = x0 + quiet_zone_px
        sym_y = y0 + quiet_zone_px

        functional_placement = FunctionalRegionPlacement(
            x=x0,
            y=y0,
            size_px=total_size_px,
            module_px=module_px,
            quiet_zone_modules=quiet_zone_mod,
            quiet_zone_px=quiet_zone_px,
            symbol_size_px=symbol_size_px,
            symbol_x=sym_x,
            symbol_y=sym_y,
            version=qr.version,
            error_correction=qr.error_correction,
            box=(x0, y0, total_size_px, total_size_px),
        )

        # Construct clearance mask to isolate functional QR from surrounding mosaic
        clearance_mask = np.zeros((height, width), dtype=bool)
        # In balanced mode: isolate only the functional area
        # In scan_priority mode: add extra 2px padding for clear binarizer separation
        pad = 2 if mode == "scan_priority" else 0
        cl_x0 = max(0, x0 - pad)
        cl_y0 = max(0, y0 - pad)
        cl_x1 = min(width, x0 + total_size_px + pad)
        cl_y1 = min(height, y0 + total_size_px + pad)
        clearance_mask[cl_y0:cl_y1, cl_x0:cl_x1] = True

        adjustments.append(
            f"Automatically positioned scannable functional QR at (x={x0}, y={y0}) "
            f"with size {total_size_px}px ({module_px}px/module, {quiet_zone_mod}-module quiet zone)."
        )

        return OptimizationPlan(
            mode=mode,
            can_fit_functional_qr=True,
            functional_placement=functional_placement,
            recommended_tile_size_px=config.effective_tile_size_px,
            grid_offset=(0, config.row_offset_px),
            reported_adjustments=adjustments,
            clearance_mask=clearance_mask,
        )

    @staticmethod
    def render_functional_qr(
        qr: MiniQR,
        placement: FunctionalRegionPlacement,
        *,
        mode: str,
        foreground_color: str,
        background_color: str,
        body_style: str = "rounded",
        body_rounding: float = 0.24,
        eye_frame_style: str = "rounded",
        eye_ball_style: str = "rounded",
        module_gap: float = 0.0,
        transparent_background: bool = False,
    ) -> Image.Image:
        """Render a standalone scannable QR symbol with dedicated quiet zone clearance."""
        total_size = placement.size_px
        module_px = placement.module_px
        quiet_mod = placement.quiet_zone_modules

        # In Scan Priority mode: use high-precision finder frames and crisp contrast
        if mode == "scan_priority":
            effective_frame = eye_frame_style if eye_frame_style in {"square", "rounded", "circle", "rounded_octagon"} else "rounded"
            effective_ball = eye_ball_style if eye_ball_style in {"square", "rounded", "circle", "diamond"} else "rounded"
            effective_rounding = min(0.20, body_rounding)
        else:
            effective_frame = eye_frame_style
            effective_ball = eye_ball_style
            effective_rounding = body_rounding

        # Create QR with quiet zone
        qr_with_quiet = MiniQRGenerator.generate(
            qr.payload,
            qr.error_correction,
            quiet_zone_modules=quiet_mod,
        )

        tile = render_qr_tile(
            qr_with_quiet,
            module_px,
            foreground_color,
            background_color,
            style=body_style,
            body_style=body_style,
            body_rounding=effective_rounding,
            eye_frame_style=effective_frame,
            eye_ball_style=effective_ball,
            module_gap=module_gap,
            transparent_background=transparent_background,
        )

        tile.info["applied_settings"] = {"body_style": body_style, "body_rounding": effective_rounding,
            "eye_frame_style": effective_frame, "eye_ball_style": effective_ball, "module_gap": module_gap}
        # In scan priority mode, add a clean subtle rounded card backdrop with delicate border
        if mode == "scan_priority" and not transparent_background:
            card = Image.new("RGBA", (total_size, total_size), (0, 0, 0, 0))
            draw = ImageDraw.Draw(card)
            bg_rgb = ImageColor.getrgb(background_color)[:3]
            draw.rounded_rectangle(
                (0, 0, total_size - 1, total_size - 1),
                radius=max(4, round(module_px * 2)),
                fill=(*bg_rgb, 255),
            )
            card.paste(tile.convert("RGBA"), (0, 0), tile.convert("RGBA"))
            card.info.update(tile.info)
            return card

        return tile.convert("RGBA")
