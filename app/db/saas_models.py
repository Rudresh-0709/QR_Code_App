"""SaaS User and Session models for multi-tenant authentication, quotas, and billing tiers."""

from __future__ import annotations

import datetime
import uuid
from typing import Optional, Dict, Any
from sqlalchemy import (
    Column,
    String,
    Integer,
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


def generate_org_id() -> str:
    """Generate a clean organization identifier with prefix."""
    return f"org_{uuid.uuid4().hex[:16]}"


def generate_member_id() -> str:
    """Generate an organization membership identifier."""
    return f"mem_{uuid.uuid4().hex[:16]}"


def generate_invite_id() -> str:
    """Generate an organization invite identifier."""
    return f"inv_{uuid.uuid4().hex[:16]}"


class Organization(Base):
    """Enterprise organization model managing shared quotas, members, and company branding."""
    __tablename__ = "organizations"

    id = Column(String(32), primary_key=True, default=generate_org_id)
    name = Column(String(150), nullable=False)
    slug = Column(String(80), unique=True, index=True, nullable=False)
    owner_id = Column(String(32), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    total_qr_quota = Column(Integer, default=500, nullable=False)  # -1 denotes unlimited
    default_member_qr_limit = Column(Integer, default=10, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    # Relationships
    members = relationship("OrganizationMember", back_populates="organization", cascade="all, delete-orphan")

    def to_dict(self) -> Dict[str, Any]:
        """Serialize organization metadata."""
        return {
            "id": self.id,
            "name": self.name,
            "slug": self.slug,
            "owner_id": self.owner_id,
            "total_qr_quota": self.total_qr_quota,
            "default_member_qr_limit": self.default_member_qr_limit,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else "",
            "updated_at": self.updated_at.isoformat() if self.updated_at else "",
        }


class OrganizationMember(Base):
    """Membership mapping connecting Users to Organizations with role and per-user limits."""
    __tablename__ = "organization_members"

    id = Column(String(32), primary_key=True, default=generate_member_id)
    organization_id = Column(String(32), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(32), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(30), default="member", nullable=False)  # 'owner', 'admin', 'member'
    custom_qr_limit = Column(Integer, nullable=True)  # None = use org default, -1 = unlimited, >0 = limit
    status = Column(String(20), default="active", nullable=False)  # 'active', 'suspended'
    joined_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    __table_args__ = (
        Index("uq_org_member", "organization_id", "user_id", unique=True),
    )

    organization = relationship("Organization", back_populates="members")
    user = relationship("User")

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "organization_id": self.organization_id,
            "user_id": self.user_id,
            "role": self.role,
            "custom_qr_limit": self.custom_qr_limit,
            "status": self.status,
            "joined_at": self.joined_at.isoformat() if self.joined_at else "",
            "updated_at": self.updated_at.isoformat() if self.updated_at else "",
        }


class OrganizationInvite(Base):
    """Pending invitations for enterprise organization onboarding."""
    __tablename__ = "organization_invites"

    id = Column(String(32), primary_key=True, default=generate_invite_id)
    organization_id = Column(String(32), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    email = Column(String(255), nullable=False, index=True)
    invite_code = Column(String(64), unique=True, index=True, nullable=False)
    role = Column(String(30), default="member", nullable=False)  # 'admin', 'member'
    custom_qr_limit = Column(Integer, default=10, nullable=False)
    invited_by_user_id = Column(String(32), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(20), default="pending", nullable=False)  # 'pending', 'accepted', 'expired'
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)


class User(Base):
    """User account model supporting multi-tenant ownership, API keys, and subscription tiers."""
    __tablename__ = "users"

    id = Column(String(32), primary_key=True, default=generate_user_id)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    salt = Column(String(64), nullable=False)
    full_name = Column(String(120), default="", nullable=False)
    account_type = Column(String(30), default="individual", nullable=False)  # 'individual', 'enterprise'
    plan_tier = Column(String(30), default="free", nullable=False)  # 'free', 'starter', 'pro', 'enterprise'
    organization_id = Column(String(32), ForeignKey("organizations.id", ondelete="SET NULL"), nullable=True, index=True)
    org_role = Column(String(30), nullable=True)  # 'owner', 'admin', 'member'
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
            "account_type": getattr(self, "account_type", "individual") or "individual",
            "plan_tier": self.plan_tier,
            "organization_id": getattr(self, "organization_id", None),
            "org_role": getattr(self, "org_role", None),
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
    account_type = Column(String(30), default="individual", nullable=False)  # 'individual', 'enterprise'
    plan_tier = Column(String(30), default="free", nullable=False)
    organization_name = Column(String(150), nullable=True)
    invite_code = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow, nullable=False)
    expires_at = Column(DateTime, nullable=False)

    def is_valid(self) -> bool:
        """Check if verification token has not expired."""
        return datetime.datetime.utcnow() < self.expires_at

