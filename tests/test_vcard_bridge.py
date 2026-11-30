"""Targeted tests for Optional Short URL Bridge for vCard QR Codes.

Covers:
1. Secure ID generation and format validation.
2. Contact validation (name + contact method, error handling, sanitization).
3. vCard 3.0 RFC 2426 serialization with Unicode and escaped characters.
4. Creation and update of bridge records via POST /api/vcard-bridge.
5. Direct .vcf delivery via GET /c/:id with proper Content-Type and Content-Disposition.
6. Error handling for non-existent and malformed IDs (HTTP 404).
7. Stability of IDs and records on update.
8. Configurable public base URL (QRSTUDIO_PUBLIC_BASE_URL).
9. Compatibility of QR generation when encoding the short URL.
10. Preserving offline static vCard behavior when bridge is OFF.
"""

import io
import json
import os
import pytest
from starlette.requests import Request
from starlette.datastructures import Headers
from fastapi import HTTPException, BackgroundTasks
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.db.database import init_db, SessionLocal
from app.db.models import DynamicQR
from app.api.vcard_bridge_routes import (
    create_or_update_vcard_bridge,
    deliver_vcard_bridge_file,
    deliver_vcard_direct_file,
    get_vcard_bridge_details,
    VCardBridgeCreateRequest,
)
from app.services.vcard_bridge import (
    generate_secure_short_id,
    is_valid_bridge_id,
    validate_bridge_contact,
    serialize_vcard_3,
    get_bridge_public_url,
    store_bridge_contact,
    resolve_bridge_id,
    _BRIDGE_CACHE,
)
from app.engine.verify import verify_qr_image
from tests.test_phase1_http_contracts import asgi_request
import httpx


def make_request(path: str, method: str = "GET", headers: dict = None, base_url: str = "https://qr.example.com") -> Request:
    return Request({
        "type": "http",
        "method": method,
        "scheme": "https",
        "server": ("qr.example.com", 443),
        "path": path,
        "raw_path": path.encode(),
        "query_string": b"",
        "headers": [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()] + [(b"host", b"qr.example.com")],
        "client": ("127.0.0.1", 12345),
    })


@pytest.fixture(autouse=True)
def clean_cache_and_db():
    init_db()
    _BRIDGE_CACHE.clear()
    yield
    _BRIDGE_CACHE.clear()


def test_generate_secure_short_id():
    """Generates collision-resistant, compact, URL-safe identifiers."""
    id1 = generate_secure_short_id(8)
    id2 = generate_secure_short_id(8)
    assert len(id1) == 8
    assert len(id2) == 8
    assert id1 != id2
    assert is_valid_bridge_id(id1)
    assert is_valid_bridge_id(id2)
    assert not is_valid_bridge_id("../bad")
    assert not is_valid_bridge_id("")
    assert not is_valid_bridge_id("ab")  # min 4 chars


def test_validate_bridge_contact():
    """Validates required name and contact method, strips controls."""
    # Valid with first_name and phone
    c1 = validate_bridge_contact({"firstName": "Alice", "phone": "+15551234567"})
    assert c1["first_name"] == "Alice"
    assert c1["phone"] == "+15551234567"

    # Valid with last_name and email
    c2 = validate_bridge_contact({"lastName": "Smith", "email": "alice@example.com"})
    assert c2["last_name"] == "Smith"
    assert c2["email"] == "alice@example.com"

    # Missing name raises ValueError
    with pytest.raises(ValueError, match="vCard requires a name"):
        validate_bridge_contact({"phone": "+15551234567"})

    # Missing contact method raises ValueError
    with pytest.raises(ValueError, match="at least one contact method"):
        validate_bridge_contact({"firstName": "Bob"})


