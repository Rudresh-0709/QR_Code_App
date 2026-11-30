"""Authentication, password security, session handling, and quota calculation service."""

from __future__ import annotations

import datetime
import hashlib
import secrets
from typing import Optional, Tuple, Dict, Any
from sqlalchemy.orm import Session

from app.db.saas_models import User, UserSession, PendingRegistration
from app.db.models import DynamicQR, ScanEvent
from app.services.email_service import send_verification_email

SESSION_DURATION_DAYS = 30

PLAN_QUOTAS: Dict[str, Dict[str, Any]] = {
    "free": {
        "title": "Free Starter",
        "dynamic_qrs_limit": 3,
        "monthly_scans_limit": 1000,
        "can_export_svg": False,
        "can_use_silhouette": False,
        "can_use_custom_slug": False,
        "can_use_api": False,
    },
    "starter": {
        "title": "Starter Plan",
        "dynamic_qrs_limit": 25,
        "monthly_scans_limit": 25000,
        "can_export_svg": True,
        "can_use_silhouette": True,
        "can_use_custom_slug": True,
        "can_use_api": True,
    },
    "pro": {
        "title": "Pro Studio",
        "dynamic_qrs_limit": -1,  # Unlimited
        "monthly_scans_limit": 100000,
        "can_export_svg": True,
        "can_use_silhouette": True,
        "can_use_custom_slug": True,
        "can_use_api": True,
    },
    "enterprise": {
        "title": "Enterprise Cloud",
        "dynamic_qrs_limit": -1,  # Unlimited
        "monthly_scans_limit": -1,  # Unlimited
        "can_export_svg": True,
        "can_use_silhouette": True,
        "can_use_custom_slug": True,
        "can_use_api": True,
    },
}


