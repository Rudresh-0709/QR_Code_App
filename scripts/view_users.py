"""CLI utility to view registered users, pending registrations, and their QR codes."""

from __future__ import annotations
import sys
from pathlib import Path

# Ensure app is in Python path
ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR))

from app.db.database import SessionLocal, init_db
from app.db.saas_models import User, PendingRegistration
from app.db.models import DynamicQR


def main():
    init_db()
    db = SessionLocal()
    try:
        users = db.query(User).order_by(User.created_at.desc()).all()
        pendings = db.query(PendingRegistration).order_by(PendingRegistration.created_at.desc()).all()
        qrs = db.query(DynamicQR).all()

        print("\n" + "=" * 80)
        print(" QRSTUDIO DATABASE - REGISTERED USERS & CAMPAIGNS")
        print("=" * 80)

        print(f"\n[Registered Users: {len(users)}]")
        if not users:
            print("  (No registered users yet)")
        else:
            header = f"{'User ID':<22} | {'Email':<30} | {'Plan':<10} | {'Verified':<8} | {'Created At'}"
            print(header)
            print("-" * len(header))
            for u in users:
                created = u.created_at.strftime("%Y-%m-%d %H:%M") if u.created_at else "N/A"
                verified = "Yes" if getattr(u, 'is_verified', True) else "No"
                print(f"{u.id:<22} | {u.email:<30} | {u.plan_tier:<10} | {verified:<8} | {created}")

        print(f"\n[Pending Email Verifications: {len(pendings)}]")
        if not pendings:
            print("  (No pending verifications)")
        else:
            for p in pendings:
                exp = p.expires_at.strftime("%Y-%m-%d %H:%M") if p.expires_at else "N/A"
                print(f"  - Email: {p.email} (Expires: {exp}) | Token: {p.token}")

        print(f"\n[Dynamic QR Codes in Database: {len(qrs)}]")
        if not qrs:
            print("  (No dynamic QRs created yet)")
        else:
            header_qr = f"{'Slug':<15} | {'Title':<25} | {'Destination URL':<30} | {'Scans':<6} | {'Owner ID'}"
            print(header_qr)
            print("-" * len(header_qr))
            for q in qrs:
                owner = q.user_id if q.user_id else "Public/Unassigned"
                dest = (q.destination_url[:27] + "...") if len(q.destination_url) > 30 else q.destination_url
                title = (q.title[:22] + "...") if len(q.title) > 25 else q.title
                print(f"{q.slug:<15} | {title:<25} | {dest:<30} | {q.total_scans:<6} | {owner}")

        print("\n" + "=" * 80 + "\n")
    finally:
        db.close()


if __name__ == "__main__":
    main()
