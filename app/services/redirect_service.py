"""Redirect service with in-memory caching, async scan logging, and Interstitial Ad page rendering."""

from __future__ import annotations

import html
import json
import time
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session

from app.db.database import SessionLocal
from app.db.models import DynamicQR, ScanEvent
from app.engine.payload_builders import build_vcard_payload, ContactPayload


# High-performance in-memory slug cache for <2ms redirect lookups
_SLUG_CACHE: Dict[str, Dict[str, Any]] = {}


def cache_slug(slug: str, data: Dict[str, Any]) -> None:
    _SLUG_CACHE[slug] = data


def invalidate_slug(slug: str) -> None:
    _SLUG_CACHE.pop(slug, None)


def get_cached_slug(slug: str) -> Optional[Dict[str, Any]]:
    return _SLUG_CACHE.get(slug)


def log_scan_event_async(qr_id: int, scan_meta: Dict[str, Any]) -> None:
    """Background worker task to record a scan event and increment total scans."""
    db: Session = SessionLocal()
    try:
        qr = db.query(DynamicQR).filter(DynamicQR.id == qr_id).first()
        if qr:
            qr.total_scans += 1
            event = ScanEvent(
                dynamic_qr_id=qr.id,
                ip_hash=scan_meta.get("ip_hash"),
                user_agent=scan_meta.get("user_agent"),
                device_type=scan_meta.get("device_type", "mobile"),
                os=scan_meta.get("os", "Unknown"),
                browser=scan_meta.get("browser", "Unknown"),
                country=scan_meta.get("country", "Unknown"),
                city=scan_meta.get("city", "Unknown"),
                referrer=scan_meta.get("referrer"),
            )
            db.add(event)
            db.commit()

            # Update cache counter
            cached = _SLUG_CACHE.get(qr.slug)
            if cached:
                cached["total_scans"] = qr.total_scans
    except Exception as e:
        db.rollback()
        print(f"[Error logging scan event]: {e}")
    finally:
        db.close()


