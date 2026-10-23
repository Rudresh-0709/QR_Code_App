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
from app.engine.compose import compose_qr_grid, render_high_res_qr
from app.engine.verify import verify_qr_image
from app.engine.auto_tune import auto_tune_qr

router = APIRouter(prefix="/api")


@router.get("/health")
def health_check():
    """Health check endpoint."""
    return {"status": "ok", "service": "logo-qr-card", "version": "1.0.0"}


@router.post("/generate")
async def generate_qr(
    logo: UploadFile = File(..., description="Logo image file (PNG, JPG, WEBP, or SVG)"),
    first_name: Optional[str] = Form(None),
    last_name: Optional[str] = Form(None),
    phone: Optional[str] = Form(None),
    email: Optional[str] = Form(None),
    company: Optional[str] = Form(None),
    job_title: Optional[str] = Form(None),
    website: Optional[str] = Form(None),
    address: Optional[str] = Form(None),
    threshold: Optional[int] = Form(None, description="0-255 threshold, or None for Otsu"),
    invert: bool = Form(False, description="Invert logo foreground/background"),
    shape_strength: float = Form(1.0, description="0.0 (square QR) to 1.0 (fully masked)"),
    module_color: str = Form("#000000", description="Color of QR dark modules"),
    background_color: str = Form("#FFFFFF", description="Background / quiet zone color"),
    version: Optional[int] = Form(None, description="Force QR version (1-40) or None for auto"),
    auto_tune: bool = Form(True, description="Automatically optimize scannability if needed"),
    min_resolution: int = Form(1500, description="Minimum resolution in pixels (at least 1500px)"),
    format: Optional[str] = Query(None, description="'json' for base64 JSON payload, otherwise PNG image"),
):
    """Generate a logo-shaped QR code from contact info and logo image."""
    # 1. Build and validate vCard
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
        vcard_text = build_vcard(contact)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # 2. Read logo image
    logo_bytes = await logo.read()
    if not logo_bytes:
        raise HTTPException(status_code=400, detail="Uploaded logo file is empty.")

    try:
        pil_logo = load_image_from_bytes(logo_bytes, filename=logo.filename)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read logo image: {str(e)}")

    # 3. Process mask
    try:
        mask = process_logo_mask(
            image=pil_logo,
            threshold=threshold,
            invert=invert,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating mask: {str(e)}")

    # 4. Generate & Tune or Compose
    try:
        if auto_tune:
            tune_res = auto_tune_qr(
                content=vcard_text,
                mask=mask,
                initial_shape_strength=shape_strength,
                version=version,
                min_resolution=min_resolution,
                module_color=module_color,
                background_color=background_color,
            )
            final_img = tune_res.image
            verification = tune_res.verification
            params_used = tune_res.params_used
        else:
            qr_info = generate_qr_matrix(vcard_text, version=version, error_level="H")
            composed, grid_mask = compose_qr_grid(
                qr_info=qr_info,
                mask=mask,
                shape_strength=shape_strength,
            )
            final_img = render_high_res_qr(
                composed_grid=composed,
                min_resolution=min_resolution,
                module_color=module_color,
                background_color=background_color,
            )
            verification = verify_qr_image(final_img, expected_text=vcard_text)
            params_used = {
                "version": qr_info.version,
                "shape_strength": shape_strength,
                "error_level": "H",
                "resolution": final_img.size,
            }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Engine composition failed: {str(e)}")

    # 5. Export PNG bytes
    buf = io.BytesIO()
    final_img.save(buf, format="PNG")
    png_bytes = buf.getvalue()

    metadata = {
        "scannable": verification.scannable,
        "decoded_text": verification.decoded_text,
        "params_used": params_used,
        "robustness": verification.robustness.to_dict(),
        "pyzbar_success": verification.pyzbar_success,
        "opencv_success": verification.opencv_success,
    }

    if format == "json":
        b64_img = base64.b64encode(png_bytes).decode("ascii")
        return JSONResponse(
            content={
                **metadata,
                "image_png_base64": b64_img,
            }
        )

    # Return PNG image with structured JSON metadata in custom header
    # Clean header string (no unescaped newlines)
    meta_json = json.dumps(metadata)
    headers = {
        "X-QR-Scannable": str(verification.scannable).lower(),
        "X-QR-Metadata": meta_json,
    }

    return Response(content=png_bytes, media_type="image/png", headers=headers)
