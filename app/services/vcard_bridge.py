"""Isolated service module for the Optional Short URL Bridge for vCard QR codes.

Provides:
- Cryptographically secure short ID generation.
- vCard 3.0 serialization with RFC 2426 compliance, Unicode support, and escaping.
- Contact data validation and error handling without logging personal details.
- High-performance in-memory caching and persistent database storage reusing DynamicQR.
- Identifier resolution and public base URL construction.
- Rate limiting helper.
"""

from __future__ import annotations

import html
import json
import logging
import os
import re
import secrets
import string
import time
import urllib.parse
from collections import defaultdict
from typing import Any, Dict, Optional
from sqlalchemy.orm import Session

from app.db.models import DynamicQR
from app.services.redirect_service import cache_slug

logger = logging.getLogger("vcard_bridge")

# 62 alphanumeric characters for compact, URL-safe identifiers
_ALPHANUMERIC = string.ascii_letters + string.digits
_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{4,32}$")

# High-performance in-memory cache for resolved bridge contacts
_BRIDGE_CACHE: Dict[str, Dict[str, Any]] = {}

# Simple sliding window rate limiter: IP -> list of request timestamps
_RATE_LIMITS: Dict[str, list[float]] = defaultdict(list)


def generate_secure_short_id(length: int = 8) -> str:
    """Generate a cryptographically secure, hard-to-guess, URL-safe alphanumeric ID.
    
    Using length=8 over 62 chars yields 62^8 ≈ 2.18 x 10^14 combinations,
    making enumeration or brute-force guessing unfeasible while keeping the
    URL compact for low QR module density.
    """
    return "".join(secrets.choice(_ALPHANUMERIC) for _ in range(length))


def is_valid_bridge_id(identifier: str) -> bool:
    """Validate whether an identifier matches safe alphanumeric format."""
    if not identifier or not isinstance(identifier, str):
        return False
    return bool(_ID_PATTERN.match(identifier.strip()))


def check_rate_limit(client_ip: str, max_requests: int = 120, window_seconds: int = 60) -> bool:
    """Sliding-window request limiter to mitigate scan flooding without extra dependencies."""
    now = time.time()
    cutoff = now - window_seconds
    timestamps = _RATE_LIMITS[client_ip]
    valid_timestamps = [ts for ts in timestamps if ts > cutoff]
    if len(valid_timestamps) >= max_requests:
        _RATE_LIMITS[client_ip] = valid_timestamps
        return False
    valid_timestamps.append(now)
    _RATE_LIMITS[client_ip] = valid_timestamps
    return True


def normalize_contact_data(data: Dict[str, Any]) -> Dict[str, str]:
    """Map frontend camelCase keys to canonical snake_case string fields."""
    key_map = {
        "firstName": "first_name",
        "lastName": "last_name",
        "jobTitle": "job_title",
        "first_name": "first_name",
        "last_name": "last_name",
        "phone": "phone",
        "email": "email",
        "company": "company",
        "job_title": "job_title",
        "website": "website",
        "address": "address",
        "photo_url": "photo_url",
    }
    normalized: Dict[str, str] = {
        "first_name": "",
        "last_name": "",
        "phone": "",
        "email": "",
        "company": "",
        "job_title": "",
        "website": "",
        "address": "",
        "photo_url": "",
    }
    if not isinstance(data, dict):
        return normalized

    for k, v in data.items():
        canonical = key_map.get(k)
        if canonical:
            normalized[canonical] = str(v).strip() if v is not None else ""
    return normalized


