"""FastAPI routes for Multi-QR Shape Generator."""

from __future__ import annotations

import base64
import json
from dataclasses import asdict
import io
from pathlib import Path
import time
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import JSONResponse, Response
from PIL import Image
import numpy as np

from app.services.bg_removal import remove_background, auto_detect_background_color

from .generator import MultiQRShapeGenerator, PayloadTooLargeError
from .models import ShapeQRConfig
from app.engine.artifacts import remember_artifact

router = APIRouter(prefix="/api/shape-qr", tags=["Shape QR"])
# Also export an alias router with /api/multi-qr-shape prefix for maximum compatibility
multi_router = APIRouter(prefix="/api/multi-qr-shape", tags=["Multi QR Shape"])

SAMPLE_LOTUS_PATH = Path(__file__).resolve().parents[2] / "samples" / "multi_qr_shape_lotus_source.png"


@router.get("/health")
@multi_router.get("/health")
def shape_qr_health():
    """Health check endpoint for the shape QR generator."""
    return {"status": "ok", "service": "multi-qr-shape", "version": "1.0.0"}


@router.get("/sample-logo")
@multi_router.get("/sample-logo")
def get_sample_logo(format: str = Query("png", description="'png' for raw image, 'json' for base64")):
    """Provide the default sample lotus logo for quick frontend testing."""
    if not SAMPLE_LOTUS_PATH.is_file():
        raise HTTPException(status_code=404, detail="Sample lotus logo not found on server.")
    
    data = SAMPLE_LOTUS_PATH.read_bytes()
    if format == "json":
        b64 = base64.b64encode(data).decode("ascii")
        return {"filename": "multi_qr_shape_lotus_source.png", "image_base64": f"data:image/png;base64,{b64}"}
    return Response(content=data, media_type="image/png")


@router.get("/limits")
@multi_router.get("/limits")
def get_shape_qr_limits(
    payload: str = Query("https://lotus.example", description="QR destination payload"),
    output_resolution: int = Query(1000, description="Output canvas width in pixels"),
    error_correction: Optional[str] = Query(None, description="Optional error correction level"),
):
    """Calculate recommended minimum and maximum tile size constraints for phone scannability and visual fit."""
    from .qr import MiniQRGenerator
    clean_payload = payload if payload else "https://lotus.example"
    ecl = error_correction.upper() if error_correction else ("M" if len(clean_payload) > 120 else "H")
    try:
        qr = MiniQRGenerator.generate(clean_payload, ecl)
        symbol_modules = qr.symbol_modules
        qr_version = qr.version
    except Exception:
        symbol_modules = 29
        qr_version = 3

    # Min: at least 2px per module for reliable optical scanning on mobile
    min_tile_size = max(50, symbol_modules * 2)
    # Recommended: ~3px per module, or ~90-140px
    recommended_tile_size = max(min_tile_size, min(220, symbol_modules * 3))
    # Max: no more than ~35% of output resolution so at least 1-2 complete codes fit
    max_tile_size = max(min_tile_size + 30, min(360, int(output_resolution * 0.35)))

    return {
        "qr_version": qr_version,
        "symbol_modules": symbol_modules,
        "min_tile_size": min_tile_size,
        "max_tile_size": max_tile_size,
        "recommended_tile_size": recommended_tile_size,
        "min_explanation": f"Minimum {min_tile_size}px ensures at least 2px per module for reliable mobile camera scanning.",
        "max_explanation": f"Maximum {max_tile_size}px keeps repeating tiles small enough to fit nicely inside the silhouette.",
    }



@router.get("/sample-vcard")
@multi_router.get("/sample-vcard")
def get_sample_vcard():
    """Provide a standard sample vCard contact card for quick testing."""
    from app.engine.vcard import ContactData, build_vcard
    contact = ContactData(
        first_name="Lotus",
        last_name="Studio",
        phone="+1 555-019-2834",
        email="contact@lotusstudio.design",
        company="Lotus Creative Studio",
        job_title="Creative Director",
        website="https://lotusstudio.design",
        address="742 Evergreen Terrace, Springfield, OR 97477",
    )
    vcard_str = build_vcard(contact)
    return {
        "first_name": contact.first_name,
        "last_name": contact.last_name,
        "phone": contact.phone,
        "email": contact.email,
        "company": contact.company,
        "job_title": contact.job_title,
        "website": contact.website,
        "address": contact.address,
        "vcard_text": vcard_str,
    }



