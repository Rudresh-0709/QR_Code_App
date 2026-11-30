"""Idempotent additive migration entry point; accepts a temporary engine for tests."""
from sqlalchemy import insert, select
from app.db.phase3_models import Artwork, SavedProject, ProjectRevision, SavedTemplate, SchemaMigration

def upgrade(engine=None):
    if engine is None:
        from app.db.database import engine
    from app.db import models  # register legacy FK targets without changing legacy tables
    from app.db.bulk_models import BulkJob, BulkRow
    with engine.begin() as connection:
        for model in (SchemaMigration, Artwork, SavedProject, ProjectRevision, SavedTemplate, BulkJob, BulkRow):
            model.__table__.create(connection, checkfirst=True)
        if connection.execute(select(SchemaMigration.version).where(SchemaMigration.version == 1)).scalar() is None:
            connection.execute(insert(SchemaMigration).values(version=1))

        if connection.execute(select(SchemaMigration.version).where(SchemaMigration.version == 2)).scalar() is None:
            connection.execute(insert(SchemaMigration).values(version=2))
