"""Tests for Email Verification flow and Local Database Registration."""

import pytest
from starlette.requests import Request
from fastapi import HTTPException
from app.db.database import SessionLocal, init_db
from app.db.saas_models import User, UserSession, PendingRegistration
from app.services.auth_service import (
    initiate_registration,
    complete_email_verification,
    get_pending_registration_by_email,
    get_user_by_email,
    resend_verification,
)
from app.services.email_service import get_latest_dev_email
from app.api.auth_routes import (
    register,
    login,
    verify_token,
    verify_redirect,
    resend_verification_endpoint,
    RegisterRequest,
    LoginRequest,
    VerifyTokenRequest,
    ResendVerificationRequest,
    get_frontend_base_url,
    get_latest_email,
    register_direct,
)


def make_dummy_request(origin="http://localhost:5173"):
    return Request({
        "type": "http",
        "scheme": "http",
        "server": ("localhost", 5173),
        "path": "/api/auth",
        "query_string": b"",
        "headers": [(b"origin", origin.encode("utf-8")), (b"host", b"localhost:5173")],
        "client": ("127.0.0.1", 1234),
    })


def test_sensitive_test_endpoints_disabled_and_origin_ignored(monkeypatch):
    monkeypatch.delenv('QRSTUDIO_ENABLE_TEST_AUTH', raising=False)
    monkeypatch.setenv('FRONTEND_URL', 'https://studio.example')
    assert get_frontend_base_url(make_dummy_request('https://attacker.example')) == 'https://studio.example'
    with pytest.raises(HTTPException) as exc:
        register_direct(RegisterRequest(email='test@example.com', password='password'), db=None)
    assert exc.value.status_code == 404
    with pytest.raises(HTTPException) as exc:
        get_latest_email('test@example.com')
    assert exc.value.status_code == 404


@pytest.fixture(autouse=True)
def clean_db():
    init_db()
    db = SessionLocal()
    try:
        from app.db.saas_models import OrganizationMember, OrganizationInvite, Organization
        db.query(UserSession).delete()
        db.query(PendingRegistration).delete()
        db.query(OrganizationMember).delete()
        db.query(OrganizationInvite).delete()
        db.query(User).update({User.organization_id: None})
        db.query(Organization).delete()
        db.query(User).delete()
        db.commit()
    finally:
        db.close()
    yield


def test_initiate_registration_and_email_dispatch():
    db = SessionLocal()
    try:
        email = "bob.builder@example.com"
        pending, v_url = initiate_registration(
            db=db,
            email=email,
            password="SecurePassword999!",
            full_name="Bob Builder",
            plan_tier="pro",
        )

        assert pending.email == email
        assert pending.token is not None
        assert "verify?token=" in v_url

        # Crucial check: User should NOT exist in users table yet!
        registered_user = get_user_by_email(db, email)
        assert registered_user is None

        # Pending record must exist
        pending_check = get_pending_registration_by_email(db, email)
        assert pending_check is not None
        assert pending_check.token == pending.token

        # Check simulated email dispatch
        email_record = get_latest_dev_email(email)
        assert email_record is not None
        assert email_record["to"] == email
        assert "Confirm Your Email Address" in email_record["html_preview"]
    finally:
        db.close()


def test_complete_verification_registers_user():
    db = SessionLocal()
    try:
        email = "alice.wonder@example.com"
        pending, _ = initiate_registration(
            db=db,
            email=email,
            password="SecretAlicePassword123!",
            full_name="Alice Wonderland",
            plan_tier="free",
        )

        token = pending.token

        # Complete email verification
        user, session_token = complete_email_verification(db, token)

        assert user is not None
        assert user.email == email
        assert user.full_name == "Alice Wonderland"
        assert user.plan_tier == "free"
        assert user.is_verified is True
        assert session_token is not None

        # User is now officially registered in users table!
        db_user = get_user_by_email(db, email)
        assert db_user is not None
        assert db_user.id == user.id

        # Pending registration must be cleaned up
        assert get_pending_registration_by_email(db, email) is None

        # Re-using the same token should fail
        with pytest.raises(ValueError, match="Invalid verification link"):
            complete_email_verification(db, token)
    finally:
        db.close()


def test_api_registration_and_verification_endpoints():
    db = SessionLocal()
    try:
        req = make_dummy_request()
        email = "charlie.brown@example.com"
        pwd = "CharliePassword456!"

        # 1. Post to register
        reg_data = register(
            req=RegisterRequest(
                email=email,
                password=pwd,
                full_name="Charlie Brown",
                plan_tier="pro",
            ),
            request=req,
            db=db,
        )
        assert reg_data["status"] == "pending_verification"
        assert reg_data["email"] == email
        assert "preview_verification_url" not in reg_data
        resend_data = resend_verification_endpoint(ResendVerificationRequest(email=email), request=req, db=db)
        assert "preview_verification_url" not in resend_data

        # 2. Trying to log in before verification must raise 403 Forbidden
        with pytest.raises(HTTPException) as exc_info:
            login(LoginRequest(email=email, password=pwd), db=db)
        assert exc_info.value.status_code == 403
        assert "not been verified" in exc_info.value.detail

        # 3. Extract token from latest email
        email_entry = get_latest_dev_email(email)
        assert email_entry is not None
        v_url = email_entry["verification_url"]
        token = v_url.split("token=")[-1]

        # 4. Verify token
        v_res = verify_token(VerifyTokenRequest(token=token), db=db)
        assert v_res["status"] == "verified"
        assert v_res["user"]["email"] == email
        assert v_res["token"] is not None

        # 5. Now logging in succeeds!
        login_res = login(LoginRequest(email=email, password=pwd), db=db)
        assert login_res["user"]["email"] == email
        assert login_res["token"] is not None
    finally:
        db.close()


def test_api_verify_redirect_endpoint():
    db = SessionLocal()
    try:
        req = make_dummy_request()
        email = "diana.prince@example.com"
        pwd = "DianaPassword789!"

        register(
            req=RegisterRequest(
                email=email,
                password=pwd,
                full_name="Diana Prince",
            ),
            request=req,
            db=db,
        )

        email_entry = get_latest_dev_email(email)
        token = email_entry["verification_url"].split("token=")[-1]

        # Call verify_redirect
        response = verify_redirect(token=token, request=req, db=db)
        assert response.status_code == 303
        location = response.headers["location"]
        assert "verify?status=success" in location
        assert "token=" not in location

        # Now test invalid token redirect
        bad_response = verify_redirect(token="non-existent-token", request=req, db=db)
        assert bad_response.status_code == 303
        bad_location = bad_response.headers["location"]
        assert "verify?status=error" in bad_location
    finally:
        db.close()
