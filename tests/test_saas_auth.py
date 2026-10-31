"""Tests for SaaS User Authentication, Sessions, Quotas, and Dynamic QR association."""

import pytest
from app.db.database import SessionLocal, init_db
from app.db.saas_models import User, UserSession
from app.db.models import DynamicQR
from app.services.auth_service import (
    hash_password,
    verify_password,
    register_user,
    authenticate_user,
    create_user_session,
    revoke_user_session,
    get_user_by_session_token,
    get_user_by_api_key,
    regenerate_api_key,
    upgrade_user_plan,
    get_user_usage_stats,
    seed_demo_user,
    PLAN_QUOTAS,
)


@pytest.fixture(autouse=True)
def setup_db():
    init_db()
    db = SessionLocal()
    try:
        db.query(UserSession).delete()
        db.query(DynamicQR).delete()
        db.query(User).delete()
        db.commit()
    finally:
        db.close()
    yield


def test_password_hashing_and_verification():
    password = "SuperSecretPassword123!"
    hashed, salt = hash_password(password)

    assert hashed is not None
    assert len(hashed) == 64  # SHA256 hex digest
    assert salt is not None
    assert verify_password(password, hashed, salt) is True
    assert verify_password("WrongPassword!", hashed, salt) is False


def test_user_registration_and_login():
    db = SessionLocal()
    try:
        user, token = register_user(
            db=db,
            email="testuser@example.com",
            password="securePassword456",
            full_name="Alice Developer",
            plan_tier="free",
        )
        assert user.id.startswith("usr_")
        assert user.email == "testuser@example.com"
        assert user.full_name == "Alice Developer"
        assert user.plan_tier == "free"
        assert user.api_key.startswith("qr_live_")
        assert token is not None

        # Verify session lookup
        session_user = get_user_by_session_token(db, token)
        assert session_user is not None
        assert session_user.id == user.id

        # Duplicate email registration rejected
        with pytest.raises(ValueError, match="already exists"):
            register_user(db, "testuser@example.com", "anotherPass")

        # Login authentication
        auth_user, new_token = authenticate_user(db, "testuser@example.com", "securePassword456")
        assert auth_user is not None
        assert auth_user.id == user.id
        assert new_token is not None

        # Bad password rejects
        bad_auth = authenticate_user(db, "testuser@example.com", "wrongPassword")
        assert bad_auth is None

        # Session revocation
        assert revoke_user_session(db, token) is True
        assert get_user_by_session_token(db, token) is None
    finally:
        db.close()


def test_api_key_lookup_and_regeneration():
    db = SessionLocal()
    try:
        user, _ = register_user(db, "dev@example.com", "password123")
        old_key = user.api_key

        looked_up = get_user_by_api_key(db, old_key)
        assert looked_up is not None
        assert looked_up.id == user.id

        new_key = regenerate_api_key(db, user)
        assert new_key != old_key
        assert get_user_by_api_key(db, old_key) is None
        assert get_user_by_api_key(db, new_key).id == user.id
    finally:
        db.close()


def test_plan_upgrade_and_usage_stats():
    db = SessionLocal()
    try:
        user, _ = register_user(db, "founder@startup.io", "password123", plan_tier="free")

        stats = get_user_usage_stats(db, user)
        assert stats["plan_tier"] == "free"
        assert stats["dynamic_qrs_limit"] == 3
        assert stats["dynamic_qrs_count"] == 0
        assert stats["can_export_svg"] is False

        # Add 2 dynamic QRs for user
        qr1 = DynamicQR(slug="slug1", user_id=user.id, destination_url="https://a.com", tier="free")
        qr2 = DynamicQR(slug="slug2", user_id=user.id, destination_url="https://b.com", tier="free")
        db.add_all([qr1, qr2])
        db.commit()

        stats2 = get_user_usage_stats(db, user)
        assert stats2["dynamic_qrs_count"] == 2

        # Upgrade to pro
        upgraded = upgrade_user_plan(db, user, "pro")
        assert upgraded.plan_tier == "pro"

        stats_pro = get_user_usage_stats(db, upgraded)
        assert stats_pro["plan_tier"] == "pro"
        assert stats_pro["dynamic_qrs_limit"] == -1
        assert stats_pro["can_export_svg"] is True
        assert stats_pro["can_use_silhouette"] is True
    finally:
        db.close()


def test_seed_demo_user():
    db = SessionLocal()
    try:
        demo = seed_demo_user(db)
        assert demo.email == "demo@qrstudio.com"
        assert demo.plan_tier == "pro"
        assert verify_password("password123", demo.hashed_password, demo.salt) is True
    finally:
        db.close()