def hash_password(password: str, salt: Optional[str] = None) -> Tuple[str, str]:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256 with 100,000 iterations."""
    if not salt:
        salt = secrets.token_hex(16)
    hashed = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100000,
    ).hex()
    return hashed, salt


def verify_password(password: str, hashed: str, salt: str) -> bool:
    """Verify plaintext password against PBKDF2 hash using constant-time comparison."""
    expected_hash, _ = hash_password(password, salt)
    return secrets.compare_digest(expected_hash, hashed)


def generate_api_key() -> str:
    """Generate a high-entropy prefixed API key."""
    return f"qr_live_{secrets.token_hex(20)}"


def create_user_session(db: Session, user: User, duration_days: int = SESSION_DURATION_DAYS) -> str:
    """Create a persistent session token for the user."""
    token = secrets.token_urlsafe(32)
    expires_at = datetime.datetime.utcnow() + datetime.timedelta(days=duration_days)
    session = UserSession(token=token, user_id=user.id, expires_at=expires_at)
    db.add(session)
    db.commit()
    return token


def revoke_user_session(db: Session, token: str) -> bool:
    """Revoke an active session token."""
    session = db.query(UserSession).filter(UserSession.token == token).first()
    if session:
        db.delete(session)
        db.commit()
        return True
    return False


def get_user_by_email(db: Session, email: str) -> Optional[User]:
    """Retrieve user by normalized email address."""
    return db.query(User).filter(User.email == email.strip().lower()).first()


def get_pending_registration_by_email(db: Session, email: str) -> Optional[PendingRegistration]:
    """Retrieve unexpired pending registration by email."""
    clean_email = email.strip().lower()
    pending = db.query(PendingRegistration).filter(PendingRegistration.email == clean_email).first()
    if pending and pending.is_valid():
        return pending
    if pending and not pending.is_valid():
        db.delete(pending)
        db.commit()
    return None


def initiate_registration(
    db: Session,
    email: str,
    password: str,
    full_name: str = "",
    plan_tier: str = "free",
    account_type: str = "individual",
    organization_name: Optional[str] = None,
    invite_code: Optional[str] = None,
    frontend_base_url: str = "http://localhost:5173",
) -> Tuple[PendingRegistration, str]:
    """Validate details, stage pending registration in local database, and dispatch verification email."""
    clean_email = email.strip().lower()
    if get_user_by_email(db, clean_email):
        raise ValueError("An account with this email address already exists. Please sign in instead.")

    # Clean existing pending registration if present
    existing_pendings = db.query(PendingRegistration).filter(PendingRegistration.email == clean_email).all()
    for p in existing_pendings:
        db.delete(p)
    db.commit()

    hashed, salt = hash_password(password)
    token = secrets.token_urlsafe(32)
    expires_at = datetime.datetime.utcnow() + datetime.timedelta(hours=24)
    tier = plan_tier if plan_tier in PLAN_QUOTAS else "free"
    if account_type == "enterprise":
        tier = "enterprise"

    pending = PendingRegistration(
        token=token,
        email=clean_email,
        hashed_password=hashed,
        salt=salt,
        full_name=full_name.strip(),
        account_type=account_type if account_type in ("individual", "enterprise") else "individual",
        plan_tier=tier,
        organization_name=organization_name.strip() if organization_name else None,
        invite_code=invite_code.strip() if invite_code else None,
        expires_at=expires_at,
    )
    db.add(pending)
    db.commit()
    db.refresh(pending)

    clean_base = frontend_base_url.rstrip("/")
    verification_url = f"{clean_base}/#/verify?token={token}"

    send_verification_email(
        email=clean_email,
        full_name=pending.full_name,
        verification_url=verification_url,
    )

    return pending, verification_url


def complete_email_verification(db: Session, token: str) -> Tuple[User, str]:
    """Verify email token, create user in database, issue session token, and clean up pending record."""
    pending = db.query(PendingRegistration).filter(PendingRegistration.token == token).first()
    if not pending:
        raise ValueError("Invalid verification link or token not found.")

    if not pending.is_valid():
        db.delete(pending)
        db.commit()
        raise ValueError("Verification link has expired. Please sign up again.")

    # Ensure no race condition with duplicate user email
    if get_user_by_email(db, pending.email):
        db.delete(pending)
        db.commit()
        raise ValueError("This email address has already been verified and registered. Please log in.")

    # Register user in database
    api_key = generate_api_key()
    user = User(
        email=pending.email,
        hashed_password=pending.hashed_password,
        salt=pending.salt,
        full_name=pending.full_name,
        account_type=pending.account_type or "individual",
        plan_tier=pending.plan_tier if pending.plan_tier in PLAN_QUOTAS else "free",
        api_key=api_key,
        is_verified=True,
    )
    db.add(user)
    db.flush()

    # If enterprise registration, create organization or apply invite
    if pending.account_type == "enterprise":
        from app.services.org_service import create_organization, check_and_apply_invite
        if pending.organization_name:
            create_organization(db, pending.organization_name, user)
        elif pending.invite_code:
            check_and_apply_invite(db, pending.invite_code, user)

    db.delete(pending)
    db.commit()
    db.refresh(user)

    session_token = create_user_session(db, user)
    return user, session_token


def resend_verification(
    db: Session,
    email: str,
    frontend_base_url: str = "http://localhost:5173",
) -> Tuple[PendingRegistration, str]:
    """Resend a new verification email for an active pending registration."""
    clean_email = email.strip().lower()
    pending = db.query(PendingRegistration).filter(PendingRegistration.email == clean_email).first()
    if not pending:
        raise ValueError("No pending registration found for this email address.")

    new_token = secrets.token_urlsafe(32)
    pending.token = new_token
    pending.expires_at = datetime.datetime.utcnow() + datetime.timedelta(hours=24)
    db.commit()
    db.refresh(pending)

    clean_base = frontend_base_url.rstrip("/")
    verification_url = f"{clean_base}/#/verify?token={new_token}"
    send_verification_email(clean_email, pending.full_name, verification_url)
    return pending, verification_url


def get_user_by_session_token(db: Session, token: str) -> Optional[User]:
    """Look up active, non-expired user session."""
    session = db.query(UserSession).filter(UserSession.token == token).first()
    if session and session.is_valid():
        return session.user
    if session and not session.is_valid():
        # Clean up expired session
        db.delete(session)
        db.commit()
    return None


def get_user_by_api_key(db: Session, api_key: str) -> Optional[User]:
    """Look up user by developer API key."""
    if not api_key:
        return None
    return db.query(User).filter(User.api_key == api_key).first()


def register_user(
    db: Session,
    email: str,
    password: str,
    full_name: str = "",
    plan_tier: str = "free",
    account_type: str = "individual",
    organization_name: Optional[str] = None,
    invite_code: Optional[str] = None,
) -> Tuple[User, str]:
    """Register a new user, create session token, and commit."""
    clean_email = email.strip().lower()
    if get_user_by_email(db, clean_email):
        raise ValueError("An account with this email address already exists.")

    hashed, salt = hash_password(password)
    api_key = generate_api_key()
    tier = plan_tier if plan_tier in PLAN_QUOTAS else "free"
    if account_type == "enterprise":
        tier = "enterprise"

    user = User(
        email=clean_email,
        hashed_password=hashed,
        salt=salt,
        full_name=full_name.strip(),
        account_type=account_type if account_type in ("individual", "enterprise") else "individual",
        plan_tier=tier,
        api_key=api_key,
    )
    db.add(user)
    db.flush()

    if account_type == "enterprise":
        from app.services.org_service import create_organization, check_and_apply_invite
        if organization_name:
            create_organization(db, organization_name, user)
        elif invite_code:
            check_and_apply_invite(db, invite_code, user)

    db.commit()
    db.refresh(user)

    token = create_user_session(db, user)
    return user, token


def authenticate_user(db: Session, email: str, password: str) -> Optional[Tuple[User, str]]:
    """Authenticate user credentials and issue a session token upon success."""
    clean_email = email.strip().lower()
    user = get_user_by_email(db, clean_email)
    if not user:
        return None
    if not verify_password(password, user.hashed_password, user.salt):
        return None

    token = create_user_session(db, user)
    return user, token


def regenerate_api_key(db: Session, user: User) -> str:
    """Regenerate developer API key for user."""
    new_key = generate_api_key()
    user.api_key = new_key
    user.updated_at = datetime.datetime.utcnow()
    db.commit()
    db.refresh(user)
    return new_key


def upgrade_user_plan(db: Session, user: User, new_tier: str) -> User:
    """Upgrade or switch the user's subscription tier."""
    clean_tier = new_tier.strip().lower()
    if clean_tier not in PLAN_QUOTAS:
        clean_tier = "pro"
    user.plan_tier = clean_tier
    user.updated_at = datetime.datetime.utcnow()
    db.commit()
    db.refresh(user)
    return user


