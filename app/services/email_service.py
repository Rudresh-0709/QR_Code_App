"""Email dispatch and verification message service for QRStudio.

Supports SMTP transmission when configured, with local fallback logging
and simulated mailbox storage for development and testing.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
import smtplib
import httpx
from collections import deque
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional, Dict, Any, Deque

# Load .env file if present in project root
def _load_env_file():
    root_env = Path(__file__).resolve().parents[2] / ".env"
    if root_env.is_file():
        try:
            with open(root_env, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        k = k.strip()
                        v = v.strip().strip("'").strip('"')
                        if k not in os.environ:
                            os.environ[k] = v
        except Exception:
            pass

_load_env_file()

# In-memory store for development/testing inspections (keeps last 50 emails)
_DEV_MAILBOX: Deque[Dict[str, Any]] = deque(maxlen=50)


def is_test_environment() -> bool:
    """Automated tests deliberately use the in-memory mailbox instead of a relay."""
    return "pytest" in sys.modules or os.getenv("TESTING", "").strip().lower() in ("1", "true", "yes")


def email_delivery_available() -> bool:
    """True when a real provider is configured (or tests want simulation)."""
    if is_test_environment():
        return True
    return bool(
        os.getenv("RESEND_API_KEY", "").strip() or os.getenv("SMTP_HOST", "").strip()
    )


def get_latest_dev_email(email: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Retrieve the most recent sent email, optionally filtered by recipient."""
    if not _DEV_MAILBOX:
        return None
    if email:
        clean = email.strip().lower()
        for msg in reversed(_DEV_MAILBOX):
            if msg.get("to") == clean:
                return msg
        return None
    return _DEV_MAILBOX[-1]


def build_verification_email_html(full_name: str, verification_url: str) -> str:
    """Generate a responsive HTML email for account verification."""
    display_name = full_name.strip() if full_name else "Creator"
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify your QRStudio Account</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F5F4EF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #16211B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F5F4EF; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 560px; background-color: #ffffff; border: 1px solid #E4E2D9; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.04);">
          <!-- Header -->
          <tr>
            <td style="background-color: #1F4D3A; padding: 32px 36px; text-align: left;">
              <div style="display: inline-block; background-color: rgba(255,255,255,0.15); color: #A7F3D0; font-size: 11px; font-weight: 700; padding: 4px 12px; border-radius: 999px; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 12px;">
                QRStudio Cloud
              </div>
              <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: -0.3px;">
                Confirm Your Email Address
              </h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 36px 36px 28px 36px;">
              <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.5; color: #16211B;">
                Hello <strong>{display_name}</strong>,
              </p>
              <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #4B5563;">
                Thank you for creating an account with <strong>QRStudio</strong>. To finalize your registration and connect your account with our database, please verify your email address by clicking the button below:
              </p>

              <!-- CTA Button -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 28px 0;">
                <tr>
                  <td align="center" style="border-radius: 12px; background-color: #1F4D3A;">
                    <a href="{verification_url}" target="_blank" style="display: inline-block; padding: 14px 32px; font-size: 14px; font-weight: 700; color: #ffffff; text-decoration: none; border-radius: 12px; background-color: #1F4D3A;">
                      Verify Email &amp; Activate Account &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 24px 0 8px 0; font-size: 12px; line-height: 1.5; color: #6B7280;">
                If the button above does not work, copy and paste this verification URL into your browser:
              </p>
              <p style="margin: 0 0 24px 0; font-size: 12px; line-height: 1.4; word-break: break-all; color: #1F4D3A;">
                <a href="{verification_url}" style="color: #1F4D3A; text-decoration: underline;">{verification_url}</a>
              </p>

              <div style="border-top: 1px solid #E5E7EB; padding-top: 18px; margin-top: 24px;">
                <p style="margin: 0; font-size: 11px; line-height: 1.5; color: #9CA3AF;">
                  This link expires in <strong>24 hours</strong>. If you did not sign up for QRStudio, please disregard this email.
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #FAFAF8; padding: 18px 36px; border-top: 1px solid #E4E2D9; text-align: center;">
              <p style="margin: 0; font-size: 11px; color: #9CA3AF;">
                &copy; QRStudio &bull; Dynamic Branded QR Codes &bull; Safe Reed-Solomon Engine
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def build_verification_email_text(full_name: str, verification_url: str) -> str:
    """Generate plaintext fallback email for account verification."""
    display_name = full_name.strip() if full_name else "Creator"
    return f"""Hello {display_name},

Thank you for registering with QRStudio!

Please verify your email address to complete your registration and activate your account:
{verification_url}

This link is valid for 24 hours. If you did not create an account, you can safely ignore this email.

--
QRStudio Cloud Team
"""


