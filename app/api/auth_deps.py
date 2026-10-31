"""FastAPI dependencies for user authentication and authorization."""

from __future__ import annotations

from typing import Optional
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.saas_models import User
from app.services.auth_service import (
    get_user_by_session_token,
    get_user_by_api_key,
)


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    """Validate Bearer token or API key and return the authenticated User."""
    auth_header = request.headers.get("Authorization", "")
    api_key_header = request.headers.get("X-API-Key", "")

    # 1. Check Bearer Token
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        user = get_user_by_session_token(db, token)
        if user:
            return user

    # 2. Check X-API-Key
    if api_key_header:
        user = get_user_by_api_key(db, api_key_header.strip())
        if user:
            return user

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required. Please sign in or provide a valid API key.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_optional_user(
    request: Request,
    db: Session = Depends(get_db),
) -> Optional[User]:
    """Retrieve authenticated user if credentials are provided; return None otherwise."""
    auth_header = request.headers.get("Authorization", "")
    api_key_header = request.headers.get("X-API-Key", "")

    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        user = get_user_by_session_token(db, token)
        if user:
            return user

    if api_key_header:
        user = get_user_by_api_key(db, api_key_header.strip())
        if user:
            return user

    return None
