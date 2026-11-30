"""Owner resolution for the private management API (projects, templates, bulk).

Private management is scoped to the authenticated user, so a signed-in browser
works in any deployment. A single-operator token and loopback access remain as
an additional local-administration path. Public /q scan routes never use this.
"""
from __future__ import annotations

import hmac
import ipaddress
import os
from typing import Optional
from urllib.parse import urlsplit
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app.api.auth_deps import get_optional_user
from app.db.database import get_db
from app.db.saas_models import User


def _operator_token_owner(request: Request) -> Optional[str]:
    """Single-operator token ownership, or None when the token is not configured."""
    configured = os.getenv("QRSTUDIO_MANAGEMENT_TOKEN", "").strip()
    if not configured:
        return None
    supplied = request.headers.get("authorization", "").strip()
    if not hmac.compare_digest(supplied, "Bearer " + configured):
        raise HTTPException(401, "Management authentication required.")
    return "local-operator"


def _loopback_owner(request: Request) -> str:
    try:
        local = ipaddress.ip_address(request.client.host).is_loopback if request.client else False
    except ValueError:
        local = False
    local_hosts = {"localhost", "127.0.0.1", "::1"}
    origin = request.headers.get("origin")
    forwarded = any(
        request.headers.get(name)
        for name in ("forwarded", "x-forwarded-for", "x-real-ip", "cf-connecting-ip")
    )
    if not local or forwarded or request.url.hostname not in local_hosts:
        raise HTTPException(403, "Untrusted management request.")
    if origin and urlsplit(origin).hostname not in local_hosts:
        raise HTTPException(403, "Untrusted management origin.")
    return "local-operator"


def management_owner(
    request: Request,
    response: Response = None,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_optional_user),
) -> str:
    """Return the owner key used to scope private resources.

    Order: authenticated user, then the configured operator token, then a
    loopback administrator. Anonymous remote callers are rejected.
    """
    if response is not None:
        response.headers["Cache-Control"] = "private, no-store"

    if isinstance(user, User):
        return user.id

    if os.getenv("QRSTUDIO_MANAGEMENT_TOKEN", "").strip():
        return _operator_token_owner(request)

    try:
        return _loopback_owner(request)
    except HTTPException as exc:
        raise HTTPException(401, "Sign in to manage your private projects and bulk workspaces.") from exc
