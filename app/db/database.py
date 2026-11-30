"""Database connection and session management for QRStudio SaaS.

Local development uses SQLite with WAL mode. Deployments set DATABASE_URL to a
PostgreSQL DSN; the additive schema sync below runs on either backend.
"""

from __future__ import annotations

import os
from pathlib import Path
from sqlalchemy import create_engine, event, inspect
from sqlalchemy.orm import declarative_base, sessionmaker

# Database path (created at runtime so the container image ships no database)
DATA_DIR = Path(__file__).resolve().parents[2] / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
SQLITE_DB_PATH = DATA_DIR / "qrstudio.db"

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{SQLITE_DB_PATH}")
IS_SQLITE = DATABASE_URL.startswith("sqlite")

connect_args = {"check_same_thread": False} if IS_SQLITE else {}

engine_kwargs = {}
if not IS_SQLITE:
    # Managed Postgres closes idle connections and caps concurrency per instance.
    engine_kwargs = {
        "pool_size": int(os.getenv("DB_POOL_SIZE", "5")),
        "max_overflow": int(os.getenv("DB_MAX_OVERFLOW", "10")),
        "pool_recycle": int(os.getenv("DB_POOL_RECYCLE", "1800")),
    }

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
    **engine_kwargs,
)

# Enable WAL mode and foreign keys for SQLite
if IS_SQLITE:
    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# Columns added after the first release. ALTER TABLE is the portable way to
# update an existing database on both SQLite and PostgreSQL; fresh databases get
# these from create_all instead.
_LEGACY_COLUMNS = (
    ("dynamic_qrs", "content_type", "VARCHAR(30) DEFAULT 'url'", "VARCHAR(30) DEFAULT 'url'"),
    ("dynamic_qrs", "content_data", "TEXT", "TEXT"),
    ("dynamic_qrs", "user_id", "VARCHAR(32)", "VARCHAR(32)"),
    ("dynamic_qrs", "organization_id", "VARCHAR(32)", "VARCHAR(32)"),
    ("dynamic_qrs", "management_key_hash", "VARCHAR(64)", "VARCHAR(64)"),
    ("users", "is_verified", "BOOLEAN DEFAULT 1", "BOOLEAN DEFAULT TRUE"),
    ("users", "account_type", "VARCHAR(30) DEFAULT 'individual'", "VARCHAR(30) DEFAULT 'individual'"),
    ("users", "organization_id", "VARCHAR(32)", "VARCHAR(32)"),
    ("users", "org_role", "VARCHAR(30)", "VARCHAR(30)"),
    ("pending_registrations", "account_type", "VARCHAR(30) DEFAULT 'individual'", "VARCHAR(30) DEFAULT 'individual'"),
    ("pending_registrations", "organization_name", "VARCHAR(150)", "VARCHAR(150)"),
    ("pending_registrations", "invite_code", "VARCHAR(64)", "VARCHAR(64)"),
)


def _sync_legacy_columns() -> None:
    """Add post-release columns to an existing database, on either backend."""
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    with engine.begin() as conn:
        for table, column, sqlite_ddl, postgres_ddl in _LEGACY_COLUMNS:
            if table not in existing_tables:
                continue
            present = {row["name"] for row in inspector.get_columns(table)}
            if column in present:
                continue
            ddl = sqlite_ddl if IS_SQLITE else postgres_ddl
            conn.exec_driver_sql(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}")


def get_db():
    """FastAPI dependency to yield a database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def demo_seed_enabled() -> bool:
    """Demo credentials are a local convenience, never a deployment default.

    Explicit flag wins; otherwise seeding only happens for a local SQLite file.
    """
    flag = os.getenv("QRSTUDIO_ENABLE_DEMO_SEED", "").strip().lower()
    if flag in ("1", "true", "yes", "on"):
        return True
    if flag in ("0", "false", "no", "off"):
        return False
    return IS_SQLITE


def init_db():
    """Initialize database tables and ensure schema is up-to-date."""
    from app.db import models  # noqa: F401
    from app.db import saas_models  # noqa: F401
    Base.metadata.create_all(bind=engine)

    try:
        _sync_legacy_columns()
    except Exception as e:
        print(f"[DB Schema Check Notice]: {e}")

    # Seed default demo account for local testing only.
    if demo_seed_enabled():
        print(
            "[Demo Account Seed] QRSTUDIO_ENABLE_DEMO_SEED is active: creating "
            "demo@qrstudio.com with well-known credentials. Set "
            "QRSTUDIO_ENABLE_DEMO_SEED=false in any shared deployment."
        )
        from app.services.auth_service import seed_demo_user
        db = SessionLocal()
        try:
            seed_demo_user(db)
        except Exception as e:
            print(f"[Demo Account Seed Notice]: {e}")
        finally:
            db.close()
    else:
        print("[Demo Account Seed] Disabled: no demo account was created.")
