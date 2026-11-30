"""SaaS User and Session models for multi-tenant authentication, quotas, and billing tiers."""

from __future__ import annotations

import datetime
import uuid
from typing import Optional, Dict, Any
from sqlalchemy import (
    Column,
    String,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
)
from sqlalchemy.orm import relationship

from app.db.database import Base


def generate_user_id() -> str:
    """Generate a clean user identifier with prefix."""
    return f"usr_{uuid.uuid4().hex[:16]}"


class User(Base):
    """User account model supporting multi-tenant ownership, API keys, and subscription tiers."""
    __tablename__ = "users"

    id = Column(String(32), primary_key=True, default=generate_user_id)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    salt = Column(String(64), nullable=False)
    full_name = Column(String(120), default="", nullable=False)
    plan_tier = Column(String(30), default="free", nullable=False)  # 'free', 'pro', 'enterprise'
    api_key = Column(String(64), unique=True, index=True, nullable=False)
    is_verified = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    # Relationships
    sessions = relationship("UserSession", back_populates="user", cascade="all, delete-orphan")

    def to_safe_dict(self) -> Dict[str, Any]:
        """Serialize user omitting sensitive credentials."""
        return {
            "id": self.id,
            "email": self.email,
            "full_name": self.full_name or self.email.split("@")[0].capitalize(),
            "plan_tier": self.plan_tier,
            "api_key": self.api_key,
            "is_verified": getattr(self, "is_verified", True),
            "created_at": self.created_at.isoformat() if self.created_at else "",
            "updated_at": self.updated_at.isoformat() if self.updated_at else "",
        }


class UserSession(Base):
    """Active user session for bearer token authentication."""
    __tablename__ = "user_sessions"

    token = Column(String(64), primary_key=True, index=True)
    user_id = Column(String(32), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="sessions")

    def is_valid(self) -> bool:
        """Check if the session token has not expired."""
        return datetime.datetime.utcnow() < self.expires_at


class PendingRegistration(Base):
    """Pending user registration awaiting email verification."""
    __tablename__ = "pending_registrations"

    token = Column(String(64), primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    salt = Column(String(64), nullable=False)
    full_name = Column(String(120), default="", nullable=False)
    plan_tier = Column(String(30), default="free", nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)
    expires_at = Column(DateTime, nullable=False)

    def is_valid(self) -> bool:
        """Check if verification token has not expired."""
        return datetime.datetime.utcnow() < self.expires_at

