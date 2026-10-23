"""Unit tests for vCard 3.0 generation and validation."""

import pytest
from app.engine.vcard import ContactData, build_vcard, escape_vcard_text


def test_escape_vcard_text():
    assert escape_vcard_text("Hello;World") == "Hello\\;World"
    assert escape_vcard_text("A,B,C") == "A\\,B\\,C"
    assert escape_vcard_text("Back\\slash") == "Back\\\\slash"
    assert escape_vcard_text("Line1\nLine2") == "Line1\\nLine2"
    assert escape_vcard_text("Line1\r\nLine2") == "Line1\\nLine2"
    assert escape_vcard_text("") == ""


def test_vcard_validation_missing_name():
    contact = ContactData(phone="+1234567890")
    with pytest.raises(ValueError, match="vCard requires a name"):
        build_vcard(contact)


def test_vcard_validation_missing_contact_method():
    contact = ContactData(first_name="Alice", last_name="Smith")
    with pytest.raises(ValueError, match="at least one contact method"):
        build_vcard(contact)


def test_vcard_minimal_phone():
    contact = ContactData(first_name="Bob", phone="123-456")
    vcard = build_vcard(contact)
    assert "BEGIN:VCARD\r\n" in vcard
    assert "VERSION:3.0\r\n" in vcard
    assert "N:;Bob;;;\r\n" in vcard
    assert "FN:Bob\r\n" in vcard
    assert "TEL;TYPE=CELL,VOICE:123-456\r\n" in vcard
    assert "END:VCARD\r\n" in vcard


def test_vcard_all_fields_escaped():
    contact = ContactData(
        first_name="Jane;Eyre",
        last_name="Doe,Jr.",
        phone="+1 555-0100",
        email="jane.doe@example.com",
        company="Acme, Inc.; Global",
        job_title="Lead Architect / Engineer",
        website="https://example.com/jane",
        address="123 Main St, Suite 4\nBoston, MA",
    )
    vcard = build_vcard(contact)

    assert "N:Doe\\,Jr.;Jane\\;Eyre;;;\r\n" in vcard
    assert "FN:Jane\\;Eyre Doe\\,Jr.\r\n" in vcard
    assert "ORG:Acme\\, Inc.\\; Global\r\n" in vcard
    assert "TEL;TYPE=CELL,VOICE:+1 555-0100\r\n" in vcard
    assert "EMAIL;TYPE=INTERNET:jane.doe@example.com\r\n" in vcard
    assert "URL:https://example.com/jane\r\n" in vcard
    assert "ADR;TYPE=WORK:;;123 Main St\\, Suite 4\\nBoston\\, MA;;;;\r\n" in vcard
