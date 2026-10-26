"""Public dynamic QR redirection gateway with caching, card viewers, and interstitial ads."""

from __future__ import annotations

import json
from fastapi import APIRouter, Depends, HTTPException, Request, BackgroundTasks, Response
from fastapi.responses import HTMLResponse, RedirectResponse
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import DynamicQR
from app.services.analytics_collector import extract_scan_metadata
from app.services.redirect_service import (
    get_cached_slug,
    cache_slug,
    log_scan_event_async,
    render_interstitial_ad_html,
    render_digital_contact_card_html,
    render_wifi_card_html,
    render_text_card_html,
    build_vcard_from_qr,
)

router = APIRouter(tags=["Dynamic Redirect Gateway"])


def _parse_content_data(qr_obj: dict | DynamicQR) -> dict:
    raw = qr_obj.get("content_data") if isinstance(qr_obj, dict) else qr_obj.content_data
    if not raw:
        return {}
    if isinstance(raw, dict):
        return raw
    try:
        return json.loads(raw)
    except Exception:
        return {}


@router.get("/q/{slug}", response_class=HTMLResponse)
def handle_dynamic_qr_redirect(
    slug: str,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    """Scan entrypoint for dynamic QR codes across all content types."""
    clean_slug = slug.strip()

    # 1. Lookup in-memory cache
    cached = get_cached_slug(clean_slug)
    if not cached:
        qr = db.query(DynamicQR).filter(DynamicQR.slug == clean_slug).first()
        if not qr or not qr.is_active:
            raise HTTPException(status_code=404, detail="Dynamic QR code not found or inactive.")
        cached = {
            "id": qr.id,
            "slug": qr.slug,
            "title": qr.title,
            "content_type": qr.content_type or "url",
            "destination_url": qr.destination_url,
            "content_data": qr.content_data,
            "tier": qr.tier,
            "is_active": qr.is_active,
            "total_scans": qr.total_scans,
        }
        cache_slug(clean_slug, cached)

    if not cached.get("is_active"):
        raise HTTPException(status_code=404, detail="This QR code has been disabled.")

    # 2. Extract scan metadata and record asynchronously
    scan_meta = extract_scan_metadata(request)
    background_tasks.add_task(log_scan_event_async, cached["id"], scan_meta)

    content_type = cached.get("content_type", "url")
    destination_url = cached["destination_url"]
    base_url = str(request.base_url).rstrip("/")
    c_data = _parse_content_data(cached)

    # 3. Direct response for Pro Tier
    if cached.get("tier") == "pro":
        if content_type == "vcard":
            html_card = render_digital_contact_card_html(c_data, clean_slug, cached.get("title", ""), tier="pro", base_url=base_url)
            return HTMLResponse(content=html_card, status_code=200)
        elif content_type == "wifi":
            html_card = render_wifi_card_html(c_data, clean_slug, cached.get("title", ""), tier="pro")
            return HTMLResponse(content=html_card, status_code=200)
        elif content_type == "text":
            html_card = render_text_card_html(destination_url, clean_slug, cached.get("title", ""), tier="pro")
            return HTMLResponse(content=html_card, status_code=200)
        else:
            # url, whatsapp, phone, email, sms
            return RedirectResponse(url=destination_url, status_code=302)

    # 4. Interstitial Ad Splash Page for Free Tier
    # Determine post-ad landing destination
    if content_type in ("vcard", "wifi", "text"):
        target_after_ad = f"{base_url}/q/{clean_slug}/card"
    else:
        target_after_ad = destination_url

    html_content = render_interstitial_ad_html(
        destination_url=target_after_ad,
        title=cached.get("title", "Redirecting..."),
        ad_duration_sec=5,
        skip_after_sec=2,
    )
    return HTMLResponse(content=html_content, status_code=200)


@router.get("/q/{slug}/card", response_class=HTMLResponse)
def view_dynamic_qr_card(
    slug: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """View dedicated mobile landing card for vCard, Wi-Fi, and Text."""
    clean_slug = slug.strip()
    qr = db.query(DynamicQR).filter(DynamicQR.slug == clean_slug).first()
    if not qr or not qr.is_active:
        raise HTTPException(status_code=404, detail="Dynamic QR card not found or inactive.")

    base_url = str(request.base_url).rstrip("/")
    c_data = _parse_content_data(qr)
    content_type = qr.content_type or "url"

    if content_type == "vcard":
        html_card = render_digital_contact_card_html(c_data, clean_slug, qr.title, tier=qr.tier, base_url=base_url)
        return HTMLResponse(content=html_card, status_code=200)
    elif content_type == "wifi":
        html_card = render_wifi_card_html(c_data, clean_slug, qr.title, tier=qr.tier)
        return HTMLResponse(content=html_card, status_code=200)
    elif content_type == "text":
        html_card = render_text_card_html(qr.destination_url, clean_slug, qr.title, tier=qr.tier)
        return HTMLResponse(content=html_card, status_code=200)
    else:
        return RedirectResponse(url=qr.destination_url, status_code=302)


@router.get("/q/{slug}/contact.vcf")
def download_dynamic_vcard_file(
    slug: str,
    db: Session = Depends(get_db),
):
    """Directly download .vcf contact card for phone address book import."""
    clean_slug = slug.strip()
    qr = db.query(DynamicQR).filter(DynamicQR.slug == clean_slug).first()
    if not qr or not qr.is_active:
        raise HTTPException(status_code=404, detail="Contact not found or inactive.")

    c_data = _parse_content_data(qr)
    vcf_text = build_vcard_from_qr(c_data)
    filename = f"{clean_slug}_contact.vcf"

    return Response(
        content=vcf_text,
        media_type="text/vcard; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

