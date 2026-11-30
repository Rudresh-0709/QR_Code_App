"""Enterprise Organization service: multi-tenant teams, quotas, and admin analytics."""

from __future__ import annotations

import datetime
import re
import secrets
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.saas_models import (
    User,
    Organization,
    OrganizationMember,
    OrganizationInvite,
    generate_org_id,
    generate_member_id,
    generate_invite_id,
)
from app.db.models import DynamicQR, ScanEvent


def slugify_org_name(name: str) -> str:
    """Generate a clean URL-friendly slug from an organization name."""
    clean = re.sub(r"[^a-zA-Z0-9]+", "-", name.strip().lower()).strip("-")
    return clean or "enterprise"


def create_organization(
    db: Session,
    name: str,
    owner_user: User,
    total_qr_quota: int = 500,
    default_member_limit: int = 10,
) -> Organization:
    """Create a new enterprise organization and establish the creator as owner & admin."""
    clean_name = name.strip()
    if not clean_name:
        clean_name = f"{owner_user.full_name or 'Enterprise'}'s Org"

    base_slug = slugify_org_name(clean_name)
    slug = base_slug
    counter = 1
    while db.query(Organization).filter(Organization.slug == slug).first():
        slug = f"{base_slug}-{counter}"
        counter += 1

    org = Organization(
        id=generate_org_id(),
        name=clean_name,
        slug=slug,
        owner_id=owner_user.id,
        total_qr_quota=total_qr_quota,
        default_member_qr_limit=default_member_limit,
        is_active=True,
    )
    db.add(org)
    db.flush()

    # Create membership record for owner with unlimited (-1) custom QR limit
    member = OrganizationMember(
        id=generate_member_id(),
        organization_id=org.id,
        user_id=owner_user.id,
        role="owner",
        custom_qr_limit=-1,
        status="active",
    )
    db.add(member)

    # Update owner user fields
    owner_user.organization_id = org.id
    owner_user.org_role = "owner"
    owner_user.account_type = "enterprise"
    owner_user.plan_tier = "enterprise"

    db.commit()
    db.refresh(org)
    return org


def get_organization(db: Session, org_id: str) -> Optional[Organization]:
    """Retrieve organization by primary key ID."""
    return db.query(Organization).filter(Organization.id == org_id).first()


def get_organization_by_slug(db: Session, slug: str) -> Optional[Organization]:
    """Retrieve organization by unique slug."""
    return db.query(Organization).filter(Organization.slug == slug.strip().lower()).first()


def get_user_membership(db: Session, org_id: str, user_id: str) -> Optional[OrganizationMember]:
    """Retrieve organization membership record for a user."""
    return (
        db.query(OrganizationMember)
        .filter(
            OrganizationMember.organization_id == org_id,
            OrganizationMember.user_id == user_id,
        )
        .first()
    )


