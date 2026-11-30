"""FastAPI router for SaaS authentication, sessions, profiles, and subscription tiers."""

from __future__ import annotations

from typing import Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field, field_validator
import hmac
import os
import re
import urllib.parse

EMAIL_REGEX = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.saas_models import User
from app.api.auth_deps import get_current_user, get_optional_user
from app.services.auth_service import (
    register_user,
    initiate_registration,
    complete_email_verification,
    resend_verification,
    get_pending_registration_by_email,
    authenticate_user,
    revoke_user_session,
    regenerate_api_key,
    upgrade_user_plan,
    get_user_usage_stats,
    PLAN_QUOTAS,
)
from app.services.email_service import email_delivery_available, get_latest_dev_email

router = APIRouter(prefix="/api/auth", tags=["SaaS Authentication"])


def get_frontend_base_url(request: Request) -> str:
    """Use the configured frontend, never an untrusted request header."""
    return os.getenv("FRONTEND_URL", "http://localhost:5173")


def tier_self_upgrade_allowed(request: Request) -> bool:
    """Plan changes need billing, which this deployment does not run yet.

    Enabled explicitly for tests/local use, or for the operator token that
    local administration already uses. Downgrades to free are always allowed.
    """
    if os.getenv("QRSTUDIO_ALLOW_TIER_SELF_UPGRADE", "").strip().lower() in ("1", "true", "yes"):
        return True
    configured = os.getenv("QRSTUDIO_MANAGEMENT_TOKEN", "").strip()
    supplied = request.headers.get("authorization", "").strip()
    return bool(configured) and hmac.compare_digest(supplied, "Bearer " + configured)


class RegisterRequest(BaseModel):
    email: str
    password: str = Field(..., min_length=6, description="Password must be at least 6 characters.")
    full_name: Optional[str] = ""
    plan_tier: Optional[str] = "free"
    account_type: Optional[str] = "individual"  # 'individual' or 'enterprise'
    organization_name: Optional[str] = None
    invite_code: Optional[str] = None

    @field_validator('email')
    def validate_email_format(cls, v):
        if v and not EMAIL_REGEX.match(v):
            raise ValueError('Invalid email address format')
        return v.lower() if v else v


class VerifyTokenRequest(BaseModel):
    token: str = Field(..., min_length=1, description="Verification token received via email.")


class ResendVerificationRequest(BaseModel):
    email: str

    @field_validator('email')
    def validate_email_format(cls, v):
        if v and not EMAIL_REGEX.match(v):
            raise ValueError('Invalid email address format')
        return v.lower() if v else v


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None


class UpgradeTierRequest(BaseModel):
    plan_tier: str = Field(..., description="Target plan tier: starter, pro, or enterprise")


