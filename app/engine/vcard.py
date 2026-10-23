"""Module for building and validating vCard 3.0 strings.

Follows RFC 2426 specification with proper field escaping and validation.
"""

from dataclasses import dataclass
from typing import Optional
import re


def escape_vcard_text(text: str) -> str:
    """Escape special characters for vCard 3.0 text fields.

    In vCard 3.0, backslashes, semicolons, commas, and newlines must be escaped.
    """
    if not text:
        return ""
    # Replace backslash first to prevent double escaping
    escaped = text.replace("\\", "\\\\")
    escaped = escaped.replace(";", "\\;")
    escaped = escaped.replace(",", "\\,")
    escaped = escaped.replace("\r\n", "\\n").replace("\n", "\\n").replace("\r", "\\n")
    return escaped


@dataclass
class ContactData:
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    company: Optional[str] = None
    job_title: Optional[str] = None
    website: Optional[str] = None
    address: Optional[str] = None

    def validate(self) -> None:
        """Validate required fields.

        Rule: All fields are optional except name (first or last) + at least one of phone/email.
        """
        has_name = bool((self.first_name and self.first_name.strip()) or (self.last_name and self.last_name.strip()))
        if not has_name:
            raise ValueError("vCard requires a name (first_name or last_name must be non-empty).")

        has_phone = bool(self.phone and self.phone.strip())
        has_email = bool(self.email and self.email.strip())
        if not (has_phone or has_email):
            raise ValueError("vCard requires at least one contact method: phone or email.")


def build_vcard(contact: ContactData) -> str:
    """Build a valid vCard 3.0 formatted string from ContactData."""
    contact.validate()

    lines = ["BEGIN:VCARD", "VERSION:3.0"]

    first = (contact.first_name or "").strip()
    last = (contact.last_name or "").strip()

    # N: Family Name; Given Name; Additional Names; Honorific Prefixes; Honorific Suffixes
    escaped_last = escape_vcard_text(last)
    escaped_first = escape_vcard_text(first)
    lines.append(f"N:{escaped_last};{escaped_first};;;")

    # FN: Formatted Name
    full_name = f"{first} {last}".strip()
    lines.append(f"FN:{escape_vcard_text(full_name)}")

    if contact.company and contact.company.strip():
        lines.append(f"ORG:{escape_vcard_text(contact.company.strip())}")

    if contact.job_title and contact.job_title.strip():
        lines.append(f"TITLE:{escape_vcard_text(contact.job_title.strip())}")

    if contact.phone and contact.phone.strip():
        lines.append(f"TEL;TYPE=CELL,VOICE:{escape_vcard_text(contact.phone.strip())}")

    if contact.email and contact.email.strip():
        lines.append(f"EMAIL;TYPE=INTERNET:{escape_vcard_text(contact.email.strip())}")

    if contact.website and contact.website.strip():
        url = contact.website.strip()
        lines.append(f"URL:{url}")

    if contact.address and contact.address.strip():
        # ADR: Post Office Address; Extended Address; Street; Locality; Region; Postal Code; Country
        escaped_addr = escape_vcard_text(contact.address.strip())
        lines.append(f"ADR;TYPE=WORK:;;{escaped_addr};;;;")

    lines.append("END:VCARD")
    # vCard 3.0 specification uses CRLF as line endings
    return "\r\n".join(lines) + "\r\n"
