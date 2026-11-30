"""FastAPI router for vCard Short URL Bridge endpoints.

Endpoints:
- GET /c/:id: Public scan delivery delivering valid vCard 3.0 .vcf file directly.
- POST /api/vcard-bridge: Secure creation and update of bridge records.
- GET /api/vcard-bridge/:id: Inspection of bridge metadata.
"""

from __future__ import annotations

from typing import Optional, Dict, Any
import hashlib
import secrets
from fastapi import APIRouter, Depends, HTTPException, Request, Response, BackgroundTasks
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import DynamicQR
from app.db.saas_models import User
from app.api.auth_deps import get_optional_user
from app.api.dynamic_routes import is_authorized_for_qr
from app.services.analytics_collector import extract_scan_metadata
from app.services.redirect_service import log_scan_event_async
from app.services.vcard_bridge import (
    resolve_bridge_id,
    store_bridge_contact,
    check_rate_limit,
    get_bridge_public_url,
    is_valid_bridge_id,
    render_bridge_contact_page_html,
)

router = APIRouter(tags=["vCard Short URL Bridge"])


class VCardBridgeCreateRequest(BaseModel):
    first_name: Optional[str] = Field(default="", description="First name")
    last_name: Optional[str] = Field(default="", description="Last name")
    phone: Optional[str] = Field(default="", description="Phone number")
    email: Optional[str] = Field(default="", description="Email address")
    company: Optional[str] = Field(default="", description="Company / Organization")
    job_title: Optional[str] = Field(default="", description="Job title")
    website: Optional[str] = Field(default="", description="Website URL")
    address: Optional[str] = Field(default="", description="Street address")
    photo_url: Optional[str] = Field(default="", description="HTTPS profile image URL")
    bridge_id: Optional[str] = Field(default=None, description="Optional existing ID to update")


@router.get("/c/{id}", response_class=Response)
def deliver_vcard_bridge_file(
    id: str,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    format: Optional[str] = None,
    download: Optional[int] = None,
):
    """Deliver either the responsive contact presentation page or raw RFC 2426 vCard.
    
    - Default browser navigation: serves the responsive contact landing page.
    - Direct requests (format=vcf, download=1, or Accept: text/vcard): serves raw .vcf file.
    """
    clean_id = id.strip()
    raw_requested = False
    if clean_id.endswith(".vcf"):
        clean_id = clean_id[:-4]
        raw_requested = True

    # Fast rejection for malformed identifiers
    if not is_valid_bridge_id(clean_id):
        raise HTTPException(status_code=404, detail="Contact not found or inactive.")

    # Rate limit check per IP
    client_ip = request.client.host if request.client else "unknown"
    if not check_rate_limit(client_ip):
        raise HTTPException(status_code=429, detail="Too many requests. Please try again later.")

    record = resolve_bridge_id(db, clean_id)
    if not record or not record.get("is_active"):
        raise HTTPException(status_code=404, detail="Contact not found or inactive.")

    # Asynchronously record scan event for analytics (no PII logged)
    scan_meta = extract_scan_metadata(request)
    background_tasks.add_task(log_scan_event_async, record["id"], scan_meta)

    vcard_content = record["vcard_text"]
    accept_header = request.headers.get("accept", "").lower()

    if (
        raw_requested
        or format == "vcf"
        or download == 1
        or ("text/vcard" in accept_header and "text/html" not in accept_header)
    ):
        return Response(
            content=vcard_content,
            media_type="text/vcard; charset=utf-8",
            headers={
                "Content-Disposition": 'inline; filename="contact.vcf"',
                "Cache-Control": "no-cache, no-store, must-revalidate",
                "X-Robots-Tag": "noindex, nofollow",
            },
        )

    base_url = str(request.base_url).rstrip("/")
    html_content = render_bridge_contact_page_html(
        contact_data=record.get("content_data") or {},
        vcard_text=vcard_content,
        bridge_id=clean_id,
        base_url=base_url,
    )
    return HTMLResponse(
        content=html_content,
        headers={
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "X-Robots-Tag": "noindex, nofollow",
        },
    )


@router.get("/c/{id}.vcf", response_class=Response)
@router.get("/c/{id}/contact.vcf", response_class=Response)
def deliver_vcard_direct_file(
    id: str,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """Directly deliver a valid RFC 2426 vCard 3.0 .vcf contact file for mobile or programmatic download."""
    clean_id = id.strip()
    if clean_id.endswith(".vcf"):
        clean_id = clean_id[:-4]

    if not is_valid_bridge_id(clean_id):
        raise HTTPException(status_code=404, detail="Contact not found or inactive.")

    client_ip = request.client.host if request.client else "unknown"
    if not check_rate_limit(client_ip):
        raise HTTPException(status_code=429, detail="Too many requests. Please try again later.")

    record = resolve_bridge_id(db, clean_id)
    if not record or not record.get("is_active"):
        raise HTTPException(status_code=404, detail="Contact not found or inactive.")

    scan_meta = extract_scan_metadata(request)
    background_tasks.add_task(log_scan_event_async, record["id"], scan_meta)

    return Response(
        content=record["vcard_text"],
        media_type="text/vcard; charset=utf-8",
        headers={
            "Content-Disposition": 'inline; filename="contact.vcf"',
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "X-Robots-Tag": "noindex, nofollow",
        },
    )


@router.post("/api/vcard-bridge")
def create_or_update_vcard_bridge(
    req: VCardBridgeCreateRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """Validate, securely store, and return a short URL for vCard contact information."""
    base_url = str(request.base_url).rstrip("/")
    contact_dict = req.model_dump()

    if req.bridge_id:
        existing = db.query(DynamicQR).filter(DynamicQR.slug == req.bridge_id.strip()).first()
        if not existing or existing.content_type != 'vcard':
            raise HTTPException(status_code=404, detail='Contact not found.')
        if not is_authorized_for_qr(existing, current_user, request.headers.get('X-QR-Management-Key')):
            raise HTTPException(status_code=403, detail='Not authorized to update this contact.')

    try:
        result = store_bridge_contact(
            db=db,
            contact_data=contact_dict,
            bridge_id=req.bridge_id,
            base_url=base_url,
        )
        if not req.bridge_id:
            record = db.query(DynamicQR).filter(DynamicQR.slug == result['id']).one()
            if isinstance(current_user, User):
                record.user_id = current_user.id
                record.organization_id = current_user.organization_id
            else:
                management_key = secrets.token_urlsafe(32)
                record.management_key_hash = hashlib.sha256(management_key.encode()).hexdigest()
                result['management_key'] = management_key
            db.commit()
        return result
    except ValueError as val_err:
        raise HTTPException(status_code=400, detail=str(val_err))
    except Exception as err:
        raise HTTPException(status_code=500, detail=f"Failed to create short URL bridge: {err}")


@router.get("/api/vcard-bridge/{id}")
def get_vcard_bridge_details(
    id: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """Retrieve metadata for an existing short URL bridge record."""
    clean_id = id.strip()
    record = resolve_bridge_id(db, clean_id)
    if not record or not record.get("is_active"):
        raise HTTPException(status_code=404, detail="Contact not found or inactive.")

    base_url = str(request.base_url).rstrip("/")
    short_url = get_bridge_public_url(clean_id, base_url)

    return {
        "id": clean_id,
        "short_url": short_url,
        "content_data": record.get("content_data"),
        "is_active": record.get("is_active"),
        "total_scans": record.get("total_scans", 0),
    }