def get_org_dashboard_stats(db: Session, org_id: str) -> Dict[str, Any]:
    """Calculate comprehensive Enterprise Admin metrics:

    - Total team users and active count
    - Total QRs made across the entire organization
    - Total QRs left (remaining from pool quota)
    - Total scans recorded on all organization QRs
    - Detailed per-user member breakdown with their QRs made, scans, and limits
    """
    org = get_organization(db, org_id)
    if not org:
        raise ValueError(f"Organization '{org_id}' not found.")

    # 1. Total & Active Members
    memberships = (
        db.query(OrganizationMember)
        .filter(OrganizationMember.organization_id == org_id)
        .all()
    )
    total_members = len(memberships)
    active_members = sum(1 for m in memberships if m.status == "active")

    # 2. Total QRs made in Organization
    total_qrs_created = (
        db.query(DynamicQR)
        .filter(DynamicQR.organization_id == org_id)
        .count()
    )

    # 3. Total QRs left
    if org.total_qr_quota < 0:
        total_qrs_left = -1  # Unlimited
    else:
        total_qrs_left = max(0, org.total_qr_quota - total_qrs_created)

    # 4. Total Scans across all QRs in Organization
    org_qr_ids = [
        r[0] for r in db.query(DynamicQR.id).filter(DynamicQR.organization_id == org_id).all()
    ]
    total_scans = 0
    if org_qr_ids:
        total_scans = (
            db.query(func.sum(DynamicQR.total_scans))
            .filter(DynamicQR.id.in_(org_qr_ids))
            .scalar()
            or 0
        )

    # 5. Member breakdown
    member_details = []
    for m in memberships:
        user_record = db.query(User).filter(User.id == m.user_id).first()
        if not user_record:
            continue

        user_qrs_count = (
            db.query(DynamicQR)
            .filter(
                DynamicQR.organization_id == org_id,
                DynamicQR.user_id == m.user_id,
            )
            .count()
        )

        user_scans = (
            db.query(func.sum(DynamicQR.total_scans))
            .filter(
                DynamicQR.organization_id == org_id,
                DynamicQR.user_id == m.user_id,
            )
            .scalar()
            or 0
        )

        effective_limit = (
            m.custom_qr_limit
            if m.custom_qr_limit is not None
            else org.default_member_qr_limit
        )

        member_details.append({
            "id": m.id,
            "user_id": user_record.id,
            "email": user_record.email,
            "full_name": user_record.full_name or user_record.email.split("@")[0].capitalize(),
            "role": m.role,
            "status": m.status,
            "custom_qr_limit": m.custom_qr_limit,
            "effective_qr_limit": effective_limit,
            "qrs_created": user_qrs_count,
            "qrs_remaining": -1 if effective_limit == -1 else max(0, effective_limit - user_qrs_count),
            "total_scans": int(user_scans),
            "joined_at": m.joined_at.isoformat() if m.joined_at else "",
        })

    # Sort: Owners/Admins first, then by qrs_created descending
    role_order = {"owner": 0, "admin": 1, "member": 2}
    member_details.sort(key=lambda x: (role_order.get(x["role"], 3), -x["qrs_created"]))

    return {
        "organization": org.to_dict(),
        "total_members": total_members,
        "active_members": active_members,
        "total_qrs_created": total_qrs_created,
        "total_qr_quota": org.total_qr_quota,
        "total_qrs_left": total_qrs_left,
        "total_scans": int(total_scans),
        "members": member_details,
    }


def update_member_qr_limit(
    db: Session,
    org_id: str,
    target_user_id: str,
    new_limit: Optional[int],
) -> Dict[str, Any]:
    """Set or update the custom individual QR limit for a member."""
    member = get_user_membership(db, org_id, target_user_id)
    if not member:
        raise ValueError("User is not a member of this organization.")

    member.custom_qr_limit = new_limit
    member.updated_at = datetime.datetime.utcnow()
    db.commit()
    db.refresh(member)
    return member.to_dict()


def update_member_role(
    db: Session,
    org_id: str,
    target_user_id: str,
    new_role: str,
) -> Dict[str, Any]:
    """Change member role (admin or member)."""
    if new_role not in ("admin", "member"):
        raise ValueError("Role must be 'admin' or 'member'.")

    member = get_user_membership(db, org_id, target_user_id)
    if not member:
        raise ValueError("User is not a member of this organization.")

    if member.role == "owner":
        raise ValueError("Cannot alter role of organization owner.")

    member.role = new_role
    member.updated_at = datetime.datetime.utcnow()

    target_user = db.query(User).filter(User.id == target_user_id).first()
    if target_user:
        target_user.org_role = new_role

    db.commit()
    db.refresh(member)
    return member.to_dict()


def get_member_qrs(
    db: Session,
    org_id: str,
    target_user_id: str,
    base_url: str = "",
) -> List[Dict[str, Any]]:
    """Retrieve all dynamic QR codes made by a specific individual user in an organization."""
    qrs = (
        db.query(DynamicQR)
        .filter(
            DynamicQR.organization_id == org_id,
            DynamicQR.user_id == target_user_id,
        )
        .order_by(DynamicQR.created_at.desc())
        .all()
    )
    return [qr.to_dict(base_url) for qr in qrs]


