"""Comprehensive test suite for Phase 2: Dynamic QR Codes, Tracking & Interstitial Ads."""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.db.database import init_db, SessionLocal
from app.db.models import DynamicQR, ScanEvent
from app.services.redirect_service import _SLUG_CACHE


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    init_db()
    db = SessionLocal()
    try:
        db.query(ScanEvent).delete()
        db.query(DynamicQR).delete()
        db.commit()
    finally:
        db.close()
    _SLUG_CACHE.clear()
    yield
    _SLUG_CACHE.clear()


client = TestClient(app)


def test_anonymous_management_requires_creation_key():
    response = client.post('/api/dynamic/create', json={'destination_url': 'https://example.com', 'slug': 'keyed-qr'})
    key = response.json()['management_key']
    headers = {'X-QR-Management-Key': key}
    assert client.get('/api/dynamic/keyed-qr').status_code == 403
    assert client.get('/api/dynamic/keyed-qr/analytics').status_code == 403
    assert client.put('/api/dynamic/keyed-qr', json={'title': 'stolen'}).status_code == 403
    assert client.delete('/api/dynamic/keyed-qr').status_code == 403
    assert client.get('/api/dynamic/keyed-qr', headers={'X-QR-Management-Key': 'incorrect'}).status_code == 403
    assert client.get('/api/dynamic/keyed-qr', headers=headers).status_code == 200
    assert client.put('/api/dynamic/keyed-qr', headers=headers, json={'title': 'owner'}).status_code == 200
    assert client.delete('/api/dynamic/keyed-qr', headers=headers).status_code == 200


def test_legacy_ownerless_qr_is_not_manageable():
    with SessionLocal() as db:
        db.add(DynamicQR(slug='legacy-ownerless', destination_url='https://example.com'))
        db.commit()
    assert client.get('/api/dynamic/legacy-ownerless').status_code == 403
    assert client.delete('/api/dynamic/legacy-ownerless', headers={'X-QR-Management-Key': 'anything'}).status_code == 403
    assert client.get('/q/legacy-ownerless').status_code == 200


