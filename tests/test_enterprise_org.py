"""Tests for Enterprise Organizations, member management, per-user QR limits, and admin stats."""

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.db.database import get_db, Base, engine, SessionLocal
from app.db.saas_models import User, Organization, OrganizationMember

client = TestClient(app)


@pytest.fixture(scope="function", autouse=True)
def clean_db(monkeypatch):
    monkeypatch.setenv("QRSTUDIO_ENABLE_TEST_AUTH", "true")
    # Setup clean schema
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        from app.db.saas_models import UserSession, OrganizationInvite
        from app.db.models import DynamicQR
        db.query(UserSession).delete()
        db.query(DynamicQR).delete()
        db.query(OrganizationMember).delete()
        db.query(OrganizationInvite).delete()
        db.query(User).update({User.organization_id: None})
        db.query(Organization).delete()
        db.query(User).delete()
        db.commit()
    finally:
        db.close()
    yield


def test_individual_registration():
    """Verify standard individual user registration."""
    res = client.post("/api/auth/register-direct", json={
        "email": "individual_user@example.com",
        "password": "password123",
        "full_name": "Solo Dev",
        "account_type": "individual",
        "plan_tier": "free",
    })
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["user"]["account_type"] == "individual"
    assert data["user"]["organization_id"] is None
    assert data["usage"]["plan_tier"] == "free"
    assert data["usage"]["dynamic_qrs_limit"] == 3


def test_enterprise_registration_and_org_creation():
    """Verify enterprise registration creates organization, sets user as owner/admin."""
    res = client.post("/api/auth/register-direct", json={
        "email": "corp_admin@acmecorp.com",
        "password": "password123",
        "full_name": "Alice Admin",
        "account_type": "enterprise",
        "organization_name": "Acme Innovations",
    })
    assert res.status_code == 200, res.text
    data = res.json()
    token = data["token"]
    user = data["user"]

    assert user["account_type"] == "enterprise"
    assert user["org_role"] == "owner"
    assert user["organization_id"] is not None

    # Fetch current org
    org_res = client.get("/api/org/current", headers={"Authorization": f"Bearer {token}"})
    assert org_res.status_code == 200, org_res.text
    org_data = org_res.json()
    assert org_data["organization"]["name"] == "Acme Innovations"
    assert org_data["is_admin"] is True


