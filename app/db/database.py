"""Database connection and session management for QRStudio SaaS.

Uses SQLite locally with WAL mode and connection pooling,
ready to switch to PostgreSQL via DATABASE_URL environment variable.
"""

from __future__ import annotations

import os
from pathlib import Path
from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker

# Database path
DATA_DIR = Path(__file__).resolve().parents[2] / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
SQLITE_DB_PATH = DATA_DIR / "qrstudio.db"

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{SQLITE_DB_PATH}")

# Connect args for SQLite
connect_args = {}
if DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
)

# Enable WAL mode and foreign keys for SQLite
if DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """FastAPI dependency to yield a database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Initialize database tables and ensure schema is up-to-date."""
    from app.db import models  # noqa: F401
    from app.db import saas_models  # noqa: F401
    Base.metadata.create_all(bind=engine)

    if DATABASE_URL.startswith("sqlite"):
        with engine.connect() as conn:
            try:
                res = conn.exec_driver_sql("PRAGMA table_info(dynamic_qrs)").fetchall()
                col_names = [r[1] for r in res]
                if "content_type" not in col_names:
                    conn.exec_driver_sql("ALTER TABLE dynamic_qrs ADD COLUMN content_type VARCHAR(30) DEFAULT 'url'")
                if "content_data" not in col_names:
                    conn.exec_driver_sql("ALTER TABLE dynamic_qrs ADD COLUMN content_data TEXT")
                if "user_id" not in col_names:
                    conn.exec_driver_sql("ALTER TABLE dynamic_qrs ADD COLUMN user_id VARCHAR(32) REFERENCES users(id)")

                user_res = conn.exec_driver_sql("PRAGMA table_info(users)").fetchall()
                user_cols = [r[1] for r in user_res]
                if "is_verified" not in user_cols:
                    conn.exec_driver_sql("ALTER TABLE users ADD COLUMN is_verified BOOLEAN DEFAULT 1")
                conn.commit()
            except Exception as e:
                print(f"[DB Schema Check Notice]: {e}")

    # Seed default demo account for testing
    from app.services.auth_service import seed_demo_user
    db = SessionLocal()
    try:
        seed_demo_user(db)
    except Exception as e:
        print(f"[Demo Account Seed Notice]: {e}")
    finally:
        db.close()