def send_verification_email(
    email: str,
    full_name: str,
    verification_url: str,
) -> Dict[str, Any]:
    """Send an account verification email via Resend API, SMTP, or fallback dev logger."""
    clean_email = email.strip().lower()
    subject = "Verify your QRStudio Account"
    html_content = build_verification_email_html(full_name, verification_url)
    text_content = build_verification_email_text(full_name, verification_url)

    resend_api_key = os.getenv("RESEND_API_KEY", "").strip()
    smtp_host = os.getenv("SMTP_HOST", "").strip()
    sent_real = False
    delivery_provider = "simulation"
    error_message: Optional[str] = None

    # Never send real emails via network during automated tests
    is_testing = "pytest" in sys.modules or os.getenv("TESTING", "").lower() in ("true", "1")
    if is_testing:
        resend_api_key = ""
        smtp_host = ""

    # Method 1 (Recommended & Fastest): Resend REST API
    if resend_api_key:
        from_email = os.getenv("RESEND_FROM") or os.getenv("SMTP_FROM") or "QRStudio <onboarding@resend.dev>"
        try:
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {resend_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": from_email,
                    "to": [clean_email],
                    "subject": subject,
                    "html": html_content,
                    "text": text_content,
                },
                timeout=10.0,
            )
            if resp.status_code in (200, 201):
                sent_real = True
                delivery_provider = "resend_api"
                res_data = resp.json()
                print(f"[Email Dispatch Success] Real email sent to {clean_email} via Resend API (id: {res_data.get('id')})")
            else:
                error_message = f"Resend API error ({resp.status_code}): {resp.text}"
                print(f"[Email Dispatch Error] {error_message}")
        except Exception as exc:
            error_message = str(exc)
            print(f"[Email Dispatch Exception] Failed to send via Resend: {exc}")

    # Method 2: Standard SMTP Relay (e.g. Gmail, Brevo)
    elif smtp_host:
        smtp_port = int(os.getenv("SMTP_PORT", "587"))
        smtp_user = os.getenv("SMTP_USER", "").strip()
        smtp_password = os.getenv("SMTP_PASSWORD", "").strip().replace(" ", "")
        smtp_from = os.getenv("SMTP_FROM", f"QRStudio <{smtp_user}>" if smtp_user else "QRStudio <noreply@qrstudio.com>").strip()

        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = smtp_from
            msg["To"] = clean_email
            reply_to = os.getenv("SMTP_REPLY_TO", "noreply@qrstudio.com").strip()
            if reply_to:
                msg["Reply-To"] = reply_to

            msg.attach(MIMEText(text_content, "plain"))
            msg.attach(MIMEText(html_content, "html"))

            if smtp_port == 465:
                with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=12) as server:
                    if smtp_user and smtp_password:
                        server.login(smtp_user, smtp_password)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(smtp_host, smtp_port, timeout=12) as server:
                    if os.getenv("SMTP_USE_TLS", "true").lower() in ("true", "1", "yes"):
                        server.starttls()
                    if smtp_user and smtp_password:
                        server.login(smtp_user, smtp_password)
                    server.send_message(msg)
            sent_real = True
            delivery_provider = "smtp"
            print(f"[Email Dispatch Success] Real email sent to {clean_email} via SMTP ({smtp_host}:{smtp_port})")
        except Exception as exc:
            error_message = str(exc)
            print(f"[Email Dispatch Error] Failed to send via SMTP ({smtp_host}:{smtp_port}): {exc}")

    # Record in local development mailbox store
    record = {
        "to": clean_email,
        "full_name": full_name,
        "subject": subject,
        "verification_url": verification_url,
        "sent_real": sent_real,
        "delivery_provider": delivery_provider,
        "error": error_message,
        "html_preview": html_content,
    }
    _DEV_MAILBOX.append(record)

    # Print a visible log
    border = "=" * 70
    print(f"\n{border}")
    print(f" [QRStudio Email Dispatcher] Verification Email Processed")
    print(f" Recipient : {clean_email} ({full_name or 'New User'})")
    print(f" Mode      : {delivery_provider.upper()} ({'Real Email Delivered' if sent_real else 'Local Dev Simulation'})")
    if error_message:
        print(f" Notice    : {error_message}")
    print(f"{border}\n")

    return {
        "success": True,
        "sent_real": sent_real,
        "delivery_provider": delivery_provider,
        "recipient": clean_email,
        "verification_url": verification_url,
    }
