"""FastAPI routes for Center-Logo QR code generation and payload formatting."""

from __future__ import annotations

import base64
import io
import json
import time
import math
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import JSONResponse, Response
from PIL import Image
from pydantic import BaseModel

from app.engine.center_logo import generate_center_logo_qr
from app.engine.payload_builders import format_payload
from app.engine.mask import load_image_from_bytes
from app.engine.artifacts import remember_artifact


router = APIRouter(prefix="/api/center-logo", tags=["Center-Logo QR"])


class PayloadFormatRequest(BaseModel):
    content_type: str
    data: dict


@router.post("/format-payload")
def format_qr_payload(req: PayloadFormatRequest):
    """Format and validate structured payload data for a specific content type."""
    try:
        formatted = format_payload(req.content_type, req.data)
        if not formatted or not formatted.strip():
            raise ValueError(f"Content information is required for {req.content_type}")
        return {
            "content_type": req.content_type,
            "formatted_payload": formatted,
            "length": len(formatted),
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Payload formatting error: {str(e)}")


@router.post("/generate")
async def generate_center_logo_endpoint(
    payload: Optional[str] = Form(None, description="Direct QR payload string"),
    content_type: Optional[str] = Form("url", description="Content type: url, wifi, whatsapp, email, phone, sms, vcard, text"),
    payload_json: Optional[str] = Form(None, description="Optional JSON string of structured payload data"),
    logo: Optional[UploadFile] = File(None, description="Optional logo image file (PNG, JPG, WEBP, SVG)"),
    center_style: str = Form("badge", description="'badge' (circular halo) or 'watermark_dots' (micro-dots & concentric eyes)"),
    body_style: str = Form("square", description="Module style: square, rounded, dots, soft_dots, diamond, classy, classy_rounded, connected, vertical_bars, horizontal_bars"),
    body_rounding: float = Form(0.28),
    color_mode: str = Form("custom"),
    original_color_saturation: float = Form(1.0),
    original_color_brightness: float = Form(1.0),
    original_color_contrast: float = Form(1.0),
    original_color_smoothing: float = Form(0.0),
    smoothing: bool = Form(True),
    eye_frame_style: str = Form("square", description="Eye frame: square, rounded, circle, concentric_circle, soft_square, octagon"),
    eye_ball_style: str = Form("square", description="Eye ball: square, rounded, circle, diamond, hexagon"),
    module_scale: float = Form(1.0, description="Module scaling: 0.20 to 1.0 (default 1.0; ~0.50-0.65 for micro-dots)"),
    foreground_color: str = Form("#000000", description="Main dark modules color"),
    background_color: str = Form("#FFFFFF", description="Background color"),
    transparent_background: bool = Form(False, description="Transparent canvas background"),
    eye_frame_color: Optional[str] = Form(None, description="Optional independent eye frame color"),
    eye_ball_color: Optional[str] = Form(None, description="Optional independent eye ball color"),
    gradient_enabled: bool = Form(False, description="Enable gradient on modules"),
    gradient_type: str = Form("vertical", description="linear, radial, horizontal, vertical, diagonal"),
    gradient_angle: float = Form(90.0, description="Gradient angle in degrees"),
    gradient_start: Optional[str] = Form(None, description="Gradient start hex color"),
    gradient_end: Optional[str] = Form(None, description="Gradient end hex color"),
    gradient_stops_json: Optional[str] = Form(None, description="JSON array of gradient stops [{offset, color}]"),
    logo_shape: str = Form("circle", description="Logo container shape: circle, rounded_rect, square, raw"),
    logo_size_ratio: float = Form(0.22, description="Center logo scale relative to QR (0.15 - 0.35)"),
    logo_padding_modules: float = Form(1.5, description="Quiet padding margin around logo in modules"),
    logo_border_color: Optional[str] = Form(None, description="Optional accent border color around logo"),
    logo_border_width_px: int = Form(0, description="Accent border width in pixels"),
    trim_padding: bool = Form(True, description="Trim transparent padding from source logo"),
    fit_mode: str = Form("contain", description="contain or crop"),
    clip_artwork: bool = Form(True, description="Clip logo into container shape"),
    qr_version: Optional[int] = Form(None, description="Optional explicit QR version (1-40)"),
    cta_frame_style: str = Form("none", description="CTA Frame style: none, bottom_badge, top_ribbon, minimal_box, phone_frame"),
    cta_text: str = Form("SCAN ME", description="Text on CTA frame"),
    cta_text_color: str = Form("#FFFFFF", description="Text color for CTA frame"),
    cta_frame_bg_color: str = Form("#000000", description="Background color for CTA frame"),
    output_resolution: int = Form(1000, description="Canvas resolution in pixels"),
    error_correction: str = Form("H", description="Error correction: H (recommended), Q, M, or L"),
    verify_scannability: Optional[str] = Form("true", description="Perform multi-decoder scan verification"),
    validation_level: str = Form("full", description="none, quick or full"),
    format: Optional[str] = Query(None, description="'json' for base64 JSON payload, 'svg' for vector SVG, otherwise PNG image"),
):
    """Generate a center-logo QR code with brand styling, custom eyes, and CTA banner."""
    start_time = time.perf_counter()
    if format not in (None, "png", "json", "svg", "jpeg", "webp", "pdf"):
        raise HTTPException(400, "Unsupported export format.")
    if validation_level not in ("none", "quick", "full"):
        raise HTTPException(400, "Unsupported validation level.")
    for value in (module_scale, logo_size_ratio, logo_padding_modules, gradient_angle, body_rounding,
                  original_color_saturation, original_color_brightness, original_color_contrast, original_color_smoothing):
        if not math.isfinite(value):
            raise HTTPException(400, "Render settings must be finite numbers.")
    requested_route_settings = {"module_scale": module_scale, "logo_size_ratio": logo_size_ratio,
        "logo_padding_modules": logo_padding_modules, "output_resolution": output_resolution,
        "error_correction": error_correction, "center_style": center_style, "logo_shape": logo_shape,
        "fit_mode": fit_mode, "logo_border_width_px": logo_border_width_px,
        "qr_version": qr_version, "body_style": body_style, "body_rounding": body_rounding,
        "color_mode": color_mode, "foreground_color": foreground_color, "background_color": background_color,
        "eye_frame_color": eye_frame_color, "eye_ball_color": eye_ball_color,
        "gradient_enabled": gradient_enabled, "gradient_type": gradient_type, "gradient_angle": gradient_angle,
        "transparent_background": transparent_background, "cta_frame_style": cta_frame_style,
        "cta_text": cta_text}

    should_verify = True
    if verify_scannability is not None:
        val = str(verify_scannability).lower().strip()
        should_verify = val in ("true", "1", "yes")

    should_verify = should_verify and validation_level != "none"

    # 1. Resolve and validate final payload string
    resolved_payload = ""
    if payload_json:
        try:
            parsed_data = json.loads(payload_json)
            resolved_payload = format_payload(content_type or "url", parsed_data)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid payload_json: {str(e)}")
    elif payload and payload.strip():
        resolved_payload = payload

    if not resolved_payload or not resolved_payload.strip():
        raise HTTPException(
            status_code=400,
            detail="Payload content cannot be empty. Please enter required destination information."
        )

    # 2. Validate input parameters
    if center_style not in ("badge", "watermark_dots"):
        raise HTTPException(400, "Unsupported center_style.")
    if error_correction.upper() not in ("H", "Q", "M", "L"):
        raise HTTPException(400, "Unsupported error_correction.")
    if logo_shape not in ("circle", "rounded_rect", "square", "raw"):
        raise HTTPException(400, "Unsupported logo_shape.")
    if fit_mode not in ("contain", "crop"):
        raise HTTPException(400, "Unsupported fit_mode.")

    module_scale = max(0.20, min(1.0, float(module_scale)))
    logo_size_ratio = max(0.10, min(0.40, float(logo_size_ratio)))
    logo_padding_modules = max(0.0, min(4.0, float(logo_padding_modules)))
    logo_border_width_px = max(0, min(30, int(logo_border_width_px)))
    output_resolution = max(300, min(3000, int(output_resolution)))

    if qr_version is not None:
        try:
            qr_version = max(1, min(40, int(qr_version)))
        except (ValueError, TypeError):
            qr_version = None

    # Parse gradient stops if provided
    parsed_stops = None
    if gradient_stops_json:
        try:
            parsed_stops = json.loads(gradient_stops_json)
        except Exception:
            raise HTTPException(400, "Invalid gradient_stops_json.")

    from PIL import ImageColor
    try:
        for color in (foreground_color, background_color, eye_frame_color, eye_ball_color,
                      logo_border_color, gradient_start, gradient_end, cta_text_color, cta_frame_bg_color):
            if color: ImageColor.getrgb(color)
        if parsed_stops is not None:
            if not isinstance(parsed_stops, list) or not 2 <= len(parsed_stops) <= 16:
                raise ValueError("Provide 2-16 gradient stops.")
            for stop in parsed_stops:
                if not 0 <= float(stop["offset"]) <= 1: raise ValueError("Gradient offset outside range.")
                ImageColor.getrgb(stop["color"])
    except (ValueError, TypeError, KeyError) as exc:
        raise HTTPException(400, f"Invalid color or gradient: {exc}")
    if gradient_type not in ("linear", "radial", "horizontal", "vertical", "diagonal"):
        raise HTTPException(400, "Unsupported gradient_type.")

    # 3. Process uploaded logo if provided
    logo_img = None
    if logo and logo.filename:
        try:
            content = await logo.read()
            if len(content) > 0:
                logo_img = load_image_from_bytes(content, logo.filename)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid logo file: {str(e)}")

    # 4. Setup gradients
    g_colors = (
        gradient_start or foreground_color,
        gradient_end or foreground_color,
    )

    # 5. Generate Center-Logo QR
    try:
        qr_image, report = generate_center_logo_qr(
            payload=resolved_payload,
            logo_image=logo_img,
            error_correction=error_correction,
            center_style=center_style,
            body_style=body_style,
            body_rounding=body_rounding,
            color_mode=color_mode,
            original_color_saturation=original_color_saturation,
            original_color_brightness=original_color_brightness,
            original_color_contrast=original_color_contrast,
            original_color_smoothing=original_color_smoothing,
            eye_frame_style=eye_frame_style,
            eye_ball_style=eye_ball_style,
            module_scale=module_scale,
            foreground_color=foreground_color,
            background_color=background_color,
            eye_frame_color=eye_frame_color,
            eye_ball_color=eye_ball_color,
            gradient_enabled=gradient_enabled,
            gradient_colors=g_colors,
            gradient_type=gradient_type,
            gradient_angle=gradient_angle,
            gradient_stops=parsed_stops,
            logo_shape=logo_shape,
            logo_size_ratio=logo_size_ratio,
            logo_padding_modules=logo_padding_modules,
            logo_border_color=logo_border_color,
            logo_border_width_px=logo_border_width_px,
            trim_padding=trim_padding,
            fit_mode=fit_mode,
            clip_artwork=clip_artwork,
            qr_version=qr_version,
            cta_frame_style=cta_frame_style,
            cta_text=cta_text,
            cta_text_color=cta_text_color,
            cta_frame_bg_color=cta_frame_bg_color,
            output_resolution=output_resolution,
            transparent_background=transparent_background,
            verify_scannability=should_verify,
            test_robustness=validation_level == "full",
        )
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"QR generation failed: {str(e)}")

    for key, value in requested_route_settings.items():
        report["applied_settings"].setdefault(key, value)
    report["requested_settings"].update(requested_route_settings)
    report["applied_settings"].update({"output_resolution": list(qr_image.size), "fit_mode": fit_mode,
                                     "logo_border_width_px": logo_border_width_px})
    for key, requested in requested_route_settings.items():
        applied = report["applied_settings"].get(key)
        if applied is not None and applied != requested:
            report["reported_adjustments"].append(f"{key}: requested {requested}, applied {applied}.")
    report["requested_settings"].update({"smoothing": smoothing, "original_color_saturation": original_color_saturation,
        "original_color_brightness": original_color_brightness, "original_color_contrast": original_color_contrast,
        "original_color_smoothing": original_color_smoothing})
    report["applied_settings"].update({"smoothing": False, "original_color_saturation": original_color_saturation if color_mode == "original_image" else None,
        "original_color_brightness": original_color_brightness if color_mode == "original_image" else None, "original_color_contrast": original_color_contrast if color_mode == "original_image" else None,
        "original_color_smoothing": original_color_smoothing if color_mode == "original_image" else None})
    if smoothing:
        report["reported_adjustments"].append("Center/classic raster rendering uses native pixel shapes; the smoothing switch applies to silhouette rendering. SVG geometry remains scalable.")
    artifact_info = remember_artifact(qr_image, report.get("svg_data"), resolved_payload, report)
    if format in ("jpeg", "webp", "pdf", "svg"):
        from app.api.studio_routes import export, ExportRequest
        return export(ExportRequest(**{k: v for k, v in artifact_info.items() if k != "artifact_expires_in"}, format=format))

    # 6. Output SVG, PNG or JSON
    gen_time_ms = round((time.perf_counter() - start_time) * 1000, 1)

    buf = io.BytesIO()
    qr_image.save(buf, format="PNG")
    png_bytes = buf.getvalue()

    if format == "json":
        b64 = base64.b64encode(png_bytes).decode("ascii")
        return JSONResponse(
            content={
                "success": True,
                **artifact_info,
                "image_base64": f"data:image/png;base64,{b64}",
                "debug_image_base64": f"data:image/png;base64,{b64}",
                "svg_data": report.get("svg_data"),
                "report": report,
                "generation_time_ms": gen_time_ms,
            }
        )

    headers = {
        "X-QR-Scannable": str(report.get("scannable", False)),
        "X-QR-Version": str(report.get("qr_version", "")),
        "X-Center-Style": report.get("center_style", "badge"),
        "X-Scan-Status": report.get("scan_status", "not_checked"),
    }
    return Response(content=png_bytes, media_type="image/png", headers=headers)