def validate_bridge_contact(data: Dict[str, Any]) -> Dict[str, str]:
    """Validate contact requirements.
    
    Rules:
    - At least first_name or last_name must be present.
    - At least phone or email must be present.
    - Field lengths bounded to prevent abuse.
    - Control characters stripped (newlines allowed in address).
    """
    contact = normalize_contact_data(data)

    has_name = bool(contact["first_name"] or contact["last_name"])
    if not has_name:
        raise ValueError("vCard requires a name (first_name or last_name must be non-empty).")

    has_contact = bool(contact["phone"] or contact["email"])
    if not has_contact:
        raise ValueError("vCard requires at least one contact method: phone or email.")

    # Sanitize and length check
    limits = {
        "first_name": 100,
        "last_name": 100,
        "phone": 50,
        "email": 120,
        "company": 120,
        "job_title": 120,
        "website": 255,
        "address": 500,
        "photo_url": 2048,
    }
    for field, max_len in limits.items():
        val = contact[field]
        if len(val) > max_len:
            contact[field] = val[:max_len]
        # Strip forbidden null bytes and non-printable controls
        cleaned = re.sub(r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]", "", contact[field])
        if field != "address":
            cleaned = cleaned.replace("\r", " ").replace("\n", " ")
        contact[field] = cleaned.strip()

    return contact


def escape_vcard_value(text: str) -> str:
    """RFC 2426 escaping for vCard 3.0 text fields.
    
    Backslash, semicolon, comma and newlines are escaped. Backslash is escaped first.
    """
    if not text:
        return ""
    escaped = text.replace("\\", "\\\\")
    escaped = escaped.replace(";", "\\;")
    escaped = escaped.replace(",", "\\,")
    escaped = escaped.replace("\r\n", "\\n").replace("\n", "\\n").replace("\r", "\\n")
    return escaped


def serialize_vcard_3(data: Dict[str, Any]) -> str:
    """Format RFC 2426 compliant vCard 3.0 text with CRLF line endings and UTF-8 encoding."""
    contact = normalize_contact_data(data)

    first = contact.get("first_name", "")
    last = contact.get("last_name", "")
    full_name = f"{first} {last}".strip()

    lines = ["BEGIN:VCARD", "VERSION:3.0"]

    escaped_last = escape_vcard_value(last)
    escaped_first = escape_vcard_value(first)
    lines.append(f"N:{escaped_last};{escaped_first};;;")

    if full_name:
        lines.append(f"FN:{escape_vcard_value(full_name)}")
    else:
        # Fallback to org or contact if name was missing
        fallback = contact.get("company", "Contact")
        lines.append(f"FN:{escape_vcard_value(fallback)}")

    if contact.get("company"):
        lines.append(f"ORG:{escape_vcard_value(contact['company'])}")

    if contact.get("job_title"):
        lines.append(f"TITLE:{escape_vcard_value(contact['job_title'])}")

    if contact.get("phone"):
        lines.append(f"TEL;TYPE=CELL,VOICE:{escape_vcard_value(contact['phone'])}")

    if contact.get("email"):
        lines.append(f"EMAIL;TYPE=INTERNET:{escape_vcard_value(contact['email'])}")

    if contact.get("website"):
        url = contact["website"]
        if not (url.startswith("http://") or url.startswith("https://")):
            url = f"https://{url}"
        lines.append(f"URL:{url}")

    if contact.get("address"):
        escaped_addr = escape_vcard_value(contact["address"])
        lines.append(f"ADR;TYPE=WORK:;;{escaped_addr};;;;")

    lines.append("END:VCARD")
    # RFC 2426 requires CRLF line endings
    return "\r\n".join(lines) + "\r\n"


def get_bridge_public_url(bridge_id: str, request_base_url: str = "") -> str:
    """Resolve public Short URL using configuration or request base URL.
    
    Precedence:
    1. QRSTUDIO_PUBLIC_BASE_URL or SHORT_URL_BASE or VCARD_BRIDGE_BASE_URL env vars.
    2. request_base_url from caller.
    3. Safe default fallback.
    """
    configured = (
        os.getenv("QRSTUDIO_PUBLIC_BASE_URL")
        or os.getenv("SHORT_URL_BASE")
        or os.getenv("VCARD_BRIDGE_BASE_URL")
    )
    if configured:
        base = configured.strip().rstrip("/")
    elif request_base_url:
        base = request_base_url.strip().rstrip("/")
    else:
        base = ""

    if base:
        return f"{base}/c/{bridge_id}"
    return f"/c/{bridge_id}"