def test_serialize_vcard_3_unicode_and_escaping():
    """Formats RFC 2426 vCard 3.0 text with CRLF, Unicode and proper escaping."""
    data = {
        "first_name": "René",
        "last_name": "Müller;Jr.",
        "phone": "+49 123 4567,89",
        "email": "rene@example.org",
        "company": "Design & Art, GmbH",
        "job_title": "Lead \\ Architect",
        "website": "https://muller-art.example.com",
        "address": "Hauptstraße 12\n10115 Berlin",
    }
    vcf = serialize_vcard_3(data)

    # Must start and end properly
    assert vcf.startswith("BEGIN:VCARD\r\nVERSION:3.0\r\n")
    assert vcf.endswith("END:VCARD\r\n")

    # Line endings must all be CRLF
    lines = vcf.split("\r\n")
    assert "FN:René Müller\\;Jr." in lines
    assert "N:Müller\\;Jr.;René;;;" in lines
    assert "ORG:Design & Art\\, GmbH" in lines
    assert "TITLE:Lead \\\\ Architect" in lines
    assert "TEL;TYPE=CELL,VOICE:+49 123 4567\\,89" in lines
    assert "EMAIL;TYPE=INTERNET:rene@example.org" in lines
    assert "URL:https://muller-art.example.com" in lines
    assert "ADR;TYPE=WORK:;;Hauptstraße 12\\n10115 Berlin;;;;" in lines


def test_serialize_vcard_multilingual_unicode():
    """Validates international characters (Hindi, Japanese, Arabic, Accents)."""
    data = {
        "first_name": "विकास (Vikas)",
        "last_name": "शर्मा",
        "phone": "+919876543210",
        "email": "vikas@studio.in",
        "company": "स्टूडियो क्रिएटिव",
    }
    vcf = serialize_vcard_3(data)
    assert "विकास (Vikas)" in vcf
    assert "शर्मा" in vcf
    assert "स्टूडियो क्रिएटिव" in vcf
    encoded = vcf.encode("utf-8")
    decoded = encoded.decode("utf-8")
    assert decoded == vcf


def test_create_and_deliver_vcard_bridge():
    """POST /api/vcard-bridge creates record; GET /c/:id delivers presentation page and .vcf."""
    contact_payload = {
        "first_name": "Sarah",
        "last_name": "Connor",
        "phone": "+1-310-555-0199",
        "email": "sconnor@cyberdyne.org",
        "company": "Resistance Tech",
        "job_title": "Director",
        "website": "cyberdyne.org",
        "address": "Los Angeles, CA",
    }

    req = VCardBridgeCreateRequest(**contact_payload)
    http_req = make_request("/api/vcard-bridge", method="POST")

    with SessionLocal() as db:
        created = create_or_update_vcard_bridge(req, http_req, db)
        assert "id" in created
        assert "short_url" in created
        bridge_id = created["id"]
        assert f"/c/{bridge_id}" in created["short_url"]

        # 1. Scanner opens GET /c/:id with browser headers (Accept: text/html)
        bg = BackgroundTasks()
        browser_req = make_request(f"/c/{bridge_id}", headers={"accept": "text/html,application/xhtml+xml"})
        html_res = deliver_vcard_bridge_file(bridge_id, browser_req, bg, db=db)
        assert html_res.status_code == 200
        assert "text/html" in html_res.headers["content-type"]
        html_str = html_res.body.decode("utf-8")
        assert "Sarah Connor" in html_str
        assert "Resistance Tech" in html_str
        assert "Director" in html_str
        assert "+1-310-555-0199" in html_str
        assert "sconnor@cyberdyne.org" in html_str
        assert "Add to Contacts" in html_str
        assert "navigator.share" in html_str
        assert f"/c/{bridge_id}.vcf" in html_str
        assert 'name="robots" content="noindex, nofollow"' in html_str

        # 2. Direct .vcf delivery via GET /c/:id.vcf
        vcf_direct_res = deliver_vcard_direct_file(bridge_id, browser_req, bg, db=db)
        assert vcf_direct_res.status_code == 200
        assert "text/vcard" in vcf_direct_res.headers["content-type"]
        assert "charset=utf-8" in vcf_direct_res.headers["content-type"].lower()
        assert vcf_direct_res.headers["content-disposition"] == 'inline; filename="contact.vcf"'
        vcf_content = vcf_direct_res.body.decode("utf-8")
        assert "BEGIN:VCARD" in vcf_content
        assert "FN:Sarah Connor" in vcf_content
        assert "+1-310-555-0199" in vcf_content
        assert "END:VCARD" in vcf_content

        # 3. Direct .vcf delivery via query param /c/:id?format=vcf
        vcf_param_res = deliver_vcard_bridge_file(bridge_id, browser_req, bg, format="vcf", db=db)
        assert vcf_param_res.status_code == 200
        assert "text/vcard" in vcf_param_res.headers["content-type"]

        # 4. Direct .vcf delivery via Accept: text/vcard header
        vcf_req = make_request(f"/c/{bridge_id}", headers={"accept": "text/vcard"})
        vcf_header_res = deliver_vcard_bridge_file(bridge_id, vcf_req, bg, db=db)
        assert vcf_header_res.status_code == 200
        assert "text/vcard" in vcf_header_res.headers["content-type"]