def test_enterprise_admin_stats_and_member_management():
    """Test dashboard stats, adding members, setting custom limits, and checking individual QRs."""
    # 1. Register Org Admin
    admin_res = client.post("/api/auth/register-direct", json={
        "email": "chief@globex.com",
        "password": "password123",
        "full_name": "Hank Scorpio",
        "account_type": "enterprise",
        "organization_name": "Globex Corp",
    })
    assert admin_res.status_code == 200
    admin_token = admin_res.json()["token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 2. Check initial dashboard stats
    stats_res = client.get("/api/org/stats", headers=admin_headers)
    assert stats_res.status_code == 200, stats_res.text
    stats = stats_res.json()
    assert stats["total_members"] == 1
    assert stats["total_qrs_created"] == 0
    assert stats["total_qrs_left"] == 500  # Default 500 quota
    assert stats["total_scans"] == 0
    assert len(stats["members"]) == 1

    # 3. Register a member account
    member_res = client.post("/api/auth/register-direct", json={
        "email": "homer@globex.com",
        "password": "password123",
        "full_name": "Homer Simpson",
        "account_type": "individual",
    })
    assert member_res.status_code == 200
    member_user = member_res.json()["user"]
    member_token = member_res.json()["token"]
    member_headers = {"Authorization": f"Bearer {member_token}"}

    # 4. Enterprise Admin adds Homer to Globex Corp with custom QR limit of 2
    add_res = client.post("/api/org/members", headers=admin_headers, json={
        "email": "homer@globex.com",
        "role": "member",
        "custom_qr_limit": 2,
    })
    assert add_res.status_code == 200, add_res.text
    assert add_res.json()["status"] == "added"

    # 5. Verify stats updated
    stats_res2 = client.get("/api/org/stats", headers=admin_headers)
    stats2 = stats_res2.json()
    assert stats2["total_members"] == 2
    homer_member = next(m for m in stats2["members"] if m["email"] == "homer@globex.com")
    assert homer_member["custom_qr_limit"] == 2
    assert homer_member["qrs_created"] == 0
    assert homer_member["qrs_remaining"] == 2

    # 6. Homer creates QR #1
    qr1_res = client.post("/api/dynamic/create", headers=member_headers, json={
        "title": "Donut Specials",
        "destination_url": "https://example.com/donuts",
    })
    assert qr1_res.status_code == 200, qr1_res.text

    # 7. Homer creates QR #2
    qr2_res = client.post("/api/dynamic/create", headers=member_headers, json={
        "title": "Nuclear Safety Guide",
        "destination_url": "https://example.com/safety",
    })
    assert qr2_res.status_code == 200, qr2_res.text

    # 8. Homer attempts QR #3 -> Should be blocked because custom_qr_limit is 2!
    qr3_res = client.post("/api/dynamic/create", headers=member_headers, json={
        "title": "Moe's Tavern Menu",
        "destination_url": "https://example.com/moes",
    })
    assert qr3_res.status_code == 403
    assert "individual QR limit (2 QRs)" in qr3_res.json()["detail"]

    # 9. Admin checks QRs made by Homer
    homer_qrs_res = client.get(f"/api/org/members/{member_user['id']}/qrs", headers=admin_headers)
    assert homer_qrs_res.status_code == 200, homer_qrs_res.text
    homer_qrs = homer_qrs_res.json()
    assert homer_qrs["count"] == 2
    titles = [q["title"] for q in homer_qrs["qrs"]]
    assert "Donut Specials" in titles
    assert "Nuclear Safety Guide" in titles

    # 10. Admin increases Homer's limit to 5
    limit_res = client.patch(
        f"/api/org/members/{member_user['id']}/limit",
        headers=admin_headers,
        json={"limit": 5},
    )
    assert limit_res.status_code == 200, limit_res.text

    # 11. Now Homer creates QR #3 successfully!
    qr3_success_res = client.post("/api/dynamic/create", headers=member_headers, json={
        "title": "Moe's Tavern Menu",
        "destination_url": "https://example.com/moes",
    })
    assert qr3_success_res.status_code == 200, qr3_success_res.text

    # 12. Non-admin (Homer) cannot access admin stats
    unauthorized_res = client.get("/api/org/stats", headers=member_headers)
    assert unauthorized_res.status_code == 403


def test_enterprise_direct_user_creation_and_joining_codes():
    """Test enterprise admin directly creating user account, issuing joining codes, and tracking all QRs."""
    # 1. Register Enterprise Admin
    admin_res = client.post("/api/auth/register-direct", json={
        "email": "wayne@enterprises.com",
        "password": "password123",
        "full_name": "Bruce Wayne",
        "account_type": "enterprise",
        "organization_name": "Wayne Enterprises",
    })
    assert admin_res.status_code == 200
    admin_token = admin_res.json()["token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 2. Enterprise Admin directly creates a user account with credentials & limit 3
    create_user_res = client.post("/api/org/users/create", headers=admin_headers, json={
        "email": "lucius@enterprises.com",
        "password": "foxpassword123",
        "full_name": "Lucius Fox",
        "role": "member",
        "custom_qr_limit": 3,
    })
    assert create_user_res.status_code == 200, create_user_res.text
    create_data = create_user_res.json()
    assert create_data["status"] == "created"
    assert create_data["user"]["email"] == "lucius@enterprises.com"
    assert create_data["custom_qr_limit"] == 3
    assert "joining_code" in create_data

    # 3. Log in with the directly provisioned user
    lucius_login_res = client.post("/api/auth/login", json={
        "email": "lucius@enterprises.com",
        "password": "foxpassword123",
    })
    assert lucius_login_res.status_code == 200, lucius_login_res.text
    lucius_token = lucius_login_res.json()["token"]
    lucius_headers = {"Authorization": f"Bearer {lucius_token}"}

    # 4. Lucius creates a dynamic QR
    qr_res = client.post("/api/dynamic/create", headers=lucius_headers, json={
        "title": "Batmobile Schematics",
        "destination_url": "https://wayne-applied-sciences.com/batmobile",
    })
    assert qr_res.status_code == 200, qr_res.text

    # 5. Admin tracks all QRs across Wayne Enterprises
    all_qrs_res = client.get("/api/org/all-qrs", headers=admin_headers)
    assert all_qrs_res.status_code == 200, all_qrs_res.text
    all_qrs = all_qrs_res.json()
    assert all_qrs["count"] >= 1
    found_qr = next((q for q in all_qrs["qrs"] if q["title"] == "Batmobile Schematics"), None)
    assert found_qr is not None
    assert found_qr["user_email"] == "lucius@enterprises.com"
    assert found_qr["user_name"] == "Lucius Fox"

    # 6. Admin generates an open joining code
    code_res = client.post("/api/org/joining-codes", headers=admin_headers, json={
        "role": "member",
        "custom_qr_limit": 15,
        "expires_in_days": 14,
    })
    assert code_res.status_code == 200, code_res.text
    code_data = code_res.json()["joining_code"]
    code_id = code_data["id"]
    code_str = code_data["joining_code"]
    assert code_data["custom_qr_limit"] == 15

    # 7. List active joining codes
    list_codes_res = client.get("/api/org/joining-codes", headers=admin_headers)
    assert list_codes_res.status_code == 200
    codes_list = list_codes_res.json()["joining_codes"]
    assert any(c["id"] == code_id for c in codes_list)

    # 8. Another user joins using this joining code during registration
    join_res = client.post("/api/auth/register-direct", json={
        "email": "alfred@enterprises.com",
        "password": "password123",
        "full_name": "Alfred Pennyworth",
        "account_type": "enterprise",
        "invite_code": code_str,
    })
    assert join_res.status_code == 200, join_res.text
    alfred_user = join_res.json()["user"]
    assert alfred_user["account_type"] == "enterprise"

    # 9. Verify Alfred is now in Wayne Enterprises with limit 15
    stats_res = client.get("/api/org/stats", headers=admin_headers)
    assert stats_res.status_code == 200
    alfred_member = next((m for m in stats_res.json()["members"] if m["email"] == "alfred@enterprises.com"), None)
    assert alfred_member is not None
    assert alfred_member["custom_qr_limit"] == 15

    # 10. Generate another code and revoke it
    code_res2 = client.post("/api/org/joining-codes", headers=admin_headers, json={
        "role": "member",
        "custom_qr_limit": 5,
    })
    code2_id = code_res2.json()["joining_code"]["id"]

    revoke_res = client.delete(f"/api/org/joining-codes/{code2_id}", headers=admin_headers)
    assert revoke_res.status_code == 200, revoke_res.text

    # Verify code2 is no longer in active joining codes list
    list_codes_res2 = client.get("/api/org/joining-codes", headers=admin_headers)
    assert not any(c["id"] == code2_id for c in list_codes_res2.json()["joining_codes"])