def cache_bridge_record(bridge_id: str, data: Dict[str, Any]) -> None:
    """Cache bridge record in memory for sub-millisecond retrieval."""
    _BRIDGE_CACHE[bridge_id] = data
    # Also synchronize with redirect_service cache if compatible
    cache_slug(bridge_id, data)


def get_cached_bridge_record(bridge_id: str) -> Optional[Dict[str, Any]]:
    return _BRIDGE_CACHE.get(bridge_id)


def store_bridge_contact(
    db: Session,
    contact_data: Dict[str, Any],
    bridge_id: Optional[str] = None,
    base_url: str = "",
) -> Dict[str, Any]:
    """Store or update a vCard contact securely reusing DynamicQR infrastructure.
    
    Returns dictionary with {id, short_url, vcard, content_data}.
    """
    validated = validate_bridge_contact(contact_data)
    vcard_text = serialize_vcard_3(validated)

    full_name = f"{validated.get('first_name', '')} {validated.get('last_name', '')}".strip() or "Contact Card"

    existing_qr: Optional[DynamicQR] = None
    if bridge_id and is_valid_bridge_id(bridge_id):
        existing_qr = db.query(DynamicQR).filter(DynamicQR.slug == bridge_id.strip()).first()

    if existing_qr:
        # Update existing record
        final_id = existing_qr.slug
        existing_qr.title = full_name
        existing_qr.content_type = "vcard"
        existing_qr.destination_url = vcard_text
        existing_qr.content_data = json.dumps(validated)
        existing_qr.is_active = True
        db.commit()
        db.refresh(existing_qr)
        qr_obj = existing_qr
    else:
        # Generate new collision-resistant identifier
        for _ in range(10):
            candidate_id = generate_secure_short_id(8)
            if not db.query(DynamicQR).filter(DynamicQR.slug == candidate_id).first():
                final_id = candidate_id
                break
        else:
            raise RuntimeError("Failed to generate a unique short identifier.")

        qr_obj = DynamicQR(
            slug=final_id,
            title=full_name,
            content_type="vcard",
            destination_url=vcard_text,
            content_data=json.dumps(validated),
            tier="pro",
            is_active=True,
            total_scans=0,
        )
        db.add(qr_obj)
        db.commit()
        db.refresh(qr_obj)

    # Prime in-memory cache
    cache_data = {
        "id": qr_obj.id,
        "slug": final_id,
        "title": qr_obj.title,
        "content_type": "vcard",
        "destination_url": vcard_text,
        "content_data": validated,
        "vcard_text": vcard_text,
        "tier": qr_obj.tier,
        "is_active": qr_obj.is_active,
        "total_scans": qr_obj.total_scans,
    }
    cache_bridge_record(final_id, cache_data)

    short_url = get_bridge_public_url(final_id, base_url)
    return {
        "id": final_id,
        "short_url": short_url,
        "vcard": vcard_text,
        "content_data": validated,
    }


