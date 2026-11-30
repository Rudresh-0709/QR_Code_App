"""SQLAlchemy data models for Dynamic QR tracking and scan events."""

from __future__ import annotations

import datetime
import json
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
)
from sqlalchemy.orm import relationship

from app.db.database import Base


class DynamicQR(Base):
    """Dynamic QR code model storing editable destination URLs and scan counters."""
    __tablename__ = "dynamic_qrs"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(String(32), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    organization_id = Column(String(32), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    management_key_hash = Column(String(64), nullable=True)
    slug = Column(String(20), unique=True, index=True, nullable=False)
    title = Column(String(120), default="Untitled QR", nullable=False)
    content_type = Column(String(30), default="url", nullable=False)  # 'url', 'vcard', 'wifi', 'whatsapp', 'email', 'phone', 'sms', 'text'
    destination_url = Column(Text, nullable=False)
    content_data = Column(Text, nullable=True)  # JSON-encoded raw structured payload
    tier = Column(String(20), default="free", nullable=False)  # 'free' (interstitial ads) or 'pro' (direct 302)
    is_active = Column(Boolean, default=True, nullable=False)
    total_scans = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    # Relationship to scan events
    scan_events = relationship("ScanEvent", back_populates="dynamic_qr", cascade="all, delete-orphan")

    def to_dict(self, base_url: str = "") -> dict:
        short_url = f"{base_url.rstrip('/')}/q/{self.slug}" if base_url else f"/q/{self.slug}"
        parsed_data = None
        if self.content_data:
            try:
                parsed_data = json.loads(self.content_data)
            except Exception:
                parsed_data = self.content_data
        return {
            "id": self.id,
            "user_id": self.user_id,
            "organization_id": getattr(self, "organization_id", None),
            "slug": self.slug,
            "title": self.title,
            "content_type": self.content_type or "url",
            "destination_url": self.destination_url,
            "content_data": parsed_data,
            "short_url": short_url,
            "tier": self.tier,
            "is_active": self.is_active,
            "total_scans": self.total_scans,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }


class ScanEvent(Base):
    """Scan event audit log for analytics."""
    __tablename__ = "scan_events"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    dynamic_qr_id = Column(Integer, ForeignKey("dynamic_qrs.id", ondelete="CASCADE"), nullable=False, index=True)
    scanned_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False, index=True)
    ip_hash = Column(String(64), nullable=True, index=True)  # Daily salted hash for privacy
    user_agent = Column(Text, nullable=True)
    device_type = Column(String(20), default="mobile", nullable=False)  # 'mobile', 'tablet', 'desktop', 'unknown'
    os = Column(String(30), default="Unknown", nullable=False)  # 'iOS', 'Android', 'Windows', 'macOS', 'Linux'
    browser = Column(String(30), default="Unknown", nullable=False)  # 'Safari', 'Chrome', 'Firefox', 'Camera App'
    country = Column(String(60), default="Unknown", nullable=False)
    city = Column(String(60), default="Unknown", nullable=False)
    referrer = Column(String(255), nullable=True)

    dynamic_qr = relationship("DynamicQR", back_populates="scan_events")


# Multi-column index for fast time-series queries
Index("idx_qr_scanned_at", ScanEvent.dynamic_qr_id, ScanEvent.scanned_at)