def add_or_invite_member(
    db: Session,
    org_id: str,
    email: str,
    full_name: str = "",
    role: str = "member",
    custom_qr_limit: int = 10,
    invited_by_user_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Add existing user directly to organization or create pending invite token."""
    clean_email = email.strip().lower()
    org = get_organization(db, org_id)
    if not org:
        raise ValueError("Organization not found.")

    existing_user = db.query(User).filter(User.email == clean_email).first()
    if existing_user:
        existing_mem = get_user_membership(db, org_id, existing_user.id)
        if existing_mem:
            raise ValueError(f"User '{clean_email}' is already a member of this organization.")

        # Associate user with organization
        membership = OrganizationMember(
            id=generate_member_id(),
            organization_id=org.id,
            user_id=existing_user.id,
            role=role if role in ("admin", "member") else "member",
            custom_qr_limit=custom_qr_limit,
            status="active",
        )
        db.add(membership)

        existing_user.organization_id = org.id
        existing_user.org_role = membership.role
        existing_user.account_type = "enterprise"
        existing_user.plan_tier = "enterprise"

        db.commit()
        db.refresh(membership)
        return {
            "status": "added",
            "message": f"User {clean_email} was directly added to {org.name}.",
            "member_id": membership.id,
            "user_id": existing_user.id,
            "role": membership.role,
            "custom_qr_limit": membership.custom_qr_limit,
        }

    # User does not exist yet: create OrganizationInvite
    invite_code = secrets.token_urlsafe(24)
    expires_at = datetime.datetime.utcnow() + datetime.timedelta(days=7)

    # Clean existing pending invite if any
    existing_inv = (
        db.query(OrganizationInvite)
        .filter(
            OrganizationInvite.organization_id == org_id,
            OrganizationInvite.email == clean_email,
        )
        .first()
    )
    if existing_inv:
        db.delete(existing_inv)

    invite = OrganizationInvite(
        id=generate_invite_id(),
        organization_id=org_id,
        email=clean_email,
        invite_code=invite_code,
        role=role if role in ("admin", "member") else "member",
        custom_qr_limit=custom_qr_limit,
        invited_by_user_id=invited_by_user_id,
        status="pending",
        expires_at=expires_at,
    )
    db.add(invite)
    db.commit()
    db.refresh(invite)

    return {
        "status": "invited",
        "message": f"Invitation generated for {clean_email}.",
        "invite_code": invite_code,
        "email": clean_email,
        "role": invite.role,
        "custom_qr_limit": invite.custom_qr_limit,
    }


def remove_member(db: Session, org_id: str, target_user_id: str) -> bool:
    """Remove member from organization, restoring individual status."""
    member = get_user_membership(db, org_id, target_user_id)
    if not member:
        raise ValueError("User is not a member of this organization.")

    if member.role == "owner":
        raise ValueError("Cannot remove the organization owner.")

    db.delete(member)

    user = db.query(User).filter(User.id == target_user_id).first()
    if user and user.organization_id == org_id:
        user.organization_id = None
        user.org_role = None
        user.account_type = "individual"
        user.plan_tier = "free"

    db.commit()
    return True


def check_and_apply_invite(db: Session, invite_code: str, user: User) -> Optional[Organization]:
    """Validate invite code and link newly registered user to organization."""
    if not invite_code:
        return None

    clean_code = invite_code.strip()
    invite = (
        db.query(OrganizationInvite)
        .filter(
            OrganizationInvite.invite_code == clean_code,
            OrganizationInvite.status == "pending",
        )
        .first()
    )
    if not invite or datetime.datetime.utcnow() > invite.expires_at:
        return None

    org = get_organization(db, invite.organization_id)
    if not org or not org.is_active:
        return None

    # Create membership
    member = OrganizationMember(
        id=generate_member_id(),
        organization_id=org.id,
        user_id=user.id,
        role=invite.role,
        custom_qr_limit=invite.custom_qr_limit,
        status="active",
    )
    db.add(member)

    user.organization_id = org.id
    user.org_role = invite.role
    user.account_type = "enterprise"
    user.plan_tier = "enterprise"

    invite.status = "accepted"
    db.commit()
    return org


def create_user_for_org(
    db: Session,
    org_id: str,
    email: str,
    password: str,
    full_name: str = "",
    role: str = "member",
    custom_qr_limit: int = 10,
) -> Dict[str, Any]:
    """Admin provisions a user account directly under the organization with credentials."""
    clean_email = email.strip().lower()
    from app.services.auth_service import get_user_by_email, hash_password, generate_api_key

    if get_user_by_email(db, clean_email):
        raise ValueError(f"An account with email '{clean_email}' already exists.")

    org = get_organization(db, org_id)
    if not org or not org.is_active:
        raise ValueError("Organization not found or inactive.")

    hashed, salt = hash_password(password)
    api_key = generate_api_key()

    user = User(
        email=clean_email,
        hashed_password=hashed,
        salt=salt,
        full_name=full_name.strip(),
        account_type="enterprise",
        plan_tier="enterprise",
        organization_id=org.id,
        org_role=role if role in ("admin", "member") else "member",
        api_key=api_key,
        is_verified=True,
    )
    db.add(user)
    db.flush()

    member = OrganizationMember(
        id=generate_member_id(),
        organization_id=org.id,
        user_id=user.id,
        role=user.org_role,
        custom_qr_limit=custom_qr_limit,
        status="active",
    )
    db.add(member)

    # Generate a reference joining code for records
    joining_code = f"{org.slug[:8].upper()}-{secrets.token_hex(3).upper()}"
    invite = OrganizationInvite(
        id=generate_invite_id(),
        organization_id=org.id,
        email=clean_email,
        invite_code=joining_code,
        role=user.org_role,
        custom_qr_limit=custom_qr_limit,
        invited_by_user_id=org.owner_id,
        status="accepted",
        expires_at=datetime.datetime.utcnow() + datetime.timedelta(days=365),
    )
    db.add(invite)

    db.commit()
    db.refresh(user)

    return {
        "status": "created",
        "user": user.to_safe_dict(),
        "joining_code": joining_code,
        "custom_qr_limit": custom_qr_limit,
    }


def generate_org_joining_code(
    db: Session,
    org_id: str,
    invited_by_user_id: str,
    email: Optional[str] = None,
    role: str = "member",
    custom_qr_limit: int = 10,
    expires_in_days: int = 30,
) -> Dict[str, Any]:
    """Generate a clean, copyable joining code for users to register under this organization."""
    org = get_organization(db, org_id)
    if not org:
        raise ValueError("Organization not found.")

    clean_email = email.strip().lower() if email else f"open-{secrets.token_hex(4)}@invite"
    clean_prefix = re.sub(r"[^A-Za-z0-9]", "", org.name).upper()[:6] or "ORG"
    joining_code = f"{clean_prefix}-{secrets.token_hex(3).upper()}"

    expires_at = datetime.datetime.utcnow() + datetime.timedelta(days=expires_in_days)
    invite = OrganizationInvite(
        id=generate_invite_id(),
        organization_id=org.id,
        email=clean_email,
        invite_code=joining_code,
        role=role if role in ("admin", "member") else "member",
        custom_qr_limit=custom_qr_limit,
        invited_by_user_id=invited_by_user_id,
        status="pending",
        expires_at=expires_at,
    )
    db.add(invite)
    db.commit()
    db.refresh(invite)

    return {
        "id": invite.id,
        "joining_code": invite.invite_code,
        "email": email if email else None,
        "role": invite.role,
        "custom_qr_limit": invite.custom_qr_limit,
        "expires_at": invite.expires_at.isoformat(),
        "created_at": invite.created_at.isoformat(),
    }


def list_org_joining_codes(db: Session, org_id: str) -> List[Dict[str, Any]]:
    """List all pending joining codes created for this organization."""
    invites = (
        db.query(OrganizationInvite)
        .filter(
            OrganizationInvite.organization_id == org_id,
            OrganizationInvite.status == "pending",
        )
        .order_by(OrganizationInvite.created_at.desc())
        .all()
    )
    return [
        {
            "id": inv.id,
            "joining_code": inv.invite_code,
            "email": inv.email if "@invite" not in inv.email else None,
            "role": inv.role,
            "custom_qr_limit": inv.custom_qr_limit,
            "expires_at": inv.expires_at.isoformat() if inv.expires_at else "",
            "created_at": inv.created_at.isoformat() if inv.created_at else "",
        }
        for inv in invites
    ]


def revoke_joining_code(db: Session, org_id: str, invite_id: str) -> bool:
    """Revoke/delete an active joining code."""
    invite = (
        db.query(OrganizationInvite)
        .filter(
            OrganizationInvite.organization_id == org_id,
            OrganizationInvite.id == invite_id,
        )
        .first()
    )
    if invite:
        db.delete(invite)
        db.commit()
        return True
    return False


def get_all_org_qrs(db: Session, org_id: str, base_url: str = "") -> List[Dict[str, Any]]:
    """Retrieve all dynamic QRs created across the entire organization with user info."""
    qrs = (
        db.query(DynamicQR)
        .filter(DynamicQR.organization_id == org_id)
        .order_by(DynamicQR.created_at.desc())
        .all()
    )
    out = []
    # Cache user lookups
    user_cache = {}
    for qr in qrs:
        data = qr.to_dict(base_url)
        if qr.user_id:
            if qr.user_id not in user_cache:
                u = db.query(User).filter(User.id == qr.user_id).first()
                user_cache[qr.user_id] = {
                    "user_id": u.id,
                    "user_name": u.full_name or u.email.split("@")[0].capitalize(),
                    "user_email": u.email,
                } if u else {"user_id": qr.user_id, "user_name": "Unknown", "user_email": ""}
            data.update(user_cache[qr.user_id])
        out.append(data)
    return out