@router.post("/register")
def register(
    req: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Register a new SaaS user: initiates pending verification and sends email."""
    if not email_delivery_available():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email delivery is not configured on this server, so verification mail cannot be sent. Contact the operator or try again later.",
        )
    frontend_url = get_frontend_base_url(request)
    try:
        pending, verification_url = initiate_registration(
            db=db,
            email=str(req.email),
            password=req.password,
            full_name=req.full_name or "",
            plan_tier=req.plan_tier or "free",
            account_type=req.account_type or "individual",
            organization_name=req.organization_name,
            invite_code=req.invite_code,
            frontend_base_url=frontend_url,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    return {
        "status": "pending_verification",
        "message": "Verification email sent. Please check your inbox and verify to complete registration.",
        "email": pending.email,
        "full_name": pending.full_name,
    }


@router.post("/register-direct")
def register_direct(req: RegisterRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """Direct registration bypassing email verification (used for internal/test harnesses)."""
    if os.getenv("QRSTUDIO_ENABLE_TEST_AUTH", "").lower() != "true":
        raise HTTPException(status_code=404, detail="Not found")
    try:
        user, token = register_user(
            db=db,
            email=str(req.email),
            password=req.password,
            full_name=req.full_name or "",
            plan_tier=req.plan_tier or "free",
            account_type=req.account_type or "individual",
            organization_name=req.organization_name,
            invite_code=req.invite_code,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    usage = get_user_usage_stats(db, user)
    return {
        "user": user.to_safe_dict(),
        "token": token,
        "usage": usage,
    }


@router.post("/verify-token")
def verify_token(req: VerifyTokenRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """Verify email token, commit user to local database, and return authenticated session."""
    try:
        user, token = complete_email_verification(db=db, token=req.token.strip())
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    usage = get_user_usage_stats(db, user)
    return {
        "status": "verified",
        "user": user.to_safe_dict(),
        "token": token,
        "usage": usage,
        "message": "Account successfully verified and registered in the database!",
    }


@router.get("/verify")
def verify_redirect(token: str, request: Request, db: Session = Depends(get_db)):
    """Handle verification link click and redirect browser back to the frontend."""
    frontend_url = get_frontend_base_url(request)
    try:
        user, session_token = complete_email_verification(db=db, token=token.strip())
        revoke_user_session(db, session_token)
        target = f"{frontend_url.rstrip('/')}/#/verify?status=success&email={urllib.parse.quote(user.email)}"
        return RedirectResponse(url=target, status_code=303)
    except ValueError as e:
        target = f"{frontend_url.rstrip('/')}/#/verify?status=error&message={urllib.parse.quote(str(e))}"
        return RedirectResponse(url=target, status_code=303)


@router.post("/resend-verification")
def resend_verification_endpoint(
    req: ResendVerificationRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Resend a fresh verification email for an unverified account."""
    frontend_url = get_frontend_base_url(request)
    try:
        pending, verification_url = resend_verification(
            db=db,
            email=str(req.email),
            frontend_base_url=frontend_url,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    return {
        "status": "sent",
        "message": "A new verification link has been sent to your email address.",
    }


@router.get("/dev/latest-email")
def get_latest_email(email: Optional[str] = None) -> Dict[str, Any]:
    """Retrieve the latest sent verification email for local inspection."""
    raise HTTPException(status_code=404, detail="Not found")


@router.post("/login")
def login(req: LoginRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """Authenticate user with email and password and return session token."""
    clean_email = str(req.email).strip().lower()
    auth_result = authenticate_user(db=db, email=clean_email, password=req.password)
    if not auth_result:
        # Check if user exists in pending registrations
        pending = get_pending_registration_by_email(db, clean_email)
        if pending:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your email has not been verified yet. Please check your inbox and click the verification link to activate your account.",
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    user, token = auth_result
    usage = get_user_usage_stats(db, user)
    return {
        "user": user.to_safe_dict(),
        "token": token,
        "usage": usage,
    }


@router.post("/logout")
def logout(request: Request, db: Session = Depends(get_db)) -> Dict[str, bool]:
    """Revoke current user session token."""
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        revoke_user_session(db, token)
    return {"ok": True}


@router.get("/me")
def get_current_user_profile(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Get active authenticated user profile, tier, and live usage stats."""
    usage = get_user_usage_stats(db, user)
    return {
        "user": user.to_safe_dict(),
        "usage": usage,
    }


@router.patch("/profile")
def update_profile(
    req: ProfileUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Update profile details for the authenticated user."""
    if req.full_name is not None:
        user.full_name = req.full_name.strip()
    if req.email is not None:
        clean_email = str(req.email).strip().lower()
        if clean_email != user.email:
            # Check for conflict
            existing = db.query(User).filter(User.email == clean_email).first()
            if existing and existing.id != user.id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="This email address is already in use.",
                )
            user.email = clean_email

    db.commit()
    db.refresh(user)
    return {"user": user.to_safe_dict()}


@router.post("/api-key/regenerate")
def regenerate_key(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, str]:
    """Regenerate developer API key for programmatic API access."""
    new_key = regenerate_api_key(db, user)
    return {"api_key": new_key}


@router.post("/upgrade-tier")
def upgrade_tier(
    req: UpgradeTierRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Upgrade or change subscription tier."""
    tier = req.plan_tier.strip().lower()
    if tier not in PLAN_QUOTAS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid plan tier '{req.plan_tier}'. Choose from: {list(PLAN_QUOTAS.keys())}",
        )

    # Paid tiers are not self-service until a billing integration confirms payment.
    if tier != "free" and not tier_self_upgrade_allowed(request):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Plan changes require billing, which is not enabled on this deployment. "
                "Contact support to change plans."
            ),
        )

    updated_user = upgrade_user_plan(db, user, tier)
    usage = get_user_usage_stats(db, updated_user)
    return {
        "user": updated_user.to_safe_dict(),
        "usage": usage,
        "message": f"Successfully upgraded to {PLAN_QUOTAS[tier]['title']}!",
    }


@router.get("/usage")
def get_usage(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Return live usage statistics and quota allowances."""
    return get_user_usage_stats(db, user)


@router.get("/plans")
def list_available_plans() -> Dict[str, Any]:
    """Public endpoint to fetch all available plan tiers and features."""
    return {"plans": PLAN_QUOTAS}