def render_interstitial_ad_html(
    destination_url: str,
    title: str = "Redirecting...",
    ad_duration_sec: int = 5,
    skip_after_sec: int = 2,
) -> str:
    """Render a mobile-first, high-conversion Interstitial Ad splash page for Free Tier scans."""
    safe_dest = html.escape(destination_url)
    safe_title = html.escape(title)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Redirecting | QRStudio</title>
  <!-- Fallback meta refresh if JavaScript is disabled -->
  <noscript>
    <meta http-equiv="refresh" content="{ad_duration_sec};url={safe_dest}">
  </noscript>
  <style>
    * {{
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }}
    body {{
      background: radial-gradient(circle at top, #1e293b, #0f172a, #020617);
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 20px 16px;
    }}
    .container {{
      max-width: 440px;
      width: 100%;
      margin: auto;
      display: flex;
      flex-direction: column;
      align-items: center;
    }}
    /* Header card */
    .header-card {{
      text-align: center;
      margin-bottom: 20px;
      width: 100%;
    }}
    .badge {{
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.3);
      color: #34d399;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 4px 12px;
      border-radius: 9999px;
      margin-bottom: 12px;
    }}
    .badge .dot {{
      width: 6px;
      height: 6px;
      background: #34d399;
      border-radius: 50%;
      box-shadow: 0 0 8px #34d399;
    }}
    .title {{
      font-size: 20px;
      font-weight: 800;
      color: #ffffff;
      margin-bottom: 6px;
    }}
    .destination-preview {{
      font-size: 13px;
      color: #94a3b8;
      max-width: 320px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      margin: 0 auto;
    }}

    /* Countdown circular timer */
    .timer-container {{
      position: relative;
      width: 90px;
      height: 90px;
      margin: 16px auto;
      display: flex;
      align-items: center;
      justify-content: center;
    }}
    .timer-svg {{
      transform: rotate(-90deg);
      width: 90px;
      height: 90px;
    }}
    .timer-bg {{
      fill: none;
      stroke: rgba(255, 255, 255, 0.1);
      stroke-width: 6;
    }}
    .timer-bar {{
      fill: none;
      stroke: #10b981;
      stroke-width: 6;
      stroke-linecap: round;
      stroke-dasharray: 251.2;
      stroke-dashoffset: 0;
      transition: stroke-dashoffset 1s linear;
    }}
    .timer-number {{
      position: absolute;
      font-size: 28px;
      font-weight: 800;
      color: #ffffff;
    }}

    /* Sponsor Ad Banner Card */
    .ad-card {{
      background: rgba(30, 41, 59, 0.7);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 18px;
      padding: 20px;
      width: 100%;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
      margin-bottom: 20px;
    }}
    .ad-tag {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }}
    .ad-tag-label {{
      font-size: 10px;
      font-weight: 700;
      color: #64748b;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }}
    .ad-sponsor-pill {{
      font-size: 10px;
      background: rgba(99, 102, 241, 0.2);
      color: #818cf8;
      border: 1px solid rgba(99, 102, 241, 0.3);
      padding: 2px 8px;
      border-radius: 6px;
      font-weight: 600;
    }}
    .ad-headline {{
      font-size: 16px;
      font-weight: 700;
      color: #f1f5f9;
      margin-bottom: 8px;
      line-height: 1.35;
    }}
    .ad-desc {{
      font-size: 12px;
      color: #94a3b8;
      line-height: 1.5;
      margin-bottom: 16px;
    }}
    .ad-cta-btn {{
      display: inline-block;
      width: 100%;
      padding: 10px 14px;
      background: linear-gradient(135deg, #6366f1, #4f46e5);
      color: #ffffff;
      text-align: center;
      text-decoration: none;
      font-size: 13px;
      font-weight: 600;
      border-radius: 10px;
      transition: all 0.2s;
    }}
    .ad-cta-btn:hover {{
      opacity: 0.95;
      transform: translateY(-1px);
    }}

    /* Skip / Direct Action Button */
    .skip-btn {{
      width: 100%;
      padding: 14px 20px;
      background: #10b981;
      color: #022c22;
      border: none;
      border-radius: 12px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      text-decoration: none;
      transition: all 0.2s;
      box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
    }}
    .skip-btn.waiting {{
      background: #334155;
      color: #94a3b8;
      box-shadow: none;
      cursor: not-allowed;
    }}
    .skip-btn:not(.waiting):hover {{
      background: #059669;
      transform: translateY(-1px);
    }}

    /* Footer branding */
    .footer {{
      text-align: center;
      margin-top: 24px;
      font-size: 11px;
      color: #64748b;
    }}
    .footer a {{
      color: #94a3b8;
      text-decoration: none;
      font-weight: 600;
    }}
    .footer a:hover {{
      color: #34d399;
    }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header-card">
      <div class="badge">
        <span class="dot"></span>
        <span>Connecting You</span>
      </div>
      <h1 class="title">{safe_title}</h1>
      <p class="destination-preview">{safe_dest}</p>

      <!-- Animated Circular Timer -->
      <div class="timer-container">
        <svg class="timer-svg" viewBox="0 0 90 90">
          <circle class="timer-bg" cx="45" cy="45" r="40"></circle>
          <circle id="timer-bar" class="timer-bar" cx="45" cy="45" r="40"></circle>
        </svg>
        <span id="countdown" class="timer-number">{ad_duration_sec}</span>
      </div>
    </div>

    <!-- Sponsor Ad / Promotion Card -->
    <div class="ad-card">
      <div class="ad-tag">
        <span class="ad-tag-label">Sponsored Message</span>
        <span class="ad-sponsor-pill">Featured Partner</span>
      </div>
      <h2 class="ad-headline">Upgrade Your Brand with Dynamic QR Codes</h2>
      <p class="ad-desc">Track real-time scans, edit destination URLs anytime without reprinting, and unlock custom domain white-labeling.</p>
      <a href="/" target="_blank" class="ad-cta-btn">Learn More about QRStudio Pro &rarr;</a>
    </div>

    <!-- Primary Skip / Continue Button -->
    <a id="skip-action" href="{safe_dest}" class="skip-btn waiting">
      <span id="skip-text">Skip in {skip_after_sec}s</span>
      <span>&rarr;</span>
    </a>
  </div>

  <div class="footer">
    <p>Powered by <a href="/">QRStudio Platform</a> &bull; Free Dynamic QR Redirection</p>
  </div>

  <script>
    (function() {{
      var targetUrl = "{destination_url}";
      var totalSeconds = {ad_duration_sec};
      var skipThreshold = {skip_after_sec};
      var remaining = totalSeconds;
      var circumference = 251.2;

      var countdownEl = document.getElementById('countdown');
      var barEl = document.getElementById('timer-bar');
      var skipBtn = document.getElementById('skip-action');
      var skipText = document.getElementById('skip-text');

      var interval = setInterval(function() {{
        remaining--;
        if (countdownEl) countdownEl.innerText = remaining > 0 ? remaining : 0;

        if (barEl) {{
          var offset = circumference - (remaining / totalSeconds) * circumference;
          barEl.style.strokeDashoffset = offset;
        }}

        // Enable skip button after threshold
        var elapsed = totalSeconds - remaining;
        if (elapsed >= skipThreshold) {{
          skipBtn.classList.remove('waiting');
          skipText.innerText = "Continue to Destination";
        }} else {{
          skipText.innerText = "Skip in " + (skipThreshold - elapsed) + "s";
        }}

        if (remaining <= 0) {{
          clearInterval(interval);
          window.location.replace(targetUrl);
        }}
      }}, 1000);

      skipBtn.addEventListener('click', function(e) {{
        var elapsed = totalSeconds - remaining;
        if (elapsed < skipThreshold) {{
          e.preventDefault();
        }}
      }});
    }})();
  </script>
</body>
</html>
"""


def build_vcard_from_qr(data: Dict[str, Any]) -> str:
    """Format vCard 3.0 string from stored content data."""
    contact = ContactPayload(
        first_name=data.get("first_name", data.get("firstName", "")),
        last_name=data.get("last_name", data.get("lastName", "")),
        phone=data.get("phone", ""),
        email=data.get("email", ""),
        company=data.get("company", ""),
        job_title=data.get("job_title", data.get("jobTitle", "")),
        website=data.get("website", ""),
        address=data.get("address", ""),
    )
    return build_vcard_payload(contact)


def render_digital_contact_card_html(
    data: Dict[str, Any],
    slug: str,
    title: str = "Digital Contact Card",
    tier: str = "free",
    base_url: str = "",
) -> str:
    """Render a responsive mobile digital vCard microsite with one-tap contact save."""
    first = html.escape(data.get("first_name", data.get("firstName", "")))
    last = html.escape(data.get("last_name", data.get("lastName", "")))
    full_name = f"{first} {last}".strip() or "Contact"
    company = html.escape(data.get("company", ""))
    job_title = html.escape(data.get("job_title", data.get("jobTitle", "")))
    phone = html.escape(data.get("phone", ""))
    email = html.escape(data.get("email", ""))
    website = html.escape(data.get("website", ""))
    address = html.escape(data.get("address", ""))

    initials = (first[:1] + last[:1]).upper() or "QR"
    vcf_url = f"{base_url.rstrip('/')}/q/{slug}/contact.vcf" if base_url else f"/q/{slug}/contact.vcf"

    sponsor_banner = ""
    if tier == "free":
        sponsor_banner = """
        <div style="margin-top: 24px; padding: 12px; background: rgba(30, 41, 59, 0.7); border: 1px solid rgba(51, 65, 85, 0.8); border-radius: 12px; text-align: center;">
          <div style="font-size: 10px; font-weight: 700; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Sponsored by QRStudio</div>
          <div style="font-size: 12px; color: #cbd5e1; margin-bottom: 8px;">Create your own scannable Digital Contact Card in seconds.</div>
          <a href="/" target="_blank" style="display: inline-block; font-size: 11px; font-weight: 600; color: #10b981; text-decoration: none;">Get Started Free &rarr;</a>
        </div>
        """

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>{full_name} | Digital Contact Card</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }}
    body {{
      background: radial-gradient(circle at top, #1e293b, #0f172a, #020617);
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 24px 16px;
    }}
    .card {{
      max-width: 420px;
      width: 100%;
      background: rgba(15, 23, 42, 0.75);
      border: 1px solid rgba(51, 65, 85, 0.8);
      border-radius: 24px;
      padding: 28px 20px;
      backdrop-filter: blur(16px);
      box-shadow: 0 20px 40px rgba(0,0,0,0.4);
      text-align: center;
    }}
    .avatar {{
      width: 84px;
      height: 84px;
      border-radius: 50%;
      background: linear-gradient(135deg, #10b981, #06b6d4, #6366f1);
      color: #ffffff;
      font-size: 30px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 16px;
      box-shadow: 0 0 24px rgba(16, 185, 129, 0.35);
    }}
    .name {{ font-size: 22px; font-weight: 800; color: #ffffff; margin-bottom: 4px; }}
    .title {{ font-size: 13px; font-weight: 600; color: #38bdf8; margin-bottom: 2px; }}
    .company {{ font-size: 13px; color: #94a3b8; margin-bottom: 20px; }}
    
    .save-btn {{
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      padding: 14px;
      background: linear-gradient(135deg, #10b981, #059669);
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      border-radius: 14px;
      text-decoration: none;
      box-shadow: 0 8px 20px rgba(16, 185, 129, 0.3);
      transition: transform 0.15s ease;
      margin-bottom: 20px;
    }}
    .save-btn:active {{ transform: scale(0.98); }}

    .quick-actions {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(70px, 1fr));
      gap: 10px;
      margin-bottom: 20px;
    }}
    .action-pill {{
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      background: rgba(30, 41, 59, 0.6);
      border: 1px solid rgba(51, 65, 85, 0.7);
      padding: 12px 6px;
      border-radius: 14px;
      color: #f1f5f9;
      text-decoration: none;
      font-size: 11px;
      font-weight: 600;
      transition: background 0.15s;
    }}
    .action-pill:hover {{ background: rgba(51, 65, 85, 0.8); }}

    .details-list {{
      text-align: left;
      background: rgba(15, 23, 42, 0.5);
      border-radius: 14px;
      padding: 14px;
      font-size: 13px;
      margin-bottom: 12px;
    }}
    .detail-item {{
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 8px 0;
      border-bottom: 1px solid rgba(51, 65, 85, 0.4);
    }}
    .detail-item:last-child {{ border-bottom: none; }}
    .detail-label {{ font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 600; }}
    .detail-val {{ color: #e2e8f0; font-weight: 500; word-break: break-all; }}
    .footer {{ margin-top: 24px; font-size: 11px; color: #64748b; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="avatar">{initials}</div>
    <h1 class="name">{full_name}</h1>
    {f'<div class="title">{job_title}</div>' if job_title else ''}
    {f'<div class="company">{company}</div>' if company else ''}

    <a href="{vcf_url}" class="save-btn" download="{slug}_contact.vcf">
      <span>💾</span>
      <span>Save Contact to Phone</span>
    </a>

    <div class="quick-actions">
      {f'<a href="tel:{phone}" class="action-pill"><span>📞</span><span>Call</span></a>' if phone else ''}
      {f'<a href="mailto:{email}" class="action-pill"><span>✉️</span><span>Email</span></a>' if email else ''}
      {f'<a href="{website}" target="_blank" class="action-pill"><span>🌐</span><span>Website</span></a>' if website else ''}
      {f'<a href="https://maps.google.com/?q={address}" target="_blank" class="action-pill"><span>📍</span><span>Map</span></a>' if address else ''}
    </div>

    <div class="details-list">
      {f'<div class="detail-item"><div><div class="detail-label">Phone</div><div class="detail-val">{phone}</div></div></div>' if phone else ''}
      {f'<div class="detail-item"><div><div class="detail-label">Email</div><div class="detail-val">{email}</div></div></div>' if email else ''}
      {f'<div class="detail-item"><div><div class="detail-label">Website</div><div class="detail-val">{website}</div></div></div>' if website else ''}
      {f'<div class="detail-item"><div><div class="detail-label">Address</div><div class="detail-val">{address}</div></div></div>' if address else ''}
    </div>

    {sponsor_banner}
  </div>

  <div class="footer">
    Powered by <a href="/" style="color: #38bdf8; text-decoration: none;">QRStudio</a>
  </div>
</body>
</html>
"""


def render_wifi_card_html(
    data: Dict[str, Any],
    slug: str,
    title: str = "Wi-Fi Access",
    tier: str = "free",
) -> str:
    """Render a mobile card displaying Wi-Fi network credentials with a one-tap copy button."""
    ssid = html.escape(data.get("ssid", "Wi-Fi Network"))
    password = html.escape(data.get("password", ""))
    encryption = html.escape(data.get("encryption", "WPA"))

    sponsor_banner = ""
    if tier == "free":
        sponsor_banner = """
        <div style="margin-top: 20px; padding: 12px; background: rgba(30, 41, 59, 0.7); border: 1px solid rgba(51, 65, 85, 0.8); border-radius: 12px; text-align: center;">
          <div style="font-size: 10px; font-weight: 700; color: #38bdf8; text-transform: uppercase; margin-bottom: 4px;">Sponsored by QRStudio</div>
          <div style="font-size: 12px; color: #cbd5e1; margin-bottom: 6px;">Create instant Wi-Fi and Marketing QRs for your store.</div>
          <a href="/" target="_blank" style="font-size: 11px; font-weight: 600; color: #10b981; text-decoration: none;">Learn More &rarr;</a>
        </div>
        """

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>{ssid} | Wi-Fi Credentials</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }}
    body {{
      background: radial-gradient(circle at top, #1e293b, #0f172a, #020617);
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 24px 16px;
    }}
    .card {{
      max-width: 400px;
      width: 100%;
      background: rgba(15, 23, 42, 0.8);
      border: 1px solid rgba(51, 65, 85, 0.8);
      border-radius: 24px;
      padding: 28px 20px;
      text-align: center;
      box-shadow: 0 20px 40px rgba(0,0,0,0.4);
    }}
    .icon-box {{
      width: 72px;
      height: 72px;
      border-radius: 20px;
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.3);
      color: #34d399;
      font-size: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 16px;
    }}
    .title {{ font-size: 20px; font-weight: 800; color: #ffffff; margin-bottom: 4px; }}
    .enc-badge {{
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.15);
      padding: 3px 10px;
      border-radius: 9999px;
      margin-bottom: 20px;
    }}
    .field-box {{
      background: rgba(30, 41, 59, 0.6);
      border: 1px solid rgba(51, 65, 85, 0.7);
      border-radius: 14px;
      padding: 14px;
      text-align: left;
      margin-bottom: 12px;
    }}
    .field-label {{ font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 600; margin-bottom: 4px; }}
    .field-val {{ font-size: 15px; font-weight: 700; color: #f8fafc; font-family: monospace; word-break: break-all; }}
    .copy-btn {{
      width: 100%;
      padding: 13px;
      background: linear-gradient(135deg, #10b981, #059669);
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      border: none;
      border-radius: 14px;
      cursor: pointer;
      margin-top: 8px;
      box-shadow: 0 8px 20px rgba(16, 185, 129, 0.3);
      transition: transform 0.1s;
    }}
    .copy-btn:active {{ transform: scale(0.98); }}
    .instructions {{ font-size: 12px; color: #94a3b8; margin-top: 14px; line-height: 1.5; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-box">📶</div>
    <h1 class="title">{ssid}</h1>
    <span class="enc-badge">Security: {encryption}</span>

    <div class="field-box">
      <div class="field-label">Network Name (SSID)</div>
      <div class="field-val">{ssid}</div>
    </div>

    {f'''<div class="field-box">
      <div class="field-label">Password</div>
      <div class="field-val" id="pwd-val">{password}</div>
    </div>
    <button class="copy-btn" id="copy-btn" onclick="copyPassword()">📋 Copy Password</button>''' if password else '<div class="field-val" style="color: #34d399; margin: 10px 0;">Open Network (No Password Required)</div>'}

    <p class="instructions">Open your device's <b>Settings &rarr; Wi-Fi</b>, select <b>{ssid}</b>, and paste the password.</p>
    {sponsor_banner}
  </div>

  <script>
    function copyPassword() {{
      var pwd = document.getElementById('pwd-val').innerText;
      navigator.clipboard.writeText(pwd).then(function() {{
        var btn = document.getElementById('copy-btn');
        btn.innerText = "✓ Copied to Clipboard!";
        btn.style.background = "#059669";
        setTimeout(function() {{
          btn.innerText = "📋 Copy Password";
          btn.style.background = "";
        }}, 2500);
      }});
    }}
  </script>
</body>
</html>
"""


def render_text_card_html(
    text_content: str,
    slug: str,
    title: str = "Message",
    tier: str = "free",
) -> str:
    """Render a mobile card displaying a plain text message with copy option."""
    safe_text = html.escape(text_content)
    safe_title = html.escape(title)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>{safe_title} | QRStudio</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }}
    body {{
      background: radial-gradient(circle at top, #1e293b, #0f172a, #020617);
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 24px 16px;
    }}
    .card {{
      max-width: 420px;
      width: 100%;
      background: rgba(15, 23, 42, 0.8);
      border: 1px solid rgba(51, 65, 85, 0.8);
      border-radius: 24px;
      padding: 28px 20px;
      text-align: center;
      box-shadow: 0 20px 40px rgba(0,0,0,0.4);
    }}
    .msg-box {{
      background: rgba(30, 41, 59, 0.6);
      border: 1px solid rgba(51, 65, 85, 0.7);
      border-radius: 14px;
      padding: 16px;
      text-align: left;
      font-size: 14px;
      line-height: 1.6;
      white-space: pre-wrap;
      word-break: break-word;
      color: #f1f5f9;
      margin: 16px 0;
      max-height: 280px;
      overflow-y: auto;
    }}
    .copy-btn {{
      width: 100%;
      padding: 12px;
      background: linear-gradient(135deg, #10b981, #059669);
      color: #ffffff;
      font-size: 13px;
      font-weight: 700;
      border: none;
      border-radius: 12px;
      cursor: pointer;
    }}
  </style>
</head>
<body>
  <div class="card">
    <div style="font-size: 32px; margin-bottom: 8px;">📝</div>
    <h1 style="font-size: 18px; font-weight: 800; color: #fff;">{safe_title}</h1>
    <div class="msg-box" id="msg-text">{safe_text}</div>
    <button class="copy-btn" id="copy-btn" onclick="copyText()">📋 Copy Text</button>
  </div>
  <script>
    function copyText() {{
      var t = document.getElementById('msg-text').innerText;
      navigator.clipboard.writeText(t).then(function() {{
        var btn = document.getElementById('copy-btn');
        btn.innerText = "✓ Copied!";
        setTimeout(function() {{ btn.innerText = "📋 Copy Text"; }}, 2000);
      }});
    }}
  </script>
</body>
</html>
"""
