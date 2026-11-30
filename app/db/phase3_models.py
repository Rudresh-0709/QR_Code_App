"""Additive Phase 3 tables; legacy dynamic QR and scan-event schemas are unchanged."""
import datetime
from sqlalchemy import Column, String, Integer, Text, LargeBinary, DateTime, ForeignKey, UniqueConstraint
from app.db.database import Base

def now(): return datetime.datetime.now(datetime.timezone.utc)

class SchemaMigration(Base):
    __tablename__ = 'studio_schema_migrations'
    version = Column(Integer, primary_key=True)
    applied_at = Column(DateTime, default=now, nullable=False)

class Artwork(Base):
    __tablename__ = 'studio_artwork'
    id = Column(String(32), primary_key=True)
    owner = Column(String(64), index=True, nullable=False)
    role = Column(String(24), nullable=False)
    sha256 = Column(String(64), nullable=False)
    png = Column(LargeBinary, nullable=False)
    width = Column(Integer, nullable=False)
    height = Column(Integer, nullable=False)
    created_at = Column(DateTime, default=now, nullable=False)
    __table_args__ = (UniqueConstraint('owner', 'role', 'sha256'),)

class SavedProject(Base):
    __tablename__ = 'studio_projects'
    id = Column(String(32), primary_key=True)
    owner = Column(String(64), index=True, nullable=False)
    title = Column(String(120), nullable=False)
    revision = Column(Integer, default=1, nullable=False)
    document = Column(Text, nullable=False)
    created_at = Column(DateTime, default=now, nullable=False)
    updated_at = Column(DateTime, default=now, onupdate=now, nullable=False)

class ProjectRevision(Base):
    __tablename__ = 'studio_project_revisions'
    project_id = Column(String(32), ForeignKey('studio_projects.id', ondelete='CASCADE'), primary_key=True)
    revision = Column(Integer, primary_key=True)
    document = Column(Text, nullable=False)
    created_at = Column(DateTime, default=now, nullable=False)

class SavedTemplate(Base):
    __tablename__ = 'studio_templates'
    id = Column(String(32), primary_key=True)
    owner = Column(String(64), index=True, nullable=False)
    title = Column(String(120), nullable=False)
    revision = Column(Integer, default=1, nullable=False)
    appearance = Column(Text, nullable=False)
    created_at = Column(DateTime, default=now, nullable=False)
    updated_at = Column(DateTime, default=now, onupdate=now, nullable=False)
