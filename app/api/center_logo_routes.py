"""FastAPI routes for Center-Logo QR code generation and payload formatting."""

from __future__ import annotations

import base64
import io
import json
import time
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import JSONResponse, Response
from PIL import Image
from pydantic import BaseModel

from app.engine.center_logo import generate_center_logo_qr
from app.engine.payload_builders import format_payload
from app.engine.mask import load_image_from_bytes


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
    format: Optional[str] = Query(None, description="'json' for base64 JSON payload, 'svg' for vector SVG, otherwise PNG image"),
):
    """Generate a center-logo QR code with brand styling, custom eyes, and CTA banner."""
    start_time = time.perf_counter()

    should_verify = True
    if verify_scannability is not None:
        val = str(verify_scannability).lower().strip()
        should_verify = val in ("true", "1", "yes")

    # 1. Resolve and validate final payload string
    resolved_payload = ""
    if payload_json:
        try:
            parsed_data = json.loads(payload_json)
            resolved_payload = format_payload(content_type or "url", parsed_data)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid payload_json: {str(e)}")
    elif payload and payload.strip():
        resolved_payload = payload.strip()

    if not resolved_payload or not resolved_payload.strip():
        raise HTTPException(
            status_code=400,
            detail="Payload content cannot be empty. Please enter required destination information."
        )

    # 2. Validate input parameters
    if center_style not in ("badge", "watermark_dots"):
        center_style = "badge"
    if error_correction.upper() not in ("H", "Q", "M", "L"):
        error_correction = "H"
    if logo_shape not in ("circle", "rounded_rect", "square", "raw"):
        logo_shape = "circle"
    if fit_mode not in ("contain", "crop"):
        fit_mode = "contain"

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
            parsed_stops = None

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
        )
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"QR generation failed: {str(e)}")

    # 6. Output SVG, PNG or JSON
    gen_time_ms = round((time.perf_counter() - start_time) * 1000, 1)

    if format == "svg":
        svg_code = report.get("svg_data")
        if not svg_code:
            raise HTTPException(status_code=500, detail="SVG generation unavailable for this configuration.")
        return Response(
            content=svg_code.encode("utf-8"),
            media_type="image/svg+xml",
            headers={"Content-Disposition": 'attachment; filename="qr-logo-art.svg"'},
        )

    buf = io.BytesIO()
    qr_image.save(buf, format="PNG")
    png_bytes = buf.getvalue()

    if format == "json":
        b64 = base64.b64encode(png_bytes).decode("ascii")
        return JSONResponse(
            content={
                "success": True,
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