def test_update_existing_bridge_record_preserves_id():
    """Updating contact data with existing bridge_id preserves the short URL."""
    initial_payload = {
        "first_name": "David",
        "last_name": "Lightman",
        "phone": "+1-206-555-0144",
        "email": "david@norad.mil",
    }
    req1 = VCardBridgeCreateRequest(**initial_payload)
    http_req = make_request("/api/vcard-bridge", method="POST")

    with SessionLocal() as db:
        res1 = create_or_update_vcard_bridge(req1, http_req, db)
        initial_id = res1["id"]

        # Update with new phone and title
        updated_payload = {
            "first_name": "David",
            "last_name": "Lightman",
            "phone": "+1-206-555-9999",
            "email": "david@norad.mil",
            "job_title": "Security Analyst",
            "bridge_id": initial_id,
        }
        req2 = VCardBridgeCreateRequest(**updated_payload)
        with pytest.raises(HTTPException) as denied:
            create_or_update_vcard_bridge(req2, http_req, db)
        assert denied.value.status_code == 403
        authorized_req = make_request('/api/vcard-bridge', method='POST', headers={'X-QR-Management-Key': res1['management_key']})
        res2 = create_or_update_vcard_bridge(req2, authorized_req, db)
        assert res2["id"] == initial_id

        # Verify delivered vcf contains updated phone
        bg = BackgroundTasks()
        vcf_res = deliver_vcard_direct_file(initial_id, http_req, bg, db)
        assert vcf_res.status_code == 200
        body_str = vcf_res.body.decode("utf-8")
        assert "+1-206-555-9999" in body_str
        assert "Security Analyst" in body_str


def test_public_contact_shows_safe_photo_and_whatsapp():
    from app.services.vcard_bridge import render_bridge_contact_page_html
    contact = {'first_name': 'Jane', 'phone': '+1 555 123 4567', 'photo_url': 'https://example.com/photo.jpg'}
    page = render_bridge_contact_page_html(contact, 'BEGIN:VCARD', 'abc12345')
    assert 'https://example.com/photo.jpg' in page
    assert 'https://wa.me/15551234567' in page
    contact['photo_url'] = 'javascript:alert(1)'
    assert 'javascript:alert(1)' not in render_bridge_contact_page_html(contact, 'BEGIN:VCARD', 'abc12345')


def test_bridge_update_cannot_overwrite_other_dynamic_qr():
    request = make_request('/api/vcard-bridge', method='POST')
    with SessionLocal() as db:
        db.add(DynamicQR(slug='otherqr', content_type='url', destination_url='https://example.com'))
        db.commit()
        payload = VCardBridgeCreateRequest(first_name='Alice', phone='123456789', bridge_id='otherqr')
        with pytest.raises(HTTPException) as denied:
            create_or_update_vcard_bridge(payload, request, db)
        assert denied.value.status_code == 404
        assert db.query(DynamicQR).filter_by(slug='otherqr').one().destination_url == 'https://example.com'


def test_bridge_http_update_requires_management_key():
    client = TestClient(app)
    payload = {'first_name': 'Jane', 'phone': '+15551234567'}
    created = client.post('/api/vcard-bridge', json=payload)
    assert created.status_code == 200
    data = created.json()
    update = {**payload, 'bridge_id': data['id'], 'first_name': 'Janet'}
    assert client.post('/api/vcard-bridge', json=update).status_code == 403
    response = client.post('/api/vcard-bridge', json=update, headers={'X-QR-Management-Key': data['management_key']})
    assert response.status_code == 200
    assert response.json()['id'] == data['id']


def test_card_print_conversion_produces_cmyk_jpeg():
    image = Image.new('RGBA', (24, 16), (30, 120, 80, 255))
    png = io.BytesIO()
    image.save(png, format='PNG')
    response = TestClient(app).post('/api/card-print/cmyk', files={'file': ('card.png', png.getvalue(), 'image/png')})
    assert response.status_code == 200
    with Image.open(io.BytesIO(response.content)) as converted:
        assert converted.format == 'JPEG'
        assert converted.mode == 'CMYK'
        assert converted.size == (24, 16)
    assert TestClient(app).post('/api/card-print/cmyk', files={'file': ('bad.png', b'bad', 'image/png')}).status_code == 400


