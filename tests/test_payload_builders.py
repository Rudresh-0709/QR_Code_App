"""Tests for payload builders across all supported content types."""

import pytest
from app.engine.payload_builders import (
    build_url_payload,
    build_wifi_payload,
    build_whatsapp_payload,
    build_email_payload,
    build_phone_payload,
    build_sms_payload,
    build_vcard_payload,
    format_payload,
    ContactPayload,
)


def test_build_url_payload():
    assert build_url_payload("example.com") == "https://example.com"
    assert build_url_payload("http://example.com") == "http://example.com"
    url_utm = build_url_payload("example.com", utm_source="google", utm_medium="cpc")
    assert "https://example.com?utm_source=google&utm_medium=cpc" == url_utm


def test_build_wifi_payload():
    wifi = build_wifi_payload("CoffeeShop", "WPA", "secret123")
    assert wifi == "WIFI:T:WPA;S:CoffeeShop;P:secret123;H:false;;"

    wifi_hidden = build_wifi_payload("Office;Net", "WEP", "pass:123", hidden=True)
    assert wifi_hidden == "WIFI:T:WEP;S:Office\\;Net;P:pass\\:123;H:true;;"

    wifi_open = build_wifi_payload("Guest", "nopass", "")
    assert wifi_open == "WIFI:T:nopass;S:Guest;P:;H:false;;"


def test_build_whatsapp_payload():
    wa = build_whatsapp_payload("+1 (555) 019-2834", "Hello there!")
    assert wa == "https://wa.me/15550192834?text=Hello%20there%21"

    wa_no_msg = build_whatsapp_payload("919876543210")
    assert wa_no_msg == "https://wa.me/919876543210"


def test_build_email_payload():
    email = build_email_payload("support@domain.com", "Inquiry", "Hello team")
    assert email == "mailto:support@domain.com?subject=Inquiry&body=Hello+team"


def test_build_phone_and_sms_payload():
    assert build_phone_payload("+1-555-1234") == "tel:+1-555-1234"
    assert build_sms_payload("+1-555-1234", "I will be late") == "smsto:+15551234:I will be late"


def test_build_vcard_payload():
    contact = ContactPayload(
        first_name="Jane",
        last_name="Doe",
        phone="+15550199",
        email="jane@example.com",
        company="Acme Corp",
        job_title="VP Engineering",
        website="acme.com",
        address="123 Main St",
    )
    vcard = build_vcard_payload(contact)
    assert "BEGIN:VCARD" in vcard
    assert "FN:Jane Doe" in vcard
    assert "ORG:Acme Corp" in vcard
    assert "TEL;TYPE=CELL:+15550199" in vcard
    assert "URL:https://acme.com" in vcard
    assert "END:VCARD" in vcard


def test_format_payload_dispatcher():
    res = format_payload("wifi", {"ssid": "TestNet", "password": "pass"})
    assert res.startswith("WIFI:T:WPA;S:TestNet")

    res_url = format_payload("url", {"url": "brand.co"})
    assert res_url == "https://brand.co"
