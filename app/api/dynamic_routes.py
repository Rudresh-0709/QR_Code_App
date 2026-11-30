"""FastAPI routes for Dynamic QR code management and scan analytics."""

from __future__ import annotations

import json
import hashlib
import hmac
import random
import secrets
import string
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, HttpUrl
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import DynamicQR
from app.db.saas_models import User
from app.api.auth_deps import get_optional_user
from app.services.analytics_service import get_qr_analytics
from app.services.redirect_service import cache_slug, invalidate_slug
from app.engine.payload_builders import format_payload
from app.engine.content_registry import build_content_payload, REGISTRY, ContentValidationError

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
    current_user: Optional[User] = Depends(get_optional_user),
):
    """Create a new dynamic QR code supporting all content types."""
    content_type = (req.content_type or "url").lower().strip()

    try:
        if req.content_data is not None:
            clean_dest = build_content_payload(content_type, req.content_data, dynamic=True)
        elif req.destination_url is not None:
            entry = REGISTRY.get(content_type)
            if entry is None or not entry.dynamic:
                raise ValueError("Content type does not support dynamic records.")
            if entry.builder == "url":
                clean_dest = build_content_payload(content_type, {"url": req.destination_url}, dynamic=True)
            elif content_type == "text":
                clean_dest = build_content_payload("text", {"text": req.destination_url}, dynamic=True)
            else:
                raise ValueError("Structured content_data is required for this dynamic content type.")
        else:
            raise ValueError("Must provide destination_url or content_data.")
    except ValueError as exc:
        raise HTTPException(400, detail=str(exc))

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

    org_id_for_qr = None
    valid_user = current_user if isinstance(current_user, User) else None
    if valid_user:
        if getattr(valid_user, "account_type", None) == "enterprise" and getattr(valid_user, "organization_id", None):
            org_id_for_qr = valid_user.organization_id
            from app.services.org_service import get_organization, get_user_membership
            org = get_organization(db, valid_user.organization_id)
            if not org or not org.is_active:
                raise HTTPException(status_code=403, detail="Your enterprise organization is inactive or disabled.")

            # Check individual user's limit in the organization
            membership = get_user_membership(db, valid_user.organization_id, valid_user.id)
            user_limit = membership.custom_qr_limit if (membership and membership.custom_qr_limit is not None) else org.default_member_qr_limit
            if user_limit != -1:
                user_qr_count = db.query(DynamicQR).filter(
                    DynamicQR.organization_id == valid_user.organization_id,
                    DynamicQR.user_id == valid_user.id,
                ).count()
                if user_qr_count >= user_limit:
                    raise HTTPException(
                        status_code=403,
                        detail=f"Your individual QR limit ({user_limit} QRs) set by your enterprise administrator has been reached. Please contact your administrator to increase your quota.",
                    )

            # Check enterprise organization pool quota
            if org.total_qr_quota != -1:
                total_org_qrs = db.query(DynamicQR).filter(DynamicQR.organization_id == org.id).count()
                if total_org_qrs >= org.total_qr_quota:
                    raise HTTPException(
                        status_code=403,
                        detail=f"Enterprise organization quota reached ({org.total_qr_quota} total dynamic QRs).",
                    )
        elif valid_user.plan_tier == "free":
            existing_count = db.query(DynamicQR).filter(DynamicQR.user_id == valid_user.id).count()
            if existing_count >= 3:
                raise HTTPException(
                    status_code=403,
                    detail="Free tier quota reached (maximum 3 dynamic QRs). Upgrade to Pro for unlimited dynamic codes.",
                )

    effective_tier = "pro" if (valid_user and valid_user.plan_tier in ("pro", "enterprise")) else (req.tier if req.tier in ("free", "pro") else "free")

    management_key = secrets.token_urlsafe(32) if not valid_user else None
    qr = DynamicQR(
        user_id=valid_user.id if valid_user else None,
        management_key_hash=hashlib.sha256(management_key.encode()).hexdigest() if management_key else None,
        organization_id=org_id_for_qr,
        slug=chosen_slug,
        title=req.title.strip() if req.title else "Untitled Dynamic QR",
        content_type=content_type,
        destination_url=clean_dest,
        content_data=json.dumps(req.content_data) if req.content_data else None,
        tier=effective_tier,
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

    result = qr.to_dict(base_url)
    if management_key:
        result["management_key"] = management_key
    return result


@router.get("/list")
def list_dynamic_qrs(
    request: Request,
    mine_only: bool = False,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """List all dynamic QR codes with their current scan counts."""
    base_url = str(request.base_url).rstrip("/")
    if not current_user:
        return []
    query = db.query(DynamicQR).filter(DynamicQR.user_id == current_user.id)
    qrs = query.order_by(DynamicQR.created_at.desc()).all()
    return [qr.to_dict(base_url) for qr in qrs]


@router.get("/{slug}")
def get_dynamic_qr_details(
    slug: str,
    request: Request,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Get details for a single dynamic QR code."""
    base_url = str(request.base_url).rstrip("/")
    qr = db.query(DynamicQR).filter(DynamicQR.slug == slug.strip()).first()
    if not qr:
        raise HTTPException(status_code=404, detail="Dynamic QR code not found.")
    if not is_authorized_for_qr(qr, current_user, request.headers.get("X-QR-Management-Key")):
        raise HTTPException(status_code=403, detail="Not authorized to view this dynamic QR code.")
    return qr.to_dict(base_url)


def is_authorized_for_qr(qr: DynamicQR, user: Optional[User], management_key: Optional[str] = None) -> bool:
    """Check if a user is the owner or an enterprise administrator of the QR code."""
    if qr.user_id is None:
        return bool(qr.management_key_hash and management_key and hmac.compare_digest(qr.management_key_hash, hashlib.sha256(management_key.encode()).hexdigest()))
    if not isinstance(user, User):
        return False
    if user.id == qr.user_id:
        return True
    if qr.organization_id and getattr(user, "organization_id", None) == qr.organization_id and getattr(user, "org_role", None) in ("owner", "admin"):
        return True
    return False


@router.put("/{slug}")
def update_dynamic_qr(
    slug: str,
    req: UpdateDynamicQRRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """Dynamically change destination URL or settings without altering the QR graphic."""
    qr = db.query(DynamicQR).filter(DynamicQR.slug == slug.strip()).first()
    if not qr:
        raise HTTPException(status_code=404, detail="Dynamic QR code not found.")

    if not is_authorized_for_qr(qr, current_user, request.headers.get("X-QR-Management-Key")):
        raise HTTPException(status_code=403, detail="Not authorized to update this dynamic QR code.")

    # Validate all destination changes before mutating the ORM object.
    new_type = (req.content_type or qr.content_type or "url").lower().strip()
    new_data = req.content_data if req.content_data is not None else (json.loads(qr.content_data) if qr.content_data else None)
    new_destination = qr.destination_url
    if req.content_type is not None or req.content_data is not None or req.destination_url is not None:
        try:
            entry = REGISTRY.get(new_type)
            if entry is None or not entry.dynamic:
                raise ValueError("Content type does not support dynamic records.")
            if req.destination_url is not None:
                if entry.builder == "url":
                    new_data = {"url": req.destination_url}
                elif new_type == "text":
                    new_data = {"text": req.destination_url}
                else:
                    raise ValueError("Use structured content_data for this content type.")
            if new_data is None:
                new_data = {"text" if new_type == "text" else "url": new_destination}
            new_destination = build_content_payload(new_type, new_data, dynamic=True)
        except ValueError as exc:
            raise HTTPException(400, detail=str(exc))
    qr.content_type = new_type
    qr.content_data = json.dumps(new_data) if new_data is not None else None
    qr.destination_url = new_destination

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
    request: Request,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Fetch complete scan analytics, timeline, and device metrics."""
    qr = db.query(DynamicQR).filter(DynamicQR.slug == slug.strip()).first()
    if not qr:
        raise HTTPException(status_code=404, detail="Dynamic QR code not found.")

    if not is_authorized_for_qr(qr, current_user, request.headers.get("X-QR-Management-Key")):
        raise HTTPException(status_code=403, detail="Not authorized to view analytics for this dynamic QR code.")

    analytics_data = get_qr_analytics(db, qr)
    return analytics_data


@router.delete("/{slug}")
def delete_dynamic_qr(
    slug: str,
    request: Request,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Delete a dynamic QR code and all its scan events."""
    qr = db.query(DynamicQR).filter(DynamicQR.slug == slug.strip()).first()
    if not qr:
        raise HTTPException(status_code=404, detail="Dynamic QR code not found.")

    if not is_authorized_for_qr(qr, current_user, request.headers.get("X-QR-Management-Key")):
        raise HTTPException(status_code=403, detail="Not authorized to delete this dynamic QR code.")

    invalidate_slug(qr.slug)
    db.delete(qr)
    db.commit()
    return {"status": "deleted", "slug": slug}
