"""Public settings and results for the multi-QR silhouette generator."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any


_MODES = {
    "seamless_tiled_fill",
    "seamless_staggered_fill",
    "scaled_density_variants",
    "fitted_single_qr",
    # Previous release names remain accepted and now use clipped tiling.
    "strict_scan_mode",
    "dense_visual_mode",
    "dense_visual_decorative_mode",
}


@dataclass(frozen=True)
class ShapeQRConfig:
    payload: str
    output_resolution: int | tuple[int, int] = 1200
    mini_qr_size_px: int = 116
    tile_size_px: int | None = None
    scale: float = 1.0
    tile_scale: float | None = None
    spacing_px: int = 0
    module_spacing_px: float = 0.0
    horizontal_spacing_px: int | None = None
    vertical_spacing_px: int | None = None
    overlap_px: int = 0
    row_offset_px: int = 0
    stagger_rows: bool = False
    boundary_padding_px: int = 0
    error_correction: str = "H"
    alpha_threshold: int = 8
    foreground_color: str = "#000000"
    background_color: str = "#FFFFFF"
    gradient_enabled: bool = True
    gradient_colors: tuple[str, str] = ("#A71550", "#145A3A")
    gradient_background_colors: tuple[str, str] = ("#FFF0F6", "#EDF7EF")
    region_color_mode: str = "vertical_gradient"
    transparent_background: bool = True
    packing_density: float | None = None
    adaptive_sizes: bool | None = None
    min_module_pixels: int = 1
    mode: str = "seamless_tiled_fill"
    allow_decorative_fill: bool = False
    style: str | None = "rounded"
    body_style: str = "rounded"
    body_rounding: float = 0.24
    eye_frame_style: str = "rounded"
    eye_ball_style: str = "rounded"
    color_mode: str = "custom"
    custom_color_type: str = "gradient"
    solid_color: str = "#000000"
    gradient_type: str = "linear"
    gradient_angle: float = 90.0
    gradient_stops_json: str | None = None
    original_color_saturation: float = 1.0
    original_color_brightness: float = 1.0
    original_color_contrast: float = 1.0
    original_color_smoothing: float = 0.0
    qr_rounding: float = 0.18
    round_finder_patterns: bool = True
    finder_rounding: bool | None = None
    antialias: bool = True
    antialias_scale: int = 8
    edge_smoothing: bool = True
    mask_upscale_factor: int = 4
    remove_background_color: str | None = None
    background_color_tolerance: int = 24
    foreground_luma_threshold: int | None = None
    generation_mode: str = "balanced"
    scan_optimization_enabled: bool = True
    auto_functional_region: bool = True
    skip_scan_validation: bool = False
    # Fitted Single QR Controls
    fit_position_x: float = 0.50
    fit_position_y: float = 0.50
    fit_scale: float = 0.60
    fit_quiet_zone: int = 4
    filler_density: float = 0.45
    filler_opacity: float = 0.85
    auto_remove_background: bool = False
    invert_silhouette: bool = False
    tight_border: bool = False

    def __post_init__(self) -> None:
        if not self.payload:
            raise ValueError("The QR payload cannot be empty.")
        if self.mini_qr_size_px < 1 or (self.tile_size_px is not None and self.tile_size_px < 1):
            raise ValueError("Tile size must be positive.")
        if self.scale <= 0 or (self.tile_scale is not None and self.tile_scale <= 0):
            raise ValueError("scale and tile_scale must be greater than zero.")
        if min(self.spacing_px, self.overlap_px, self.boundary_padding_px) < 0:
            raise ValueError("Spacing, overlap, and boundary padding cannot be negative.")
        if self.horizontal_spacing_px is not None and self.horizontal_spacing_px < 0:
            raise ValueError("Horizontal spacing cannot be negative.")
        if self.vertical_spacing_px is not None and self.vertical_spacing_px < 0:
            raise ValueError("Vertical spacing cannot be negative.")
        if self.error_correction.upper() not in {"L", "M", "Q", "H"}:
            raise ValueError("error_correction must be one of L, M, Q, or H.")
        if not 0 <= self.alpha_threshold <= 254:
            raise ValueError("alpha_threshold must be between 0 and 254.")
        if self.min_module_pixels < 1:
            raise ValueError("min_module_pixels must be positive.")
        if self.mode not in _MODES:
            raise ValueError(f"mode must be one of: {', '.join(sorted(_MODES))}.")
        if self.style is not None and self.style not in {"square", "rounded"}:
            raise ValueError("style must be square or rounded.")
        if not 0 <= self.qr_rounding <= 0.5:
            raise ValueError("qr_rounding must be between 0 and 0.5.")
        if self.antialias_scale < 1 or self.antialias_scale > 16:
            raise ValueError("antialias_scale must be between 1 and 16.")
        if self.mask_upscale_factor < 1 or self.mask_upscale_factor > 16:
            raise ValueError("mask_upscale_factor must be between 1 and 16.")
        if self.region_color_mode not in {"vertical_gradient", "upper_lower"}:
            raise ValueError("region_color_mode must be vertical_gradient or upper_lower.")
        if len(self.gradient_colors) != 2 or len(self.gradient_background_colors) != 2:
            raise ValueError("Gradient foreground and background palettes must each contain two colors.")
        if not 0 <= self.background_color_tolerance <= 441:
            raise ValueError("background_color_tolerance must be between 0 and 441.")
        if self.foreground_luma_threshold is not None and not 0 <= self.foreground_luma_threshold <= 255:
            raise ValueError("foreground_luma_threshold must be between 0 and 255.")
        if self.packing_density is not None and not 0 <= self.packing_density <= 1:
            raise ValueError("packing_density must be between 0 and 1.")
        if isinstance(self.output_resolution, int):
            if self.output_resolution < 1:
                raise ValueError("output_resolution must be positive.")
        elif len(self.output_resolution) != 2 or min(self.output_resolution) < 1:
            raise ValueError("output_resolution must be a positive width or (width, height) pair.")
        if not 0.0 <= self.fit_position_x <= 1.0:
            raise ValueError("fit_position_x must be between 0.0 and 1.0.")
        if not 0.0 <= self.fit_position_y <= 1.0:
            raise ValueError("fit_position_y must be between 0.0 and 1.0.")
        if not 0.05 <= self.fit_scale <= 1.5:
            raise ValueError("fit_scale must be between 0.05 and 1.5.")
        if not 0 <= self.fit_quiet_zone <= 16:
            raise ValueError("fit_quiet_zone must be between 0 and 16.")
        if not 0.0 <= self.filler_density <= 1.0:
            raise ValueError("filler_density must be between 0.0 and 1.0.")
        if not 0.0 <= self.filler_opacity <= 1.0:
            raise ValueError("filler_opacity must be between 0.0 and 1.0.")

    @property
    def normalized_error_correction(self) -> str:
        return self.error_correction.upper()

    @property
    def effective_mode(self) -> str:
        if self.mode in {"strict_scan_mode", "dense_visual_mode", "dense_visual_decorative_mode"}:
            return "seamless_tiled_fill"
        return self.mode

    @property
    def effective_tile_size_px(self) -> int:
        base_size = self.tile_size_px if self.tile_size_px is not None else self.mini_qr_size_px
        scale = self.scale if self.tile_scale is None else self.tile_scale
        return max(1, round(base_size * scale))

    def _effective_gap(self, value: int) -> int:
        if self.packing_density is None:
            return value
        return round(value * (1.0 - self.packing_density))

    @property
    def effective_spacing_x_px(self) -> int:
        value = self.spacing_px if self.horizontal_spacing_px is None else self.horizontal_spacing_px
        return self._effective_gap(value)

    @property
    def effective_spacing_y_px(self) -> int:
        value = self.spacing_px if self.vertical_spacing_px is None else self.vertical_spacing_px
        return self._effective_gap(value)

    @property
    def quiet_zone_modules(self) -> int:
        # The new rendering strategy tiles the QR symbol matrices edge to edge.
        return 0

    @property
    def use_stagger(self) -> bool:
        return self.stagger_rows or self.effective_mode == "seamless_staggered_fill"

    @property
    def use_decorative_fill(self) -> bool:
        return self.allow_decorative_fill or self.mode == "dense_visual_decorative_mode"

    @property
    def preferred_style(self) -> str:
        return self.style or "square"

    @property
    def use_round_finder_patterns(self) -> bool:
        return self.round_finder_patterns if self.finder_rounding is None else self.finder_rounding


@dataclass(frozen=True)
class QRPlacement:
    x: int
    y: int
    size_px: int
    module_px: int
    version: int
    error_correction: str

    @property
    def right(self) -> int:
        return self.x + self.size_px

    @property
    def bottom(self) -> int:
        return self.y + self.size_px


@dataclass
class MultiQRReport:
    payload: str
    output_size: tuple[int, int]
    qr_version: int
    error_correction: str
    mode: str = "seamless_tiled_fill"
    quiet_zone_modules: int = 0
    render_style: str = "square"
    body_style: str = "rounded"
    body_rounding: float = 0.24
    eye_frame_style: str = "rounded"
    eye_ball_style: str = "rounded"
    color_mode: str = "custom"
    custom_color_type: str = "gradient"
    gradient_type: str = "linear"
    gradient_angle: float = 90.0
    qr_rounding: float = 0.0
    antialias: bool = True
    antialias_scale: int = 8
    edge_smoothing: bool = True
    mask_upscale_factor: int = 4
    gradient_enabled: bool = False
    gradient_colors: tuple[str, str] = ("#000000", "#000000")
    gradient_background_colors: tuple[str, str] = ("#FFFFFF", "#FFFFFF")
    region_color_mode: str = "vertical_gradient"
    qr_sizes_px: list[int] = field(default_factory=list)
    module_sizes_px: list[int] = field(default_factory=list)
    size_distribution: dict[str, int] = field(default_factory=dict)
    qr_count: int = 0
    complete_tile_count: int = 0
    partial_tile_count: int = 0
    tile_size_px: int = 0
    module_px: int = 0
    horizontal_spacing_px: int = 0
    vertical_spacing_px: int = 0
    row_offset_px: int = 0
    staggered_rows: bool = False
    silhouette_area_px: int = 0
    packed_area_px: int = 0
    coverage_percent: float = 0.0
    boundary_violations: int = 0
    overlap_count: int = 0
    scan_scope: str = "base_qr_only"
    scan_status: str = "not_performed"
    scan_attempted: int = 0
    scan_successful: int = 0
    scan_failed: int = 0
    decoder_names: list[str] = field(default_factory=list)
    scan_codes: list[dict[str, Any]] = field(default_factory=list)
    decorative_fill_enabled: bool = False
    decorative_fill_pixels: int = 0
    decorative_fill_coverage_percent: float = 0.0
    generation_mode: str = "balanced"
    whole_image_scannable: bool = False
    crop_scannable: bool = False
    multiscale_scannable: bool = False
    blur_resilient: bool = False
    robustness_score: float = 0.0
    functional_regions: list[dict[str, Any]] = field(default_factory=list)
    shape_analysis: dict[str, Any] = field(default_factory=dict)
    reported_adjustments: list[str] = field(default_factory=list)
    limitations: list[str] = field(default_factory=list)

    validation: dict[str, Any] = field(default_factory=dict)
    functional_render_settings: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class ShapeQRResult:
    image: Any
    debug_image: Any
    placements: list[QRPlacement]
    report: MultiQRReport
    silhouette_mask: Any
    placement_mask: Any
    silhouette_alpha: Any | None = None
    svg_data: str | None = None