def test_create_dynamic_qr_auto_slug():
    resp = client.post(
        "/api/dynamic/create",
        json={
            "destination_url": "https://example.com/promo-2026",
            "title": "Spring Promo Campaign",
            "tier": "free",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "slug" in data
    assert len(data["slug"]) >= 6
    assert data["destination_url"] == "https://example.com/promo-2026"
    assert data["title"] == "Spring Promo Campaign"
    assert data["tier"] == "free"
    assert data["total_scans"] == 0
    assert f"/q/{data['slug']}" in data["short_url"]


def test_create_dynamic_qr_custom_slug():
    resp = client.post(
        "/api/dynamic/create",
        json={
            "destination_url": "https://company.org/vip",
            "title": "VIP Gateway",
            "slug": "custom-vip-99",
            "tier": "pro",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["slug"] == "custom-vip-99"
    assert data["tier"] == "pro"

    # Duplicate slug test
    resp_dup = client.post(
        "/api/dynamic/create",
        json={
            "destination_url": "https://company.org/another",
            "slug": "custom-vip-99",
        },
    )
    assert resp_dup.status_code == 409
    assert "already taken" in resp_dup.json()["detail"]


def test_free_tier_interstitial_ad_flow():
    # 1. Create a free-tier dynamic QR
    create_resp = client.post(
        "/api/dynamic/create",
        json={
            "destination_url": "https://partner-deals.com/deal123",
            "title": "Partner Discount Deal",
            "slug": "ad-deal-test",
            "tier": "free",
        },
    )
    assert create_resp.status_code == 200
    management_headers = {"X-QR-Management-Key": create_resp.json()["management_key"]}

    # 2. Simulate scan on /q/ad-deal-test
    scan_resp = client.get(
        "/q/ad-deal-test",
        headers={
            "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
            "cf-connecting-ip": "203.0.113.195",
        },
    )
    assert scan_resp.status_code == 200
    content = scan_resp.text
    # Verify Interstitial Ad elements
    assert "Redirecting" in content
    assert "partner-deals.com/deal123" in content
    assert "countdown-num" in content or "timer" in content or "Redirecting in" in content
    assert "Skip" in content

    # 3. Check analytics updated in DB
    analytics_resp = client.get("/api/dynamic/ad-deal-test/analytics", headers=management_headers)
    assert analytics_resp.status_code == 200
    analytics = analytics_resp.json()
    assert analytics["total_scans"] >= 1
    assert analytics["unique_scans"] >= 1
    assert any(d["name"] == "mobile" for d in analytics["devices"])


def test_pro_tier_direct_redirect():
    # 1. Create a pro-tier dynamic QR
    create_resp = client.post(
        "/api/dynamic/create",
        json={
            "destination_url": "https://pro-service.com/dashboard",
            "title": "Pro Fast Lane",
            "slug": "pro-fast-lane",
            "tier": "pro",
        },
    )
    assert create_resp.status_code == 200

    # 2. Scan should return HTTP 302 without ad interstitial
    scan_resp = client.get("/q/pro-fast-lane", follow_redirects=False)
    assert scan_resp.status_code == 302
    assert scan_resp.headers["location"] == "https://pro-service.com/dashboard"


def test_dynamic_url_update_without_changing_qr():
    # 1. Create dynamic QR pointing to URL A
    created = client.post(
        "/api/dynamic/create",
        json={
            "destination_url": "https://initial-site.com/v1",
            "slug": "editable-target-qr",
            "tier": "pro",
        },
    )

    # Initial scan redirects to URL A
    r1 = client.get("/q/editable-target-qr", follow_redirects=False)
    assert r1.headers["location"] == "https://initial-site.com/v1"

    # 2. Update destination URL to URL B
    update_resp = client.put(
        "/api/dynamic/editable-target-qr",
        json={"destination_url": "https://new-updated-site.com/v2"},
        headers={"X-QR-Management-Key": created.json()["management_key"]},
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["destination_url"] == "https://new-updated-site.com/v2"

    # 3. Subsequent scan immediately reflects URL B
    r2 = client.get("/q/editable-target-qr", follow_redirects=False)
    assert r2.headers["location"] == "https://new-updated-site.com/v2"


def test_dynamic_qr_deactivation_and_deletion():
    # 1. Create and deactivate
    created = client.post(
        "/api/dynamic/create",
        json={
            "destination_url": "https://temporary.org",
            "slug": "deactivate-me",
            "tier": "pro",
        },
    )
    # Deactivate
    headers = {"X-QR-Management-Key": created.json()["management_key"]}
    client.put("/api/dynamic/deactivate-me", json={"is_active": False}, headers=headers)

    # Scan inactive QR -> 404
    r_inactive = client.get("/q/deactivate-me")
    assert r_inactive.status_code == 404

    # Delete QR
    del_resp = client.delete("/api/dynamic/deactivate-me", headers=headers)
    assert del_resp.status_code == 200
    assert del_resp.json()["status"] == "deleted"

    # Try to fetch deleted
    r_deleted = client.get("/api/dynamic/deactivate-me")
    assert r_deleted.status_code == 404


def test_dynamic_vcard_creation_and_vcf_download():
    # 1. Create dynamic vCard
    resp = client.post(
        "/api/dynamic/create",
        json={
            "content_type": "vcard",
            "content_data": {
                "first_name": "Sarah",
                "last_name": "Connor",
                "phone": "+1-555-888-9999",
                "email": "sarah@cyberdyne.org",
                "company": "Resistance Corp",
                "job_title": "Field Commander",
                "website": "https://resistance.org",
                "address": "Los Angeles, CA",
            },
            "title": "Sarah Connor Contact",
            "slug": "sarah-connor",
            "tier": "pro",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["slug"] == "sarah-connor"
    assert data["content_type"] == "vcard"

    # 2. View Digital Contact Card
    card_resp = client.get("/q/sarah-connor")
    assert card_resp.status_code == 200
    card_html = card_resp.text
    assert "Sarah Connor" in card_html
    assert "Resistance Corp" in card_html
    assert "Save Contact to Phone" in card_html
    assert "/q/sarah-connor/contact.vcf" in card_html

    # 3. Direct VCF download
    vcf_resp = client.get("/q/sarah-connor/contact.vcf")
    assert vcf_resp.status_code == 200
    assert "text/vcard" in vcf_resp.headers["content-type"]
    vcf_content = vcf_resp.text
    assert "BEGIN:VCARD" in vcf_content
    assert "FN:Sarah Connor" in vcf_content
    assert "END:VCARD" in vcf_content


def test_dynamic_wifi_and_copy_card():
    # 1. Create dynamic Wi-Fi credentials
    resp = client.post(
        "/api/dynamic/create",
        json={
            "content_type": "wifi",
            "content_data": {
                "ssid": "Hotel_Lobby_Guest",
                "encryption": "WPA",
                "password": "GuestKey9900",
            },
            "title": "Lobby Wi-Fi",
            "slug": "hotel-wifi",
            "tier": "pro",
        },
    )
    assert resp.status_code == 200

    # 2. Card view displays credentials
    card_resp = client.get("/q/hotel-wifi")
    assert card_resp.status_code == 200
    card_html = card_resp.text
    assert "Hotel_Lobby_Guest" in card_html
    assert "GuestKey9900" in card_html
    assert "Copy Password" in card_html


def test_dynamic_whatsapp_and_phone():
    # 1. Create dynamic WhatsApp link
    resp = client.post(
        "/api/dynamic/create",
        json={
            "content_type": "whatsapp",
            "content_data": {
                "phone": "+1 (555) 345-6789",
                "message": "Hello from QR!",
            },
            "slug": "wa-support",
            "tier": "pro",
        },
    )
    assert resp.status_code == 200

    # 2. Pro tier scan redirects to wa.me
    scan_resp = client.get("/q/wa-support", follow_redirects=False)
    assert scan_resp.status_code == 302
    assert "wa.me/15553456789" in scan_resp.headers["location"]


def test_dynamic_text_message():
    # 1. Create dynamic text message
    resp = client.post(
        "/api/dynamic/create",
        json={
            "content_type": "text",
            "destination_url": "Secret pass code is 4492. Show this to staff.",
            "slug": "secret-code",
            "tier": "pro",
        },
    )
    assert resp.status_code == 200

    # 2. View text card
    card_resp = client.get("/q/secret-code")
    assert card_resp.status_code == 200
    assert "Secret pass code is 4492" in card_resp.text
    assert "Copy Text" in card_resp.text


def test_list_dynamic_qrs_unauthenticated_returns_empty():
    # Calling /api/dynamic/list without login credentials should return []
    resp = client.get("/api/dynamic/list")
    assert resp.status_code == 200
    assert resp.json() == []


