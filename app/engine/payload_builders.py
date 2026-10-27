"""Standard payload formatters for multiple QR content types.

Supports RFC-compliant formatting for:
- Website / URL
- vCard 3.0 / Contact
- Wi-Fi Network credentials
- WhatsApp direct chat link
- Email (mailto:)
- Phone call (tel:)
- SMS message (smsto:)
- Plain text
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional
from urllib.parse import quote, urlencode
from app.engine.vcard import escape_vcard_text


@dataclass
class ContactPayload:
    first_name: str = ""
    last_name: str = ""
    phone: str = ""
    email: str = ""
    company: str = ""
    job_title: str = ""
    website: str = ""
    address: str = ""


def build_url_payload(url: str, utm_source: Optional[str] = None, utm_medium: Optional[str] = None, utm_campaign: Optional[str] = None) -> str:
    """Format and normalize a destination URL with optional UTM parameters."""
    from app.engine.content_registry import url_payload
    return url_payload(url, {"utm_source": utm_source, "utm_medium": utm_medium, "utm_campaign": utm_campaign})


def build_wifi_payload(ssid: str, encryption: str = "WPA", password: str = "", hidden: bool = False) -> str:
    """Format Wi-Fi configuration string in standard QR WIFI format.
    
    Format: WIFI:T:<WPA|WEP|nopass>;S:<SSID>;P:<password>;H:<true|false>;;
    """
    clean_ssid = ssid
    enc = encryption.upper().strip()
    if enc not in ("WPA", "WPA2", "WEP", "NOPASS"):
        enc = "WPA" if password else "nopass"
    if enc in ("WPA2", "WPA"):
        enc_tag = "WPA"
    elif enc == "WEP":
        enc_tag = "WEP"
    else:
        enc_tag = "nopass"

    # Escape special characters in SSID and Password (; , : " \ )
    def escape_wifi(val: str) -> str:
        out = []
        for ch in val:
            if ch in (";", ",", ":", '"', "\\"):
                out.append(f"\\{ch}")
            else:
                out.append(ch)
        return "".join(out)

    s_escaped = escape_wifi(clean_ssid)
    p_escaped = escape_wifi(password) if enc_tag != "nopass" else ""
    h_str = "true" if hidden else "false"

    return f"WIFI:T:{enc_tag};S:{s_escaped};P:{p_escaped};H:{h_str};;"


def build_whatsapp_payload(phone: str, message: str = "") -> str:
    """Format WhatsApp direct chat link.
    
    Format: https://wa.me/<digits>?text=<urlencoded_message>
    """
    # Keep only digits and plus sign
    clean_digits = "".join(ch for ch in phone if ch.isdigit())
    if not clean_digits:
        return ""
    base = f"https://wa.me/{clean_digits}"
    if message.strip():
        encoded_msg = quote(message, safe="")
        return f"{base}?text={encoded_msg}"
    return base


def build_email_payload(email: str, subject: str = "", body: str = "") -> str:
    """Format mailto: string with optional subject and body."""
    clean_email = email.strip()
    if not clean_email:
        return ""
    params = {}
    if subject.strip():
        params["subject"] = subject
    if body.strip():
        params["body"] = body

    if params:
        return f"mailto:{clean_email}?{urlencode(params)}"
    return f"mailto:{clean_email}"


def build_phone_payload(phone: str) -> str:
    """Format tel: phone call string."""
    clean_phone = phone.strip()
    return f"tel:{clean_phone}" if clean_phone else ""


def build_sms_payload(phone: str, message: str = "") -> str:
    """Format smsto: SMS string."""
    clean_phone = "".join(ch for ch in phone.strip() if ch.isdigit() or ch == "+")
    if not clean_phone:
        return ""
    if message.strip():
        return f"smsto:{clean_phone}:{message}"
    return f"smsto:{clean_phone}"


def build_vcard_payload(contact: ContactPayload) -> str:
    """Format standard vCard 3.0 string."""
    contact = ContactPayload(**{k: (v if k == "website" else escape_vcard_text(v)) for k, v in vars(contact).items()})
    lines = ["BEGIN:VCARD", "VERSION:3.0"]
    fn = f"{contact.first_name.strip()} {contact.last_name.strip()}".strip()
    if fn:
        lines.append(f"FN:{fn}")
        lines.append(f"N:{contact.last_name.strip()};{contact.first_name.strip()};;;")
    if contact.company.strip():
        lines.append(f"ORG:{contact.company.strip()}")
    if contact.job_title.strip():
        lines.append(f"TITLE:{contact.job_title.strip()}")
    if contact.phone.strip():
        lines.append(f"TEL;TYPE=CELL:{contact.phone.strip()}")
    if contact.email.strip():
        lines.append(f"EMAIL;TYPE=INTERNET:{contact.email.strip()}")
    if contact.website.strip():
        w = contact.website.strip()
        if not (w.startswith("http://") or w.startswith("https://")):
            w = f"https://{w}"
        lines.append(f"URL:{w}")
    if contact.address.strip():
        lines.append(f"ADR;TYPE=WORK:;;{contact.address.strip()};;;;")
    lines.append("END:VCARD")
    from app.engine.content_registry import fold_lines
    return fold_lines(lines)


def format_payload(content_type: str, data: dict) -> str:
    """Authoritative registry dispatch shared by all structured generation routes."""
    from app.engine.content_registry import build_content_payload
    return build_content_payload(content_type, data)