@router.post("/preview-mask")
@multi_router.post("/preview-mask")
def preview_mask(
    logo: UploadFile = File(..., description="Silhouette or logo image file"),
    target_color: Optional[str] = Form("auto", description="Target background color to remove ('auto' or hex)"),
    tolerance: int = Form(24, description="Color Euclidean distance tolerance"),
    invert: bool = Form(False, description="Invert mask foreground/background"),
):
    """Preview extracted transparent silhouette and boolean mask before generating QR."""
    logo_bytes = logo.file.read()
    if not logo_bytes:
        raise HTTPException(status_code=400, detail="The uploaded logo file is empty.")
    try:
        pil_logo = Image.open(io.BytesIO(logo_bytes)).convert("RGBA")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read image file: {str(e)}")

    try:
        detected_bg = auto_detect_background_color(pil_logo)
        cleaned_logo, mask = remove_background(
            pil_logo,
            target_color=target_color,
            tolerance=tolerance,
            invert=invert,
        )

        buf = io.BytesIO()
        cleaned_logo.save(buf, format="PNG")
        b64_clean = base64.b64encode(buf.getvalue()).decode("ascii")

        coverage_pct = round(100.0 * float(np.mean(mask)), 2)

        return JSONResponse(
            content={
                "success": True,
                "detected_bg_color": f"#{detected_bg[0]:02x}{detected_bg[1]:02x}{detected_bg[2]:02x}",
                "detected_bg_rgb": detected_bg,
                "coverage_percent": coverage_pct,
                "cleaned_image_base64": f"data:image/png;base64,{b64_clean}",
            }
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Mask extraction failed: {str(exc)}")


@router.post("/generate")
@multi_router.post("/generate")
async def generate_shape_qr(
    logo: UploadFile = File(..., description="Logo or silhouette image file (transparent PNG preferred)"),
    payload: str = Form("", description="Destination URL or raw payload encoded by the QR pattern"),
    content_type: str = Form("url"),
    payload_json: Optional[str] = Form(None),
    payload_mode: str = Form("url", description="'url' (default) or 'vcard'"),
    first_name: Optional[str] = Form(None, description="First name for vCard"),
    last_name: Optional[str] = Form(None, description="Last name for vCard"),
    phone: Optional[str] = Form(None, description="Phone / mobile number for vCard"),
    email: Optional[str] = Form(None, description="Email address for vCard"),
    company: Optional[str] = Form(None, description="Company / organization for vCard"),
    job_title: Optional[str] = Form(None, description="Job title for vCard"),
    website: Optional[str] = Form(None, description="Website URL for vCard"),
    address: Optional[str] = Form(None, description="Physical address for vCard"),
    tile_size: int = Form(90, description="QR tile size in pixels (e.g. 60-150)"),
    output_resolution: int = Form(1000, description="Output image width in pixels"),
    smoothing: bool = Form(True, description="Enable antialiasing and module smoothing"),
    gradient_enabled: bool = Form(True, description="Enable two-color gradient fill"),
    gradient_color_start: str = Form("#A71550", description="Dark gradient start color (e.g. pink)"),
    gradient_color_end: str = Form("#145A3A", description="Dark gradient end color (e.g. green)"),
    gradient_bg_start: str = Form("#FFF0F6", description="Light gradient bg start"),
    gradient_bg_end: str = Form("#EDF7EF", description="Light gradient bg end"),
    region_color_mode: str = Form("vertical_gradient", description="'vertical_gradient' or 'upper_lower'"),
    foreground_color: str = Form("#000000", description="QR module dark color when gradient is disabled"),
    background_color: str = Form("#FFFFFF", description="QR module light color when gradient is disabled"),
    transparent_background: bool = Form(True, description="Keep exterior and spaces between QR modules transparent"),
    edge_smoothing: bool = Form(True, description="Smooth mask edges"),
    mode: str = Form("seamless_tiled_fill", description="Fill mode: seamless_tiled_fill, seamless_staggered_fill, scaled_density_variants"),
    stagger_rows: bool = Form(False, description="Offset alternating rows by half a tile pitch"),
    row_offset: int = Form(0, description="Horizontal pixel shift applied to rows"),
    style: str = Form("rounded", description="'rounded' or 'square'"),
    body_style: str = Form("rounded", description="Body module shape style"),
    body_rounding: float = Form(0.24, description="Body module corner rounding (0.0 to 1.0)"),
    eye_frame_style: str = Form("rounded", description="Outer finder frame shape style"),
    eye_ball_style: str = Form("rounded", description="Inner finder center eyeball style"),
    color_mode: str = Form("custom", description="Color mode: 'custom' or 'original_image'"),
    custom_color_type: str = Form("gradient", description="Custom color mode: 'gradient' or 'solid'"),
    solid_color: str = Form("#000000", description="Single solid foreground color"),
    gradient_type: str = Form("linear", description="Gradient layout type: linear, radial, diagonal, horizontal, vertical"),
    gradient_angle: float = Form(90.0, description="Linear gradient angle in degrees"),
    gradient_stops_json: Optional[str] = Form(None, description="JSON array of multi-stop gradient objects"),
    original_color_saturation: float = Form(1.0, description="Saturation adjustment for original image colors"),
    original_color_brightness: float = Form(1.0, description="Brightness adjustment for original image colors"),
    original_color_contrast: float = Form(1.0, description="Contrast adjustment for original image colors"),
    original_color_smoothing: float = Form(0.0, description="Spatial blur smoothing for original image colors"),
    round_finder_patterns: bool = Form(True, description="Round the finder pattern modules"),
    qr_rounding: float = Form(0.24, description="Rounding curvature ratio (0.0 to 0.5)"),
    mask_smoothing_strength: int = Form(4, description="Mask upscale factor for edge smoothing (1-8)"),
    alpha_threshold: int = Form(8, description="Alpha threshold for silhouette extraction (0-254)"),
    density: float = Form(1.0, description="Tile scale multiplier (density)"),
    remove_background: Optional[str] = Form(None, description="Optional color to remove from opaque images (e.g. #FFFFFF)"),
    background_tolerance: int = Form(24, description="RGB distance tolerance for background removal"),
    generation_mode: str = Form("balanced", description="Generation mode: 'artistic', 'balanced', or 'scan_priority'"),
    scan_optimization_enabled: bool = Form(True, description="Enable automatic geometry optimization for mobile scanning"),
    auto_functional_region: bool = Form(True, description="Enable dedicated scannable functional QR placement when needed"),
    skip_scan_validation: bool = Form(False, description="Skip in-depth camera scan validation for instant generation"),
    error_correction: Optional[str] = Form(None, description="Error correction level: 'L', 'M', 'Q', 'H'. Defaults to 'M' for vCard/dense payloads and 'H' for short URLs"),
    module_spacing: float = Form(0.0, description="Space between individual QR code module squares (0.0 to 5.0 px)"),
    tile_spacing: int = Form(0, description="Space between repeated QR code tiles (0 to 20 px)"),
    fit_position_x: float = Form(0.50, description="Horizontal center position (0.0 to 1.0) for fitted single QR"),
    fit_position_y: float = Form(0.50, description="Vertical center position (0.0 to 1.0) for fitted single QR"),
    fit_scale: float = Form(0.60, description="Scale ratio (0.1 to 1.0) for fitted single QR relative to silhouette"),
    fit_quiet_zone: int = Form(4, description="Quiet zone margin modules (0 to 8)"),
    filler_density: float = Form(0.45, description="Artificial module fill density in remaining silhouette (0.0 to 1.0)"),
    filler_opacity: float = Form(0.85, description="Artificial filler module opacity (0.1 to 1.0)"),
    auto_remove_background: bool = Form(False, description="Enable automatic background removal middleware"),
    invert_silhouette: bool = Form(False, description="Invert silhouette foreground/background"),
    tight_border: bool = Form(False, description="Auto-crop excess canvas borders around logo"),
    format: str = Query("json", description="'json' for base64 JSON payload with metrics and debug image, or 'png' for direct image file"),
):
    """Generate a custom silhouette QR logo filled with repeating QR tiles."""
    clean_payload = ""
    if payload_mode == "vcard":
        has_contact_details = any([first_name, last_name, phone, email, company, job_title, website, address])
        if has_contact_details:
            try:
                from app.engine.vcard import ContactData, build_vcard
                contact = ContactData(
                    first_name=first_name,
                    last_name=last_name,
                    phone=phone,
                    email=email,
                    company=company,
                    job_title=job_title,
                    website=website,
                    address=address,
                )
                clean_payload = build_vcard(contact)
            except ValueError as e:
                if payload and payload.strip():
                    clean_payload = payload
                else:
                    raise HTTPException(status_code=400, detail=str(e))
        elif payload and payload.strip():
            clean_payload = payload
        else:
            raise HTTPException(
                status_code=400,
                detail="vCard requires a name (first_name or last_name) and at least one contact method (phone or email).",
            )
    else:
        if not payload_json and (not payload or not payload.strip()):
            raise HTTPException(status_code=400, detail="The QR payload cannot be empty.")
        clean_payload = payload

    if payload_json:
        from app.engine.payload_builders import format_payload
        try:
            clean_payload = format_payload(content_type, json.loads(payload_json))
        except (ValueError, TypeError) as exc:
            raise HTTPException(400, f"Invalid structured payload: {exc}")
    if format not in ("json", "png", "svg", "jpeg", "webp", "pdf"):
        raise HTTPException(400, "Unsupported export format.")
    logo_bytes = await logo.read()
    if not logo_bytes:
        raise HTTPException(status_code=400, detail="The uploaded logo file is empty.")

    try:
        pil_logo = Image.open(io.BytesIO(logo_bytes)).convert("RGBA")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read image file: {str(e)}")

    try:
        effective_ecl = error_correction.upper() if error_correction else ("M" if (payload_mode == "vcard" or len(clean_payload) > 120) else "H")

        config = ShapeQRConfig(
            payload=clean_payload,
            output_resolution=output_resolution,
            mini_qr_size_px=tile_size,
            tile_size_px=tile_size,
            scale=density,
            spacing_px=tile_spacing,
            module_spacing_px=module_spacing,
            row_offset_px=row_offset,
            stagger_rows=stagger_rows,
            error_correction=effective_ecl,
            alpha_threshold=alpha_threshold,
            foreground_color=foreground_color,
            background_color=background_color,
            gradient_enabled=gradient_enabled,
            gradient_colors=(gradient_color_start, gradient_color_end),
            gradient_background_colors=(gradient_bg_start, gradient_bg_end),
            region_color_mode=region_color_mode,
            transparent_background=transparent_background,
            mode=mode,
            style=style,
            body_style=body_style,
            body_rounding=body_rounding,
            eye_frame_style=eye_frame_style,
            eye_ball_style=eye_ball_style,
            color_mode=color_mode,
            custom_color_type=custom_color_type,
            solid_color=solid_color,
            gradient_type=gradient_type,
            gradient_angle=gradient_angle,
            gradient_stops_json=gradient_stops_json,
            original_color_saturation=original_color_saturation,
            original_color_brightness=original_color_brightness,
            original_color_contrast=original_color_contrast,
            original_color_smoothing=original_color_smoothing,
            qr_rounding=qr_rounding,
            round_finder_patterns=round_finder_patterns,
            antialias=smoothing,
            edge_smoothing=edge_smoothing,
            mask_upscale_factor=mask_smoothing_strength,
            remove_background_color=remove_background if remove_background else None,
            background_color_tolerance=background_tolerance,
            generation_mode=generation_mode,
            scan_optimization_enabled=scan_optimization_enabled,
            auto_functional_region=auto_functional_region,
            skip_scan_validation=skip_scan_validation,
            fit_position_x=fit_position_x,
            fit_position_y=fit_position_y,
            fit_scale=fit_scale,
            fit_quiet_zone=fit_quiet_zone,
            filler_density=filler_density,
            filler_opacity=filler_opacity,
            auto_remove_background=auto_remove_background,
            invert_silhouette=invert_silhouette,
            tight_border=tight_border,
        )

        generator = MultiQRShapeGenerator()
        t0 = time.time()
        result = generator.generate(pil_logo, config)
        generation_time_ms = int((time.time() - t0) * 1000)

    except PayloadTooLargeError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Generation failed: {str(e)}")

    report_dict = asdict(result.report)
    report_dict["requested_settings"] = asdict(config)
    report_dict["applied_settings"] = {**asdict(config), "tile_size_px": result.report.tile_size_px,
        "module_px": result.report.module_px, "generation_mode": result.report.generation_mode}
    report_dict["legacy_scan_status"] = report_dict["scan_status"]
    report_dict["scan_status"] = report_dict["validation"]["status"]
    report_dict["embedded_raster_artwork"] = True
    report_dict["vector_qr"] = bool(result.report.functional_regions) and not config.transparent_background
    artifact_info = remember_artifact(result.image, result.svg_data, clean_payload, report_dict)
    if format in ("jpeg", "webp", "pdf", "svg"):
        from app.api.studio_routes import export, ExportRequest
        return export(ExportRequest(**{k: v for k, v in artifact_info.items() if k != "artifact_expires_in"}, format=format))

    # Prepare PNG bytes for primary image
    img_buf = io.BytesIO()
    result.image.save(img_buf, format="PNG")
    png_bytes = img_buf.getvalue()

    if format == "png":
        headers = {
            "X-QR-Tile-Size": str(result.report.tile_size_px),
            "X-QR-Coverage": str(result.report.coverage_percent),
            "X-QR-Count": str(result.report.qr_count),
            "X-QR-Scan-Status": str(result.report.scan_status),
        }
        return Response(content=png_bytes, media_type="image/png", headers=headers)

    # For JSON format, also encode debug image to base64
    dbg_buf = io.BytesIO()
    result.debug_image.save(dbg_buf, format="PNG")
    dbg_bytes = dbg_buf.getvalue()

    b64_image = base64.b64encode(png_bytes).decode("ascii")
    b64_debug = base64.b64encode(dbg_bytes).decode("ascii")

    return JSONResponse(
        content={
            "success": True,
            **artifact_info,
            "image_base64": f"data:image/png;base64,{b64_image}",
            "debug_image_base64": f"data:image/png;base64,{b64_debug}",
            "svg_data": result.svg_data,
            "report": report_dict,
            "generation_time_ms": generation_time_ms,
        }
    )
