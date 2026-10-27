"""Durable, bounded bulk workspaces and row outcomes, separate from the main wizard."""
from sqlalchemy import Column, String, Integer, Text, LargeBinary, DateTime, ForeignKey, UniqueConstraint
from app.db.database import Base
from app.db.phase3_models import now

class BulkJob(Base):
    __tablename__ = 'studio_bulk_jobs'
    id = Column(String(32), primary_key=True)
    owner = Column(String(64), nullable=False, index=True)
    client_key = Column(String(80), nullable=False)
    input_hash = Column(String(64), nullable=False)
    spec = Column(Text, nullable=False)
    state = Column(String(24), nullable=False, default='planned')
    worker = Column(String(32), nullable=True)
    created_at = Column(DateTime, nullable=False, default=now)
    updated_at = Column(DateTime, nullable=False, default=now, onupdate=now)
    __table_args__ = (UniqueConstraint('owner','client_key'),)

class BulkRow(Base):
    __tablename__ = 'studio_bulk_rows'
    job_id = Column(String(32), ForeignKey('studio_bulk_jobs.id',ondelete='CASCADE'), primary_key=True)
    row_number = Column(Integer, primary_key=True)
    content_type = Column(String(40), nullable=False)
    content_data = Column(Text, nullable=False)
    filename = Column(String(100), nullable=False)
    status = Column(String(24), nullable=False)
    attempts = Column(Integer, nullable=False, default=0)
    error = Column(Text, nullable=True)
    validation = Column(Text, nullable=True)
    output = Column(LargeBinary, nullable=True)
    dynamic_qr_id = Column(Integer, ForeignKey('dynamic_qrs.id',ondelete='SET NULL'), nullable=True)
    dynamic_slug = Column(String(20), nullable=True)
