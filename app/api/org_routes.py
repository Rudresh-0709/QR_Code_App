"""FastAPI routes for Enterprise Organizations, member management, and admin analytics."""

from __future__ import annotations

from typing import Optional, Dict, Any, List
from fastapi import APIRouter, Depends, HTTPException, status, Request
from pydantic import BaseModel, Field, field_validator
import re
from sqlalchemy.orm import Session

EMAIL_REGEX = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')

from app.db.database import get_db
from app.db.saas_models import User
from app.api.auth_deps import get_current_user
from app.services.org_service import (
    get_organization,
    get_user_membership,
    get_org_dashboard_stats,
    update_member_qr_limit,
    update_member_role,
    get_member_qrs,
    add_or_invite_member,
    remove_member,
    create_user_for_org,
    generate_org_joining_code,
    list_org_joining_codes,
    revoke_joining_code,
    get_all_org_qrs,
)

router = APIRouter(prefix="/api/org", tags=["Enterprise Organizations"])


def require_org_admin(user: User, db: Session) -> str:
    """Ensure current user is an enterprise member with admin or owner role."""
    if getattr(user, "account_type", None) != "enterprise" or not getattr(user, "organization_id", None):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User does not belong to an enterprise organization.",
        )

    membership = get_user_membership(db, user.organization_id, user.id)
    if not membership or membership.role not in ("owner", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Enterprise administrator or owner privileges required.",
        )
    return user.organization_id


class UpdateLimitRequest(BaseModel):
    limit: Optional[int] = Field(
        ...,
        description="New individual QR limit. Positive integer for fixed limit, -1 for unlimited, or null to revert to organization default.",
    )


class UpdateRoleRequest(BaseModel):
    role: str = Field(..., description="'admin' or 'member'")


class AddMemberRequest(BaseModel):
    email: str
    full_name: Optional[str] = ""
    role: Optional[str] = "member"
    custom_qr_limit: Optional[int] = 10

    @field_validator('email')
    def validate_email_format(cls, v):
        if v and not EMAIL_REGEX.match(v):
            raise ValueError('Invalid email address format')
        return v.lower() if v else v


class CreateUserRequest(BaseModel):
    email: str
    password: str = Field(..., min_length=6, description="Password must be at least 6 characters.")
    full_name: Optional[str] = ""
    role: Optional[str] = "member"
    custom_qr_limit: Optional[int] = 10

    @field_validator('email')
    def validate_email_format(cls, v):
        if v and not EMAIL_REGEX.match(v):
            raise ValueError('Invalid email address format')
        return v.lower() if v else v