def resolve_bridge_id(db: Session, bridge_id: str) -> Optional[Dict[str, Any]]:
    """Resolve an identifier to its contact data and vCard text.
    
    Checks memory cache first, then database. Returns None if invalid or inactive.
    """
    clean_id = bridge_id.strip()
    if not is_valid_bridge_id(clean_id):
        return None

    # 1. In-memory cache
    cached = get_cached_bridge_record(clean_id)
    if cached and cached.get("is_active"):
        if "vcard_text" not in cached:
            raw_data = cached.get("content_data")
            if isinstance(raw_data, str):
                try:
                    raw_data = json.loads(raw_data)
                except Exception:
                    raw_data = {}
            cached["vcard_text"] = serialize_vcard_3(raw_data or {})
        return cached

    # 2. Database query
    qr = db.query(DynamicQR).filter(DynamicQR.slug == clean_id).first()
    if not qr or not qr.is_active:
        return None

    c_data: Dict[str, Any] = {}
    if qr.content_data:
        try:
            c_data = json.loads(qr.content_data)
        except Exception:
            c_data = {}

    vcard_text = serialize_vcard_3(c_data)
    record = {
        "id": qr.id,
        "slug": qr.slug,
        "title": qr.title,
        "content_type": qr.content_type or "vcard",
        "destination_url": qr.destination_url,
        "content_data": c_data,
        "vcard_text": vcard_text,
        "tier": qr.tier,
        "is_active": qr.is_active,
        "total_scans": qr.total_scans,
    }
    cache_bridge_record(clean_id, record)
    return record


