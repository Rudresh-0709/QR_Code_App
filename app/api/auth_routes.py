"""FastAPI router for SaaS authentication, sessions, profiles, and subscription tiers."""

from __future__ import annotations

from typing import Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status, Request
from pydantic import BaseModel, Field, field_validator
import re

EMAIL_REGEX = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.saas_models import User
from app.api.auth_deps import get_current_user, get_optional_user
from app.services.auth_service import (
    register_user,
    authenticate_user,
    revoke_user_session,
    regenerate_api_key,
    upgrade_user_plan,
    get_user_usage_stats,
    PLAN_QUOTAS,
)

router = APIRouter(prefix="/api/auth", tags=["SaaS Authentication"])


class RegisterRequest(BaseModel):
    email: str
    password: str = Field(..., min_length=6, description="Password must be at least 6 characters.")
    full_name: Optional[str] = ""
    plan_tier: Optional[str] = "free"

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
def register(req: RegisterRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """Register a new SaaS user and issue an initial session token."""
    try:
        user, token = register_user(
            db=db,
            email=str(req.email),
            password=req.password,
            full_name=req.full_name or "",
            plan_tier=req.plan_tier or "free",
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    usage = get_user_usage_stats(db, user)
    return {
        "user": user.to_safe_dict(),
        "token": token,
        "usage": usage,
    }


@router.post("/login")
def login(req: LoginRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """Authenticate user with email and password and return session token."""
    auth_result = authenticate_user(db=db, email=str(req.email), password=req.password)
    if not auth_result:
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