class GenerateJoiningCodeRequest(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = "member"
    custom_qr_limit: Optional[int] = 10
    expires_in_days: Optional[int] = 30


@router.get("/current")
def get_current_org(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Retrieve details for current user's organization."""
    if not current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="You are not associated with an enterprise organization.",
        )

    org = get_organization(db, current_user.organization_id)
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found.")

    membership = get_user_membership(db, org.id, current_user.id)
    return {
        "organization": org.to_dict(),
        "membership": membership.to_dict() if membership else None,
        "is_admin": membership.role in ("owner", "admin") if membership else False,
    }


@router.get("/stats")
def get_admin_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Retrieve complete enterprise analytics, member breakdowns, and quota stats."""
    org_id = require_org_admin(current_user, db)
    try:
        return get_org_dashboard_stats(db, org_id)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.get("/members")
def list_members(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """List all members and their quota status."""
    org_id = require_org_admin(current_user, db)
    stats = get_org_dashboard_stats(db, org_id)
    return {"members": stats["members"]}


@router.patch("/members/{user_id}/limit")
def set_member_limit(
    user_id: str,
    req: UpdateLimitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Enterprise Admin: Set or update individual QR limit for a member."""
    org_id = require_org_admin(current_user, db)
    try:
        updated = update_member_qr_limit(db, org_id, user_id.strip(), req.limit)
        return {
            "status": "success",
            "message": "User QR limit updated successfully.",
            "member": updated,
        }
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.patch("/members/{user_id}/role")
def set_member_role(
    user_id: str,
    req: UpdateRoleRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Enterprise Admin: Update role (admin or member)."""
    org_id = require_org_admin(current_user, db)
    try:
        updated = update_member_role(db, org_id, user_id.strip(), req.role.strip().lower())
        return {
            "status": "success",
            "message": "Member role updated.",
            "member": updated,
        }
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/members/{user_id}/qrs")
def get_individual_user_qrs(
    user_id: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Enterprise Admin: Check all QRs created by a specific individual in the organization."""
    org_id = require_org_admin(current_user, db)
    base_url = str(request.base_url).rstrip("/")
    qrs = get_member_qrs(db, org_id, user_id.strip(), base_url)
    return {
        "user_id": user_id.strip(),
        "organization_id": org_id,
        "count": len(qrs),
        "qrs": qrs,
    }


@router.post("/members")
def add_or_invite_new_member(
    req: AddMemberRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Enterprise Admin: Add existing user or generate invite code with custom QR limit."""
    org_id = require_org_admin(current_user, db)
    try:
        res = add_or_invite_member(
            db=db,
            org_id=org_id,
            email=req.email,
            full_name=req.full_name or "",
            role=req.role or "member",
            custom_qr_limit=req.custom_qr_limit if req.custom_qr_limit is not None else 10,
            invited_by_user_id=current_user.id,
        )
        return res
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.delete("/members/{user_id}")
def remove_existing_member(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Enterprise Admin: Remove a member from the organization."""
    org_id = require_org_admin(current_user, db)
    if user_id.strip() == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot remove yourself from the organization.",
        )
    try:
        remove_member(db, org_id, user_id.strip())
        return {"status": "success", "message": "Member removed from organization."}
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/users/create")
def provision_user_account(
    req: CreateUserRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Enterprise Admin: Directly create a user account under this organization with password and limit."""
    org_id = require_org_admin(current_user, db)
    try:
        res = create_user_for_org(
            db=db,
            org_id=org_id,
            email=req.email,
            password=req.password,
            full_name=req.full_name or "",
            role=req.role or "member",
            custom_qr_limit=req.custom_qr_limit if req.custom_qr_limit is not None else 10,
        )
        return res
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/joining-codes")
def create_joining_code(
    req: GenerateJoiningCodeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Enterprise Admin: Generate a joining code for new team members."""
    org_id = require_org_admin(current_user, db)
    try:
        code_data = generate_org_joining_code(
            db=db,
            org_id=org_id,
            invited_by_user_id=current_user.id,
            email=req.email,
            role=req.role or "member",
            custom_qr_limit=req.custom_qr_limit if req.custom_qr_limit is not None else 10,
            expires_in_days=req.expires_in_days or 30,
        )
        return {"status": "success", "joining_code": code_data}
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/joining-codes")
def list_joining_codes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Enterprise Admin: View all active joining codes."""
    org_id = require_org_admin(current_user, db)
    codes = list_org_joining_codes(db, org_id)
    return {"joining_codes": codes}


@router.delete("/joining-codes/{code_id}")
def revoke_code(
    code_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Enterprise Admin: Revoke a joining code."""
    org_id = require_org_admin(current_user, db)
    revoked = revoke_joining_code(db, org_id, code_id.strip())
    if not revoked:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Joining code not found.")
    return {"status": "success", "message": "Joining code revoked."}


@router.get("/all-qrs")
def track_all_organization_qrs(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Enterprise Admin: Track all QRs created across the entire organization."""
    org_id = require_org_admin(current_user, db)
    base_url = str(request.base_url).rstrip("/")
    qrs = get_all_org_qrs(db, org_id, base_url)
    return {
        "organization_id": org_id,
        "count": len(qrs),
        "qrs": qrs,
    }