def render_bridge_contact_page_html(
    contact_data: Dict[str, Any],
    vcard_text: str,
    bridge_id: str,
    base_url: str = "",
) -> str:
    """Render a mobile-first, responsive contact presentation landing page.
    
    Styled to match the QR Logo Studio warm paper and forest-green visual identity.
    Provides:
    - Contact avatar monogram, name, job title, company.
    - Quick actions (phone, email, website, map).
    - Detailed contact rows with icons.
    - Prominent 'Add to Contacts' button utilizing the Web Share API (navigator.share)
      with fallback to direct .vcf download.
    - Guidance toast advising users how to open and save the contact file.
    - Fallback direct link to /c/:id.vcf.
    - Security headers (noindex, nofollow, zero external CDNs, XSS-safe escaping).
    """
    contact = normalize_contact_data(contact_data)
    first_name = contact.get("first_name", "")
    last_name = contact.get("last_name", "")
    company = contact.get("company", "")
    job_title = contact.get("job_title", "")
    phone = contact.get("phone", "")
    email = contact.get("email", "")
    website = contact.get("website", "")
    address = contact.get("address", "")
    photo_url = contact.get("photo_url", "")

    full_name = f"{first_name} {last_name}".strip()
    if not full_name:
        full_name = company or "Contact"

    # Initials monogram
    if first_name and last_name:
        initials = (first_name[0] + last_name[0]).upper()
    elif first_name:
        initials = first_name[:2].upper()
    elif last_name:
        initials = last_name[:2].upper()
    elif company:
        initials = company[:2].upper()
    else:
        initials = "VC"

    # Subtitle (Job title and company)
    sub_parts = [p for p in (job_title, company) if p]
    subtitle = " · ".join(sub_parts)

    # Safe HTML-escaped strings
    safe_full_name = html.escape(full_name)
    safe_subtitle = html.escape(subtitle)
    safe_initials = html.escape(initials)
    try:
        photo = urllib.parse.urlsplit(photo_url)
        valid_photo = photo.scheme == 'https' and bool(photo.hostname)
    except ValueError:
        valid_photo = False
    avatar = f'<img src="{html.escape(photo_url, quote=True)}" alt="" style="width:100%;height:100%;object-fit:cover">' if valid_photo else safe_initials

    # Safe filename for .vcf download
    safe_file_slug = re.sub(r"[^A-Za-z0-9_-]", "_", full_name).strip("_")
    vcf_filename = f"{safe_file_slug or 'contact'}.vcf"

    # Public direct .vcf download URL
    direct_vcf_url = f"/c/{bridge_id}.vcf"
    if base_url:
        direct_vcf_url = f"{base_url.rstrip('/')}/c/{bridge_id}.vcf"

    # Safe JSON for script tag
    vcard_json = json.dumps(vcard_text).replace("<", "\\u003c")
    name_json = json.dumps(full_name).replace("<", "\\u003c")
    filename_json = json.dumps(vcf_filename).replace("<", "\\u003c")
    direct_url_json = json.dumps(direct_vcf_url).replace("<", "\\u003c")

    # Build Quick Action buttons
    quick_btns = []
    if phone:
        safe_tel = html.escape(phone)
        tel_href = re.sub(r"[^\d+]", "", phone) or safe_tel
        quick_btns.append(
            f'<a href="tel:{tel_href}" class="quick-btn" title="Call" aria-label="Call {safe_tel}">'
            f'<svg viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>'
            f'</a>'
        )
        whatsapp_digits = re.sub(r'\D', '', phone)
        if phone.strip().startswith('+') and 8 <= len(whatsapp_digits) <= 15:
            quick_btns.append(f'<a href="https://wa.me/{whatsapp_digits}" target="_blank" rel="noopener noreferrer" class="quick-btn" title="WhatsApp" aria-label="Chat on WhatsApp">WA</a>')
    if email:
        safe_email = html.escape(email)
        quick_btns.append(
            f'<a href="mailto:{safe_email}" class="quick-btn" title="Email" aria-label="Email {safe_email}">'
            f'<svg viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>'
            f'</a>'
        )
    if website:
        web_href = website if (website.startswith("http://") or website.startswith("https://")) else f"https://{website}"
        safe_web_href = html.escape(web_href)
        quick_btns.append(
            f'<a href="{safe_web_href}" target="_blank" rel="noopener noreferrer" class="quick-btn" title="Website" aria-label="Website">'
            f'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>'
            f'</a>'
        )
    if address:
        map_href = f"https://maps.google.com/?q={urllib.parse.quote(address)}"
        quick_btns.append(
            f'<a href="{map_href}" target="_blank" rel="noopener noreferrer" class="quick-btn" title="Directions" aria-label="Directions">'
            f'<svg viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>'
            f'</a>'
        )
    quick_html = f'<div class="quick-actions">{"".join(quick_btns)}</div>' if quick_btns else ""

    # Build Detail Rows
    detail_rows = []
    if phone:
        safe_phone = html.escape(phone)
        tel_href = re.sub(r"[^\d+]", "", phone) or safe_phone
        detail_rows.append(
            f'<div class="detail-item">'
            f'<div class="detail-icon"><svg viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></div>'
            f'<div class="detail-content"><div class="detail-label">Mobile Phone</div><a href="tel:{tel_href}" class="detail-val detail-link">{safe_phone}</a></div>'
            f'</div>'
        )
    if email:
        safe_email = html.escape(email)
        detail_rows.append(
            f'<div class="detail-item">'
            f'<div class="detail-icon"><svg viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg></div>'
            f'<div class="detail-content"><div class="detail-label">Email Address</div><a href="mailto:{safe_email}" class="detail-val detail-link">{safe_email}</a></div>'
            f'</div>'
        )
    if company or job_title:
        title_org = html.escape(" · ".join([p for p in (job_title, company) if p]))
        detail_rows.append(
            f'<div class="detail-item">'
            f'<div class="detail-icon"><svg viewBox="0 0 24 24"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M8 10h.01"/><path d="M16 10h.01"/><path d="M8 14h.01"/><path d="M16 14h.01"/></svg></div>'
            f'<div class="detail-content"><div class="detail-label">Organization</div><div class="detail-val">{title_org}</div></div>'
            f'</div>'
        )
    if website:
        web_href = website if (website.startswith("http://") or website.startswith("https://")) else f"https://{website}"
        safe_web_href = html.escape(web_href)
        display_web = html.escape(website.replace("https://", "").replace("http://", "").rstrip("/"))
        detail_rows.append(
            f'<div class="detail-item">'
            f'<div class="detail-icon"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg></div>'
            f'<div class="detail-content"><div class="detail-label">Website</div><a href="{safe_web_href}" target="_blank" rel="noopener noreferrer" class="detail-val detail-link">{display_web}</a></div>'
            f'</div>'
        )
    if address:
        safe_addr = html.escape(address).replace("\n", "<br>")
        detail_rows.append(
            f'<div class="detail-item">'
            f'<div class="detail-icon"><svg viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></div>'
            f'<div class="detail-content"><div class="detail-label">Address</div><div class="detail-val">{safe_addr}</div></div>'
            f'</div>'
        )

    details_html = f'<div class="details-list">{"".join(detail_rows)}</div>' if detail_rows else ""

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <meta name="robots" content="noindex, nofollow">
  <meta name="format-detection" content="telephone=no">
  <title>{safe_full_name} | Contact Card</title>
  <style>
    :root {{
      --bg-page: #FAFAF8;
      --bg-card: #FFFFFF;
      --border: #E4E2D9;
      --border-subtle: #EFEFE9;
      --text-main: #1A1A1A;
      --text-muted: #57534E;
      --text-light: #8C887B;
      --green-primary: #1F4D3A;
      --green-hover: #16392B;
      --green-active: #0F281E;
      --green-light: #EBF4F0;
      --green-border: #C4DCCE;
    }}
    * {{
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-tap-highlight-color: transparent;
    }}
    body {{
      background-color: var(--bg-page);
      color: var(--text-main);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 20px 16px;
    }}
    .card-wrap {{
      width: 100%;
      max-width: 400px;
      margin: auto 0;
    }}
    .contact-card {{
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 20px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.02);
      overflow: hidden;
    }}
    .card-header {{
      padding: 32px 24px 14px 24px;
      text-align: center;
    }}
    .avatar {{
      width: 76px;
      height: 76px;
      border-radius: 50%;
      background: var(--green-primary);
      color: #FFFFFF;
      font-size: 26px;
      font-weight: 700;
      letter-spacing: 0.5px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 16px auto;
      box-shadow: 0 6px 16px rgba(31, 77, 58, 0.22);
    }}
    .contact-name {{
      font-size: 22px;
      font-weight: 700;
      color: var(--text-main);
      line-height: 1.25;
      margin-bottom: 6px;
    }}
    .contact-subtitle {{
      font-size: 14px;
      color: var(--text-muted);
      line-height: 1.4;
    }}
    .quick-actions {{
      display: flex;
      justify-content: center;
      gap: 12px;
      padding: 6px 24px 16px 24px;
    }}
    .quick-btn {{
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: #F7F7F4;
      border: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--green-primary);
      text-decoration: none;
      transition: all 0.15s ease;
    }}
    .quick-btn:hover, .quick-btn:active {{
      background: var(--green-light);
      border-color: var(--green-border);
      transform: scale(1.05);
    }}
    .quick-btn svg {{
      width: 20px;
      height: 20px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }}
    .actions-box {{
      padding: 6px 24px 20px 24px;
    }}
    .btn-save {{
      width: 100%;
      height: 50px;
      border-radius: 12px;
      background: var(--green-primary);
      color: #FFFFFF;
      font-size: 16px;
      font-weight: 600;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      box-shadow: 0 4px 14px rgba(31, 77, 58, 0.25);
      transition: background 0.15s ease, transform 0.1s ease;
    }}
    .btn-save:hover {{
      background: var(--green-hover);
    }}
    .btn-save:active {{
      background: var(--green-active);
      transform: scale(0.99);
    }}
    .btn-save svg {{
      width: 20px;
      height: 20px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }}
    .download-wrap {{
      text-align: center;
      margin-top: 10px;
    }}
    .download-link {{
      font-size: 13px;
      color: var(--text-muted);
      text-decoration: none;
      border-bottom: 1px dashed var(--border);
      padding-bottom: 1px;
    }}
    .download-link:hover {{
      color: var(--green-primary);
      border-bottom-color: var(--green-primary);
    }}
    .toast-banner {{
      display: none;
      margin-top: 12px;
      padding: 12px 14px;
      background: var(--green-light);
      border: 1px solid var(--green-border);
      border-radius: 10px;
      font-size: 13px;
      color: var(--green-primary);
      line-height: 1.4;
      text-align: center;
    }}
    .toast-banner.show {{
      display: block;
      animation: fadeIn 0.2s ease;
    }}
    @keyframes fadeIn {{
      from {{ opacity: 0; transform: translateY(-4px); }}
      to {{ opacity: 1; transform: translateY(0); }}
    }}
    .details-list {{
      border-top: 1px solid var(--border-subtle);
      padding: 18px 24px 24px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }}
    .detail-item {{
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }}
    .detail-icon {{
      width: 20px;
      height: 20px;
      color: var(--green-primary);
      flex-shrink: 0;
      margin-top: 2px;
    }}
    .detail-icon svg {{
      width: 100%;
      height: 100%;
      stroke: currentColor;
      fill: none;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }}
    .detail-content {{
      flex: 1;
      min-width: 0;
    }}
    .detail-label {{
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--text-light);
      margin-bottom: 2px;
    }}
    .detail-val {{
      font-size: 14px;
      color: var(--text-main);
      word-break: break-word;
      line-height: 1.4;
    }}
    .detail-link {{
      color: var(--green-primary);
      text-decoration: none;
    }}
    .detail-link:hover {{
      text-decoration: underline;
    }}
    .footer-brand {{
      text-align: center;
      margin-top: 20px;
      font-size: 12px;
      color: var(--text-light);
    }}
  </style>
