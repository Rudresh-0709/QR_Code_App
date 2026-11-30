"""Pure content, artifact validation and export interfaces for Phase 2."""
from __future__ import annotations
from typing import Literal
from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field
import json
from app.engine.content_registry import catalog, build_content_payload, ContentValidationError
from app.engine.artifacts import get_artifact, export_artifact
from app.engine.verify import verify_qr_image

router = APIRouter(prefix="/api/studio", tags=["Studio contracts"])


class ContentRequest(BaseModel):
    content_type: str
    data: dict
    dynamic: bool = False


class ArtifactRequest(BaseModel):
    artifact_id: str
    artifact_fingerprint: str


class ExportRequest(ArtifactRequest):
    format: Literal["png", "jpeg", "webp", "svg", "pdf"] = "png"
    width_mm: float = Field(default=100, ge=10, le=1000)
    allow_unverified: bool = True


@router.get("/content-types")
def content_types():
    return {"schema_version": 1, "types": catalog()}


@router.post("/validate-content")
def validate_content(req: ContentRequest):
    try:
        payload = build_content_payload(req.content_type, req.data, dynamic=req.dynamic)
        # A capacity probe, not a silent character limit or truncation.
        import segno
        segno.make(payload, error="l", micro=False)
        return {"valid": True, "field_errors": {}, "payload": payload,
                "utf8_bytes": len(payload.encode("utf-8"))}
    except ContentValidationError as exc:
        return {"valid": False, "field_errors": exc.errors, "payload": None}
    except ValueError as exc:
        return {"valid": False, "field_errors": {"content": str(exc)}, "payload": None}


def artifact_for(req):
    try: return get_artifact(req.artifact_id, req.artifact_fingerprint)
    except KeyError as exc: raise HTTPException(410, str(exc))
    except ValueError as exc: raise HTTPException(409, str(exc))


@router.post("/validate-artifact")
def validate_artifact(req: ArtifactRequest):
    from PIL import Image
    import io
    artifact = artifact_for(req)
    validation = verify_qr_image(Image.open(io.BytesIO(artifact.png)), artifact.payload, test_robustness=True).to_dict()
    return {"artifact_id": req.artifact_id, "artifact_fingerprint": artifact.fingerprint, "validation": validation}


@router.post("/export")
def export(req: ExportRequest):
    artifact = artifact_for(req)
    try:
        data, mime, composed = export_artifact(artifact, req.format, req.width_mm)
        validation = verify_qr_image(composed, artifact.payload, test_robustness=True).to_dict()
    except Exception as exc:
        raise HTTPException(422, f"Export unavailable: {exc}")
    if not validation["scannable"] and not req.allow_unverified:
        raise HTTPException(422, detail={"message": "Final export did not decode the intended payload.", "validation": validation})
    metadata = {"artifact_id": req.artifact_id, "artifact_fingerprint": artifact.fingerprint,
                "format": req.format, "dimensions": list(composed.size), "width_mm": req.width_mm if req.format == "pdf" else None,
                "vector_qr": artifact.report.get("vector_qr", bool(artifact.svg)), "embedded_raster_artwork": artifact.report.get("embedded_raster_artwork", not bool(artifact.svg)),
                "validation": validation}
    metadata["validation"] = {key: value for key, value in validation.items() if key != "decoded_text"}
    # Do not expose payload/contact data in response headers.
    return Response(data, media_type=mime, headers={
        "Content-Disposition": f'attachment; filename="qr-logo-art.{req.format}"',
        "X-QR-Export": json.dumps(metadata, ensure_ascii=True, separators=(",", ":")),
        "Access-Control-Expose-Headers": "X-QR-Export, Content-Disposition",
    })