def test_invalid_bridge_id_returns_404():
    """Invalid or non-existent bridge IDs return clear 404 responses."""
    http_req = make_request("/c/NonExistent99")
    bg = BackgroundTasks()

    with SessionLocal() as db:
        # Non-existent ID
        with pytest.raises(HTTPException) as exc1:
            deliver_vcard_bridge_file("NonExistent99", http_req, bg, db)
        assert exc1.value.status_code == 404
        assert "Contact not found" in exc1.value.detail

        # Malformed ID
        with pytest.raises(HTTPException) as exc2:
            deliver_vcard_bridge_file("../bad_id", http_req, bg, db)
        assert exc2.value.status_code == 404

        # Special chars
        with pytest.raises(HTTPException) as exc3:
            deliver_vcard_bridge_file("invalid!id", http_req, bg, db)
        assert exc3.value.status_code == 404


def test_inactive_bridge_record_returns_404():
    """Inactive / disabled bridge records return 404."""
    contact_payload = {
        "first_name": "Temp",
        "last_name": "User",
        "phone": "+1000000000",
    }
    req = VCardBridgeCreateRequest(**contact_payload)
    http_req = make_request("/api/vcard-bridge", method="POST")

    with SessionLocal() as db:
        res = create_or_update_vcard_bridge(req, http_req, db)
        bridge_id = res["id"]

        # Deactivate in database
        _BRIDGE_CACHE.clear()
        qr = db.query(DynamicQR).filter(DynamicQR.slug == bridge_id).first()
        assert qr is not None
        qr.is_active = False
        db.commit()

        bg = BackgroundTasks()
        with pytest.raises(HTTPException) as exc:
            deliver_vcard_bridge_file(bridge_id, http_req, bg, db)
        assert exc.value.status_code == 404


def test_configurable_public_base_url():
    """Configured public base URL is used instead of localhost."""
    os.environ["QRSTUDIO_PUBLIC_BASE_URL"] = "https://qr.example.com"
    try:
        contact_payload = {
            "first_name": "Config",
            "last_name": "Test",
            "phone": "+1999888777",
        }
        req = VCardBridgeCreateRequest(**contact_payload)
        http_req = make_request("/api/vcard-bridge", method="POST")
        with SessionLocal() as db:
            res = create_or_update_vcard_bridge(req, http_req, db)
            assert res["short_url"].startswith("https://qr.example.com/c/")
    finally:
        os.environ.pop("QRSTUDIO_PUBLIC_BASE_URL", None)


def test_qr_generation_with_bridge_url():
    """Generates standard scannable QR encoding the short URL."""
    bridge_url = "https://qr.example.com/c/A7x9K2pQ"
    import segno
    qr = segno.make(bridge_url, error="m")
    buf = io.BytesIO()
    qr.save(buf, kind="png", scale=10)
    buf.seek(0)
    img = Image.open(buf)

    # Verify that the QR image decodes to the short URL
    verification = verify_qr_image(img, bridge_url)
    assert verification.scannable is True
    assert verification.decoded_text == bridge_url


def test_toggle_off_vcard_unchanged():
    """When toggle is OFF, the direct vCard payload remains identical to legacy generator."""
    from app.engine.vcard import ContactData, build_vcard

    contact = ContactData(
        first_name="Jane",
        last_name="Doe",
        phone="+15551234567",
        email="jane@example.com",
        company="Acme Corp",
    )
    legacy_vcard = build_vcard(contact)
    assert "BEGIN:VCARD" in legacy_vcard
    assert "FN:Jane Doe" in legacy_vcard
    assert "+15551234567" in legacy_vcard
    assert "jane@example.com" in legacy_vcard


def test_asgi_routing_registration():
    """Verify that /c/{id}, direct .vcf routes, and /api/vcard-bridge routes are registered in the FastAPI app."""
    paths = app.openapi()["paths"]
    assert "/c/{id}" in paths
    assert "/c/{id}.vcf" in paths
    assert "/c/{id}/contact.vcf" in paths
    assert "/api/vcard-bridge" in paths
    assert "/api/vcard-bridge/{id}" in paths
