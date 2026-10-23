"""API routes for Logo QR Card."""

import io
import json
import base64
from typing import Optional
from fastapi import APIRouter, File, UploadFile, Form, Query, HTTPException, Response
from fastapi.responses import JSONResponse

from app.engine.vcard import ContactData, build_vcard
from app.engine.mask import load_image_from_bytes, process_logo_mask
from app.engine.qr_matrix import generate_qr_matrix
from app.engine.compose import (
    fit_mask_to_grid,
    compose_qr_grid,
    render_contrast_qr,
    render_high_res_qr,
    calculate_shape_visibility,
)
from app.engine.verify import verify_qr_image
from app.engine.auto_tune import auto_tune_qr

router = APIRouter(prefix="/api")


@router.get("/health")
def health_check():
    """Health check endpoint."""
    return {"status": "ok", "service": "logo-qr-card", "version": "1.1.0"}


@router.post("/generate")
async def generate_qr(
    logo: UploadFile = File(..., description="Logo image file (PNG, JPG, WEBP, or SVG)"),
    payload_mode: str = Form("url", description="'url' (recommended default) or 'vcard'"),
    url: Optional[str] = Form("https://example.com/c/abc123", description="Short URL to encode"),
    first_name: Optional[str] = Form(None),
    last_name: Optional[str] = Form(None),
    phone: Optional[str] = Form(None),
    email: Optional[str] = Form(None),
    company: Optional[str] = Form(None),
    job_title: Optional[str] = Form(None),
    website: Optional[str] = Form(None),
    address: Optional[str] = Form(None),
    render_style: str = Form("contrast", description="'contrast' (default) or 'cutout'"),
    bg_style: str = Form("dots", description="'dots' (default) or 'tint' for contrast style"),
    bg_module_scale: float = Form(0.45, description="Scale for background modules (0.3-0.8)"),
    threshold: Optional[int] = Form(None, description="0-255 threshold, or None for Otsu"),
    invert: bool = Form(False, description="Invert logo foreground/background"),
    shape_strength: float = Form(1.0, description="Cutout strength: 0.0 (square QR) to 1.0 (fully masked)"),
    thicken_pixels: int = Form(0, description="Dilation pixels to thicken fine lines (default: 0)"),
    module_color: str = Form("#000000", description="Color of QR dark modules"),
    background_color: str = Form("#FFFFFF", description="Background / quiet zone color"),
    version: Optional[int] = Form(None, description="Force QR version (1-40) or None for auto"),
    auto_tune: bool = Form(True, description="Automatically optimize scannability & visibility"),
    min_resolution: int = Form(1500, description="Minimum resolution in pixels (at least 1500px)"),
    format: Optional[str] = Query(None, description="'json' for base64 JSON payload, otherwise PNG image"),
):
    """Generate a logo-shaped QR code from contact info or URL and logo image."""
    warning_msg: Optional[str] = None

    # 1. Determine payload content
    if payload_mode == "vcard":
        try:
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
            content_text = build_vcard(contact)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
    else:
        # Default: Short URL mode
        if not url or not url.strip():
            url = "https://example.com/c/abc123"
        content_text = url.strip()

    # 2. Read logo image
    logo_bytes = await logo.read()
    if not logo_bytes:
        raise HTTPException(status_code=400, detail="Uploaded logo file is empty.")

    try:
        pil_logo = load_image_from_bytes(logo_bytes, filename=logo.filename)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read logo image: {str(e)}")

    # 3. Process mask (auto-cropped to content bounding box + 8% margin)
    try:
        mask = process_logo_mask(
            image=pil_logo,
            threshold=threshold,
            invert=invert,
            thicken_pixels=thicken_pixels,
            crop_margin=0.08,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating mask: {str(e)}")

    # 4. Generate & Tune or Direct Compose
    try:
        if auto_tune:
            tune_res = auto_tune_qr(
                content=content_text,
                mask=mask,
                render_style=render_style,
                bg_style=bg_style,
                initial_bg_scale=bg_module_scale,
                initial_shape_strength=shape_strength,
                version=version,
                min_resolution=min_resolution,
                module_color=module_color,
                background_color=background_color,
            )
            final_img = tune_res.image
            verification = tune_res.verification
            params_used = tune_res.params_used
            shape_vis = tune_res.shape_visibility
            if tune_res.warning:
                warning_msg = tune_res.warning
        else:
            qr_info = generate_qr_matrix(content_text, version=version, error_level="H")
            grid_mask = fit_mask_to_grid(mask, qr_info.size, coverage_threshold=0.50)

            if render_style == "contrast":
                final_img = render_contrast_qr(
                    qr_info=qr_info,
                    grid_mask=grid_mask,
                    bg_style=bg_style,
                    bg_module_scale=bg_module_scale,
                    min_resolution=min_resolution,
                    module_color=module_color,
                    background_color=background_color,
                )
            else:
                comp, _ = compose_qr_grid(
                    qr_info=qr_info,
                    mask=mask,
                    shape_strength=shape_strength,
                    coverage_threshold=0.50,
                )
                final_img = render_high_res_qr(
                    composed_grid=comp,
                    min_resolution=min_resolution,
                    module_color=module_color,
                    background_color=background_color,
                )

            shape_vis = calculate_shape_visibility(
                final_img, grid_mask, quiet_zone=4, reserved_mask=qr_info.reserved_mask
            )
            verification = verify_qr_image(final_img, expected_text=content_text)
            params_used = {
                "render_style": render_style,
                "version": qr_info.version,
                "shape_visibility": round(shape_vis, 3),
                "error_level": "H",
                "resolution": final_img.size,
            }

        # Check vCard version warning
        if payload_mode == "vcard" and params_used.get("version", 0) > 12:
            ver_warn = (
                f"Embedding full vCard forced QR version {params_used['version']} > 12. "
                "Larger versions have smaller modules which reduce logo shape visibility. "
                "Recommendation: use short URL payload mode."
            )
            warning_msg = f"{warning_msg} | {ver_warn}" if warning_msg else ver_warn

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Engine composition failed: {str(e)}")

    # 5. Export PNG bytes
    buf = io.BytesIO()
    final_img.save(buf, format="PNG")
    png_bytes = buf.getvalue()

    metadata = {
        "scannable": verification.scannable,
        "decoded_text": verification.decoded_text,
        "shape_visibility": round(shape_vis, 3),
        "params_used": params_used,
        "robustness": verification.robustness.to_dict(),
        "pyzbar_success": verification.pyzbar_success,
        "opencv_success": verification.opencv_success,
    }
    if warning_msg:
        metadata["warning"] = warning_msg

    if format == "json":
        b64_img = base64.b64encode(png_bytes).decode("ascii")
        return JSONResponse(
            content={
                **metadata,
                "image_png_base64": b64_img,
            }
        )

    # Return PNG image with structured JSON metadata in custom header
    meta_json = json.dumps(metadata)
    headers = {
        "X-QR-Scannable": str(verification.scannable).lower(),
        "X-QR-Shape-Visibility": str(round(shape_vis, 3)),
        "X-QR-Metadata": meta_json,
    }

    return Response(content=png_bytes, media_type="image/png", headers=headers)
