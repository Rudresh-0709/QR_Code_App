"""Image QR preparation/generation. These operations do not save projects or dynamic records."""
import base64
import json
from typing import Literal
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from app.engine.image_qr import MAX_UPLOAD_BYTES, ImageQRSettings, prepare_image, compose_image_qr
from app.engine.content_registry import build_content_payload
from app.engine.artifacts import remember_artifact
router = APIRouter(prefix="/api/image-qr", tags=["Non-AI Image QR"])

async def read_image_upload(upload):
    data = await upload.read(MAX_UPLOAD_BYTES + 1)
    return prepare_image(data)

@router.post("/prepare")
async def prepare(background: UploadFile = File(...)):
    try:
        image, png = await read_image_upload(background)
        return {"width": image.width, "height": image.height, "media_type": "image/png",
                "prepared_png_base64": base64.b64encode(png).decode(), "bytes": len(png)}
    except ValueError as exc:
        raise HTTPException(400, str(exc))

@router.post("/generate")
async def generate(background: UploadFile = File(...), content_type: str = Form("url"), content_json: str = Form(...),
                   settings_json: str = Form("{}"), validation_level: Literal["none", "quick", "full"] = Form("quick")):
    try:
        payload = build_content_payload(content_type, json.loads(content_json))
        settings = ImageQRSettings.model_validate_json(settings_json)
        image, _ = await read_image_upload(background)
        output, svg, report = compose_image_qr(payload, image, settings, check=validation_level)
        import io
        buf = io.BytesIO(); output.save(buf, format="PNG")
        return {"success": True, **remember_artifact(output, svg, payload, report),
                "image_base64": "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode(),
                "svg_data": svg, "report": report, "generation_time_ms": None}
    except (ValueError, TypeError) as exc:
        raise HTTPException(400, str(exc))