</head>
<body>
  <div class="card-wrap">
    <div class="contact-card">
      <div class="card-header">
        <div class="avatar">{avatar}</div>
        <h1 class="contact-name">{safe_full_name}</h1>
        {f'<div class="contact-subtitle">{safe_subtitle}</div>' if safe_subtitle else ''}
      </div>

      {quick_html}

      <div class="actions-box">
        <button type="button" id="btn-add-contact" class="btn-save">
          <svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
          <span>Add to Contacts</span>
        </button>
        <div class="download-wrap">
          <a href="{direct_vcf_url}" class="download-link" download="{vcf_filename}">Download .vcf card directly</a>
        </div>
        <div id="toast-banner" class="toast-banner" role="status" aria-live="polite"></div>
      </div>

      {details_html}
    </div>
    <div class="footer-brand">Generated with QR Logo Studio</div>
  </div>

  <script>
  (function() {{
    const vcardRaw = {vcard_json};
    const contactName = {name_json};
    const filename = {filename_json};
    const directUrl = {direct_url_json};

    const btn = document.getElementById("btn-add-contact");
    const toast = document.getElementById("toast-banner");

    function showToast(msg) {{
      if (!toast) return;
      toast.textContent = msg;
      toast.className = "toast-banner show";
    }}

    function doDirectDownload() {{
      try {{
        const blob = new Blob([vcardRaw], {{ type: "text/vcard;charset=utf-8" }});
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(function() {{
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }}, 300);
        showToast("Contact file downloaded. Tap 'Open' or check your Downloads to save to Contacts.");
      }} catch (e) {{
        window.location.href = directUrl;
      }}
    }}

    if (btn) {{
      btn.addEventListener("click", async function() {{
        if (typeof navigator !== "undefined" && navigator.share && navigator.canShare) {{
          try {{
            const file = new File([vcardRaw], filename, {{ type: "text/vcard" }});
            if (navigator.canShare({{ files: [file] }})) {{
              await navigator.share({{
                files: [file],
                title: contactName,
                text: "Save " + contactName + " to contacts"
              }});
              showToast("Share sheet opened. Choose Contacts to save.");
              return;
            }}
          }} catch (err) {{
            if (err && err.name === "AbortError") {{
              return;
            }}
          }}
        }}
        doDirectDownload();
      }});
    }}
  }})();
  </script>
</body>
</html>"""

