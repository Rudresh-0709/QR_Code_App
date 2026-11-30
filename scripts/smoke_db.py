"""Initialize and inspect the configured database without starting the API.

    DATABASE_URL=postgresql+psycopg://user:pass@host:5432/db python scripts/smoke_db.py

Exits non-zero when the schema cannot be created or a required table is missing.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import inspect  # noqa: E402

from app.db.database import DATABASE_URL, IS_SQLITE, engine, init_db  # noqa: E402

REQUIRED_TABLES = (
    "users",
    "user_sessions",
    "pending_registrations",
    "dynamic_qrs",
    "scan_events",
    "organizations",
    "organization_members",
    "studio_projects",
    "studio_templates",
    "studio_artwork",
    "studio_bulk_jobs",
    "studio_bulk_rows",
)


def main() -> int:
    backend = "sqlite" if IS_SQLITE else engine.dialect.name
    target = "local file" if IS_SQLITE else DATABASE_URL.split("@")[-1]
    print(f"backend: {backend}  target: {target}")

    init_db()
    from app.db.phase3_migrations import upgrade

    upgrade()

    present = set(inspect(engine).get_table_names())
    missing = [name for name in REQUIRED_TABLES if name not in present]
    print(f"tables: {len(present)} present")
    if missing:
        print("MISSING: " + ", ".join(missing))
        return 1

    for table in ("users", "dynamic_qrs"):
        columns = [column["name"] for column in inspect(engine).get_columns(table)]
        print(f"{table}: {', '.join(columns)}")
    print("schema OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
