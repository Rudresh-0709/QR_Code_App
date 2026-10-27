"""Parser and collector for scan events, device classification, and privacy-preserving hashing."""

from __future__ import annotations

import datetime
import hashlib
import ipaddress
import os
import re
from typing import Dict, Any
from fastapi import Request


def get_client_ip(request: Request) -> str:
    """Extract real client IP from Cloudflare, reverse proxy, or direct connection."""
    cf_ip = request.headers.get("cf-connecting-ip")
    if cf_ip:
        return cf_ip.strip()
    x_forwarded = request.headers.get("x-forwarded-for")
    if x_forwarded:
        return x_forwarded.split(",")[0].strip()
    x_real = request.headers.get("x-real-ip")
    if x_real:
        return x_real.strip()
    return request.client.host if request.client else "127.0.0.1"


def hash_ip(ip: str) -> str:
    """Generate a daily salted hash of the IP address for privacy-compliant unique visitor counts."""
    today = datetime.datetime.utcnow().strftime("%Y-%m-%d")
    salt = f"qrstudio-salt-{today}"
    return hashlib.sha256(f"{salt}-{ip}".encode("utf-8")).hexdigest()[:32]


def parse_user_agent(ua_string: str) -> Dict[str, str]:
    """Classify device, OS, and browser from a User-Agent string."""
    if not ua_string:
        return {
            "device_type": "mobile",
            "os": "Unknown",
            "browser": "Unknown",
        }

    ua = ua_string.lower()

    # 1. Device classification
    if "ipad" in ua or "tablet" in ua or "playbook" in ua:
        device_type = "tablet"
    elif "mobi" in ua or "iphone" in ua or "android" in ua or "phone" in ua:
        device_type = "mobile"
    else:
        device_type = "desktop"

    # 2. Operating System
    if "iphone" in ua or "ipad" in ua or "ipod" in ua:
        os_name = "iOS"
    elif "android" in ua:
        os_name = "Android"
    elif "mac os" in ua or "macintosh" in ua:
        os_name = "macOS"
    elif "windows" in ua:
        os_name = "Windows"
    elif "linux" in ua:
        os_name = "Linux"
    elif "cros" in ua:
        os_name = "Chrome OS"
    else:
        os_name = "Other"

    # 3. Browser detection
    if "micromessenger" in ua or "wechat" in ua:
        browser_name = "WeChat / Camera"
    elif "instagram" in ua or "fbav" in ua or "fban" in ua:
        browser_name = "In-App Social"
    elif "qr" in ua or "scanner" in ua or "camera" in ua:
        browser_name = "Camera Scanner"
    elif "edg" in ua:
        browser_name = "Microsoft Edge"
    elif "chrome" in ua and "safari" in ua and "crios" not in ua:
        browser_name = "Chrome"
    elif "crios" in ua:
        browser_name = "Chrome (iOS)"
    elif "safari" in ua and "chrome" not in ua:
        browser_name = "Safari"
    elif "firefox" in ua or "fxios" in ua:
        browser_name = "Firefox"
    elif "samsungbrowser" in ua:
        browser_name = "Samsung Browser"
    else:
        browser_name = "Mobile Browser"

    return {
        "device_type": device_type,
        "os": os_name,
        "browser": browser_name,
    }


def parse_geolocation(request: Request) -> Dict[str, str]:
    """Use geolocation headers only from an explicitly trusted proxy peer.

    No IP-to-location lookup is performed and no location is invented for local scans.
    Existing stored scan history is left unchanged.
    """
    unknown = {"country": "Unknown", "city": "Unknown"}
    try:
        peer = ipaddress.ip_address(request.client.host) if request.client else None
    except ValueError:
        return unknown
    trusted = False
    for raw in os.getenv("QRSTUDIO_TRUSTED_PROXY_IPS", "").split(","):
        try:
            if peer is not None and peer in ipaddress.ip_network(raw.strip(), strict=False):
                trusted = True
        except ValueError:
            continue
    if not trusted:
        return unknown
    country = (request.headers.get("cf-ipcountry") or request.headers.get("x-country-code") or "").strip().upper()
    if not re.fullmatch(r"[A-Z]{2}", country) or country in {"XX", "T1"}:
        return unknown
    city = (request.headers.get("cf-ipcity") or request.headers.get("x-city-name") or "").strip()
    if not city or len(city) > 60 or any(ord(char) < 32 for char in city):
        city = "Unknown"
    return {"country": country, "city": city}


def extract_scan_metadata(request: Request) -> Dict[str, Any]:
    """Extract full normalized metadata for a scan event."""
    ip = get_client_ip(request)
    ip_h = hash_ip(ip)
    ua_raw = request.headers.get("user-agent", "")
    ua_data = parse_user_agent(ua_raw)
    geo_data = parse_geolocation(request)
    referrer = request.headers.get("referer", "")[:255]

    return {
        "ip_hash": ip_h,
        "user_agent": ua_raw[:500],
        "device_type": ua_data["device_type"],
        "os": ua_data["os"],
        "browser": ua_data["browser"],
        "country": geo_data["country"],
        "city": geo_data["city"],
        "referrer": referrer,
    }