def get_user_usage_stats(db: Session, user: User) -> Dict[str, Any]:
    """Calculate current quota usage and feature limits for user."""
    tier_config = PLAN_QUOTAS.get(user.plan_tier, PLAN_QUOTAS["free"])

    # Count dynamic QRs owned by user
    dynamic_count = db.query(DynamicQR).filter(DynamicQR.user_id == user.id).count()

    # Calculate scans in the current calendar month
    now = datetime.datetime.utcnow()
    month_start = datetime.datetime(now.year, now.month, 1)
    user_qr_ids = [
        r[0] for r in db.query(DynamicQR.id).filter(DynamicQR.user_id == user.id).all()
    ]
    monthly_scans = 0
    if user_qr_ids:
        monthly_scans = (
            db.query(ScanEvent)
            .filter(ScanEvent.dynamic_qr_id.in_(user_qr_ids))
            .filter(ScanEvent.scanned_at >= month_start)
            .count()
        )

    # Enterprise metadata if member of organization
    org_info = None
    individual_qr_limit = None
    org_total_qrs_count = None
    org_total_qrs_quota = None
    org_total_qrs_left = None

    if getattr(user, "account_type", None) == "enterprise" and getattr(user, "organization_id", None):
        from app.services.org_service import get_organization, get_user_membership
        org = get_organization(db, user.organization_id)
        if org:
            membership = get_user_membership(db, org.id, user.id)
            if membership and membership.custom_qr_limit is not None:
                individual_qr_limit = membership.custom_qr_limit
            else:
                individual_qr_limit = org.default_member_qr_limit

            org_total_qrs_count = (
                db.query(DynamicQR)
                .filter(DynamicQR.organization_id == org.id)
                .count()
            )
            org_total_qrs_quota = org.total_qr_quota
            org_total_qrs_left = (
                -1 if org.total_qr_quota < 0 else max(0, org.total_qr_quota - org_total_qrs_count)
            )
            org_info = {
                "id": org.id,
                "name": org.name,
                "slug": org.slug,
                "role": user.org_role or (membership.role if membership else "member"),
            }

    effective_limit = (
        individual_qr_limit
        if (getattr(user, "account_type", None) == "enterprise" and individual_qr_limit is not None)
        else tier_config["dynamic_qrs_limit"]
    )

    return {
        "plan_tier": user.plan_tier,
        "plan_name": "Enterprise Cloud" if getattr(user, "account_type", None) == "enterprise" else tier_config["title"],
        "account_type": getattr(user, "account_type", "individual") or "individual",
        "organization": org_info,
        "individual_qr_limit": individual_qr_limit,
        "dynamic_qrs_count": dynamic_count,
        "dynamic_qrs_limit": effective_limit,
        "org_total_qrs_count": org_total_qrs_count,
        "org_total_qrs_quota": org_total_qrs_quota,
        "org_total_qrs_left": org_total_qrs_left,
        "monthly_scans": monthly_scans,
        "monthly_scans_limit": -1 if getattr(user, "account_type", None) == "enterprise" else tier_config["monthly_scans_limit"],
        "can_export_svg": True if getattr(user, "account_type", None) == "enterprise" else tier_config["can_export_svg"],
        "can_use_silhouette": True if getattr(user, "account_type", None) == "enterprise" else tier_config["can_use_silhouette"],
        "can_use_custom_slug": True if getattr(user, "account_type", None) == "enterprise" else tier_config["can_use_custom_slug"],
        "can_use_api": True if getattr(user, "account_type", None) == "enterprise" else tier_config["can_use_api"],
    }


def seed_demo_user(db: Session) -> User:
    """Ensure a demonstration account exists for instant testing.

    Local development only: init_db() calls this solely when
    QRSTUDIO_ENABLE_DEMO_SEED is set or the database is a local SQLite file.
    """
    demo_email = "demo@qrstudio.com"
    existing = get_user_by_email(db, demo_email)
    if existing:
        return existing

    hashed, salt = hash_password("password123")
    demo_user = User(
        email=demo_email,
        hashed_password=hashed,
        salt=salt,
        full_name="Demo Creator",
        plan_tier="pro",
        api_key="qr_live_demo_creator_secret_key_8899",
    )
    db.add(demo_user)
    db.commit()
    db.refresh(demo_user)
    return demo_user
