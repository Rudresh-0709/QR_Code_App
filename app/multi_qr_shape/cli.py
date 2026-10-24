"""Standalone command line entry point: python -m app.multi_qr_shape.cli."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from PIL import Image

from .generator import MultiQRShapeGenerator, PayloadTooLargeError
from .models import ShapeQRConfig


def _resolution(value: str) -> int | tuple[int, int]:
    if "x" not in value.lower():
        return int(value)
    width, height = value.lower().split("x", maxsplit=1)
    return int(width), int(height)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Render a polished, colored QR tile pattern clipped to a smoothed logo silhouette."
    )
    parser.add_argument("--logo", required=True, help="Input PNG silhouette")
    parser.add_argument("--payload", required=True, help="URL or text encoded by every mini QR")
    parser.add_argument("--output", required=True, help="Output PNG path")
    parser.add_argument("--resolution", "--output-resolution", type=_resolution, default=1200, help="Output width, or canvas WIDTHxHEIGHT")
    parser.add_argument(
        "--tile-size", "--qr-size", dest="tile_size", type=int, default=116,
        help="Target QR symbol tile size in pixels before module-size rounding",
    )
    parser.add_argument("--tile-scale", "--scale", dest="tile_scale", type=float, default=1.0, help="Scale tile size to change repeat density")
    parser.add_argument("--spacing", type=int, default=0, help="Legacy shared gap between adjacent tile rectangles")
    parser.add_argument("--horizontal-spacing", type=int, help="Gap between columns; defaults to --spacing (zero by default)")
    parser.add_argument("--vertical-spacing", type=int, help="Gap between rows; defaults to --spacing (zero by default)")
    parser.add_argument("--overlap", type=int, default=0, help="Optional overlap between neighboring tiles")
    parser.add_argument("--row-offset", type=int, default=0, help="Horizontal phase shift applied to every row")
    parser.add_argument("--stagger-rows", action="store_true", help="Shift alternating rows by half a tile pitch")
    parser.add_argument("--padding", type=int, default=0, help="Deprecated; tiles are clipped directly to the silhouette")
    parser.add_argument(
        "--mode",
        choices=(
            "seamless_tiled_fill",
            "seamless_staggered_fill",
            "scaled_density_variants",
            "strict_scan_mode",
            "dense_visual_mode",
            "dense_visual_decorative_mode",
        ),
        default="seamless_tiled_fill",
        help="Tiling layout; seamless_tiled_fill is the default",
    )
    parser.add_argument("--error-correction", choices=("L", "M", "Q", "H"), default="H")
    parser.add_argument("--alpha-threshold", type=int, default=8, help="Pixels with alpha greater than this value are inside the silhouette")
    parser.add_argument("--foreground", default="#000000", help="Dark QR module color")
    parser.add_argument("--background", default="#FFFFFF", help="Light QR module and inter-tile color")
    parser.add_argument("--gradient", dest="gradient_enabled", action=argparse.BooleanOptionalAction, default=True, help="Enable the logo-inspired pink-to-green color gradient")
    parser.add_argument("--gradient-colors", nargs=2, metavar=("TOP", "BOTTOM"), default=("#A71550", "#145A3A"), help="Dark-module gradient colors, from top to bottom")
    parser.add_argument("--gradient-background-colors", nargs=2, metavar=("TOP", "BOTTOM"), default=("#FFF0F6", "#EDF7EF"), help="Light-module gradient colors, from top to bottom")
    parser.add_argument("--region-color-mode", choices=("vertical_gradient", "upper_lower"), default="vertical_gradient", help="Use a continuous gradient or pink upper petals with green lower leaves")
    parser.add_argument("--solid-background", action="store_true", help="Fill the entire output canvas instead of making the exterior transparent")
    parser.add_argument("--density", type=float, help="Legacy 0..1 reduction applied to configured tile gaps")
    parser.add_argument("--adaptive-sizes", action="store_true", help="Legacy no-op; choose repeat density with --tile-size or --scale")
    parser.add_argument("--min-module-pixels", type=int, default=1, help="Minimum output pixels per square QR module")
    parser.add_argument("--style", choices=("square", "rounded"), default="rounded", help="Square or rounded QR modules")
    parser.add_argument("--qr-rounding", type=float, default=0.18, help="Rounded-module corner radius as a fraction of one module")
    parser.add_argument("--round-finder-patterns", action=argparse.BooleanOptionalAction, default=True, help="Round the three finder patterns; use --no-round-finder-patterns for square finders")
    parser.add_argument("--antialias", action=argparse.BooleanOptionalAction, default=True, help="Supersample QR modules for smoother edges")
    parser.add_argument("--antialias-scale", type=int, default=8, help="QR supersampling factor when antialiasing is enabled (1-16)")
    parser.add_argument("--edge-smoothing", action=argparse.BooleanOptionalAction, default=True, help="Refine pixelated silhouette edges before clipping")
    parser.add_argument("--mask-upscale-factor", type=int, default=4, help="Supersampling factor for mask contour refinement (1-16)")
    parser.add_argument("--allow-decorative-fill", action="store_true", help="Add non-scannable QR-like micro-squares in unused shape pixels")
    parser.add_argument("--remove-background", help="Optional background color to remove from opaque images, e.g. #FFFFFF")
    parser.add_argument("--background-tolerance", type=int, default=24, help="RGB distance tolerance for background removal")
    parser.add_argument("--foreground-threshold", type=int, help="Optional grayscale threshold for opaque images; darker pixels are inside")
    parser.add_argument("--debug-output", help="Clipped tile-grid preview path")
    parser.add_argument("--report-output", help="JSON report path")
    parser.add_argument("--compare-report", help="Existing JSON report to compare against in the output report")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    output_path = Path(args.output)
    debug_path = Path(args.debug_output) if args.debug_output else output_path.with_name(output_path.stem + "_debug.png")
    report_path = Path(args.report_output) if args.report_output else output_path.with_suffix(".json")
    config = ShapeQRConfig(
        payload=args.payload,
        output_resolution=args.resolution,
        mini_qr_size_px=args.tile_size,
        tile_size_px=args.tile_size,
        scale=args.tile_scale,
        tile_scale=args.tile_scale,
        spacing_px=args.spacing,
        horizontal_spacing_px=args.horizontal_spacing,
        vertical_spacing_px=args.vertical_spacing,
        overlap_px=args.overlap,
        row_offset_px=args.row_offset,
        stagger_rows=args.stagger_rows,
        boundary_padding_px=args.padding,
        error_correction=args.error_correction,
        alpha_threshold=args.alpha_threshold,
        foreground_color=args.foreground,
        background_color=args.background,
        gradient_enabled=args.gradient_enabled,
        gradient_colors=tuple(args.gradient_colors),
        gradient_background_colors=tuple(args.gradient_background_colors),
        region_color_mode=args.region_color_mode,
        transparent_background=not args.solid_background,
        packing_density=args.density,
        min_module_pixels=args.min_module_pixels,
        mode=args.mode,
        allow_decorative_fill=args.allow_decorative_fill,
        style=args.style,
        round_finder_patterns=args.round_finder_patterns,
        qr_rounding=args.qr_rounding,
        antialias=args.antialias,
        antialias_scale=args.antialias_scale,
        edge_smoothing=args.edge_smoothing,
        mask_upscale_factor=args.mask_upscale_factor,
        remove_background_color=args.remove_background,
        background_color_tolerance=args.background_tolerance,
        foreground_luma_threshold=args.foreground_threshold,
    )

    try:
        with Image.open(args.logo) as logo:
            result = MultiQRShapeGenerator().generate(logo, config)
    except (OSError, ValueError, PayloadTooLargeError) as exc:
        print(json.dumps({"error": str(exc)}, indent=2))
        return 2

    output_path.parent.mkdir(parents=True, exist_ok=True)
    debug_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    result.image.save(output_path, format="PNG")
    result.debug_image.save(debug_path, format="PNG")
    report = result.report.to_dict()
    report["outputs"] = {"png": str(output_path), "debug_png": str(debug_path)}
    if args.compare_report:
        baseline = json.loads(Path(args.compare_report).read_text(encoding="utf-8"))
        baseline_metrics = {
            key: baseline.get(key)
            for key in ("qr_count", "coverage_percent", "scan_status", "scan_successful", "scan_failed")
        }
        current_metrics = {
            key: report.get(key)
            for key in ("qr_count", "coverage_percent", "scan_status", "scan_successful", "scan_failed")
        }
        report["comparison"] = {
            "baseline_report": args.compare_report,
            "baseline": baseline_metrics,
            "new": current_metrics,
            "qr_count_delta": int(report.get("qr_count", 0)) - int(baseline.get("qr_count", 0)),
            "coverage_percentage_point_delta": round(
                float(report.get("coverage_percent", 0.0)) - float(baseline.get("coverage_percent", 0.0)), 2
            ),
        }
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
