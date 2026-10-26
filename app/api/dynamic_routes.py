"""FastAPI routes for Dynamic QR code management and scan analytics."""

from __future__ import annotations

import json
import random
import string
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, HttpUrl
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import DynamicQR
from app.services.analytics_service import get_qr_analytics
from app.services.redirect_service import cache_slug, invalidate_slug
from app.engine.payload_builders import format_payload

router = APIRouter(prefix="/api/dynamic", tags=["Dynamic QR Management"])


def generate_short_slug(length: int = 6) -> str:
    """Generate a collision-resistant alphanumeric slug."""
    chars = string.ascii_letters + string.digits
    return "".join(random.choices(chars, k=length))


class CreateDynamicQRRequest(BaseModel):
    destination_url: Optional[str] = None
    content_type: Optional[str] = "url"
    content_data: Optional[Dict[str, Any]] = None
    title: Optional[str] = "Untitled Dynamic QR"
    slug: Optional[str] = None
    tier: Optional[str] = "free"  # 'free' (interstitial ads) or 'pro' (direct 302)


class UpdateDynamicQRRequest(BaseModel):
    destination_url: Optional[str] = None
    content_type: Optional[str] = None
    content_data: Optional[Dict[str, Any]] = None
    title: Optional[str] = None
    is_active: Optional[bool] = None
    tier: Optional[str] = None


@router.post("/create")
def create_dynamic_qr(
    req: CreateDynamicQRRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Create a new dynamic QR code supporting all content types."""
    content_type = (req.content_type or "url").lower().strip()

    if req.destination_url and req.destination_url.strip():
        clean_dest = req.destination_url.strip()
    elif req.content_data:
        clean_dest = format_payload(content_type, req.content_data)
    else:
        raise HTTPException(status_code=400, detail="Must provide destination_url or content_data.")

    if not clean_dest:
        raise HTTPException(status_code=400, detail="Destination payload cannot be empty.")

    if content_type == "url":
        if not (clean_dest.startswith("http://") or clean_dest.startswith("https://")):
            clean_dest = f"https://{clean_dest}"

    # Generate or validate custom slug
    if req.slug and req.slug.strip():
        chosen_slug = req.slug.strip()
        existing = db.query(DynamicQR).filter(DynamicQR.slug == chosen_slug).first()
        if existing:
            raise HTTPException(status_code=409, detail=f"Slug '{chosen_slug}' is already taken.")
    else:
        for _ in range(10):
            chosen_slug = generate_short_slug(6)
            if not db.query(DynamicQR).filter(DynamicQR.slug == chosen_slug).first():
                break
        else:
            raise HTTPException(status_code=500, detail="Failed to generate a unique short slug.")

    qr = DynamicQR(
        slug=chosen_slug,
        title=req.title.strip() if req.title else "Untitled Dynamic QR",
        content_type=content_type,
        destination_url=clean_dest,
        content_data=json.dumps(req.content_data) if req.content_data else None,
        tier=req.tier if req.tier in ("free", "pro") else "free",
        is_active=True,
        total_scans=0,
    )
    db.add(qr)
    db.commit()
    db.refresh(qr)

    # Prime cache
    base_url = str(request.base_url).rstrip("/")
    cache_slug(qr.slug, {
        "id": qr.id,
        "slug": qr.slug,
        "title": qr.title,
        "content_type": qr.content_type,
        "destination_url": qr.destination_url,
        "content_data": qr.content_data,
        "tier": qr.tier,
        "is_active": qr.is_active,
        "total_scans": qr.total_scans,
    })

    return qr.to_dict(base_url)

    return qr.to_dict(base_url)


@router.get("/list")
def list_dynamic_qrs(
    request: Request,
    db: Session = Depends(get_db),
):
    """List all dynamic QR codes with their current scan counts."""
    base_url = str(request.base_url).rstrip("/")
    qrs = db.query(DynamicQR).order_by(DynamicQR.created_at.desc()).all()
    return [qr.to_dict(base_url) for qr in qrs]


@router.get("/{slug}")
def get_dynamic_qr_details(
    slug: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """Get details for a single dynamic QR code."""
    base_url = str(request.base_url).rstrip("/")
    qr = db.query(DynamicQR).filter(DynamicQR.slug == slug.strip()).first()
    if not qr:
        raise HTTPException(status_code=404, detail="Dynamic QR code not found.")
    return qr.to_dict(base_url)


@router.put("/{slug}")
def update_dynamic_qr(
    slug: str,
    req: UpdateDynamicQRRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Dynamically change destination URL or settings without altering the QR graphic."""
    qr = db.query(DynamicQR).filter(DynamicQR.slug == slug.strip()).first()
    if not qr:
        raise HTTPException(status_code=404, detail="Dynamic QR code not found.")

    if req.content_type is not None:
        qr.content_type = req.content_type.lower().strip()

    if req.content_data is not None:
        qr.content_data = json.dumps(req.content_data)
        if req.destination_url is None:
            qr.destination_url = format_payload(qr.content_type, req.content_data)

    if req.destination_url is not None:
        clean_dest = req.destination_url.strip()
        if not clean_dest:
            raise HTTPException(status_code=400, detail="destination_url cannot be empty.")
        if qr.content_type == "url" and not (clean_dest.startswith("http://") or clean_dest.startswith("https://")):
            clean_dest = f"https://{clean_dest}"
        qr.destination_url = clean_dest

    if req.title is not None:
        qr.title = req.title.strip()

    if req.is_active is not None:
        qr.is_active = req.is_active

    if req.tier is not None and req.tier in ("free", "pro"):
        qr.tier = req.tier

    db.commit()
    db.refresh(qr)

    # Invalidate old cache and prime new cache
    invalidate_slug(qr.slug)
    cache_slug(qr.slug, {
        "id": qr.id,
        "slug": qr.slug,
        "title": qr.title,
        "content_type": qr.content_type,
        "destination_url": qr.destination_url,
        "content_data": qr.content_data,
        "tier": qr.tier,
        "is_active": qr.is_active,
        "total_scans": qr.total_scans,
    })

    base_url = str(request.base_url).rstrip("/")
    return qr.to_dict(base_url)


@router.get("/{slug}/analytics")
def get_dynamic_qr_analytics(
    slug: str,
    db: Session = Depends(get_db),
):
    """Fetch complete scan analytics, timeline, and device metrics."""
    qr = db.query(DynamicQR).filter(DynamicQR.slug == slug.strip()).first()
    if not qr:
        raise HTTPException(status_code=404, detail="Dynamic QR code not found.")

    analytics_data = get_qr_analytics(db, qr)
    return analytics_data


@router.delete("/{slug}")
def delete_dynamic_qr(
    slug: str,
    db: Session = Depends(get_db),
):
    """Delete a dynamic QR code and all its scan events."""
    qr = db.query(DynamicQR).filter(DynamicQR.slug == slug.strip()).first()
    if not qr:
        raise HTTPException(status_code=404, detail="Dynamic QR code not found.")

    invalidate_slug(qr.slug)
    db.delete(qr)
    db.commit()
    return {"status": "deleted", "slug": slug}
