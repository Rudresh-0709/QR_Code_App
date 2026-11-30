"""Analytics aggregation and time-series reporting service."""

from __future__ import annotations

import datetime
from typing import Dict, Any, List
from collections import Counter
from sqlalchemy import func, distinct
from sqlalchemy.orm import Session

from app.db.models import DynamicQR, ScanEvent


def get_qr_analytics(db: Session, qr: DynamicQR) -> Dict[str, Any]:
    """Calculate aggregated analytics metrics for a specific Dynamic QR code."""
    now = datetime.datetime.utcnow()

    # 1. Total and Unique Scans
    total_scans = qr.total_scans
    unique_scans = (
        db.query(func.count(distinct(ScanEvent.ip_hash)))
        .filter(ScanEvent.dynamic_qr_id == qr.id)
        .scalar()
        or 0
    )

    # 2. Fetch all scan events for aggregation
    events = (
        db.query(ScanEvent)
        .filter(ScanEvent.dynamic_qr_id == qr.id)
        .order_by(ScanEvent.scanned_at.desc())
        .limit(1000)
        .all()
    )

    # 3. Daily Timeline (Past 14 days)
    daily_counts: Dict[str, int] = {}
    for i in range(13, -1, -1):
        day_str = (now - datetime.timedelta(days=i)).strftime("%Y-%m-%d")
        daily_counts[day_str] = 0

    # 4. Device, OS, Browser, and Country tallies
    device_counter: Counter = Counter()
    os_counter: Counter = Counter()
    browser_counter: Counter = Counter()
    country_counter: Counter = Counter()

    for ev in events:
        d_key = ev.scanned_at.strftime("%Y-%m-%d")
        if d_key in daily_counts:
            daily_counts[d_key] += 1

        device_counter[ev.device_type] += 1
        os_counter[ev.os] += 1
        browser_counter[ev.browser] += 1
        country_counter[ev.country] += 1

    daily_timeline = [{"date": k, "scans": v} for k, v in daily_counts.items()]

    def to_breakdown(counter: Counter, limit: int = 5) -> List[Dict[str, Any]]:
        total = sum(counter.values()) or 1
        top = counter.most_common(limit)
        return [
            {
                "name": name,
                "count": count,
                "percentage": round((count / total) * 100, 1),
            }
            for name, count in top
        ]

    # 5. Recent Scan Stream (last 15 scans)
    recent_scans = [
        {
            "id": ev.id,
            "scanned_at": ev.scanned_at.isoformat(),
            "device_type": ev.device_type,
            "os": ev.os,
            "browser": ev.browser,
            "country": ev.country,
            "city": ev.city,
        }
        for ev in events[:15]
    ]

    return {
        "slug": qr.slug,
        "title": qr.title,
        "destination_url": qr.destination_url,
        "tier": qr.tier,
        "is_active": qr.is_active,
        "created_at": qr.created_at.isoformat(),
        "total_scans": total_scans,
        "unique_scans": unique_scans,
        "daily_timeline": daily_timeline,
        "devices": to_breakdown(device_counter),
        "operating_systems": to_breakdown(os_counter),
        "browsers": to_breakdown(browser_counter),
        "top_countries": to_breakdown(country_counter),
        "recent_scans": recent_scans,
    }
