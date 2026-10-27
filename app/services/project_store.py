"""Private project/template storage with immutable artwork and optimistic revisions."""
import copy
import hashlib
import io
import json
from threading import RLock
from uuid import uuid4
from PIL import Image
from sqlalchemy import delete, func, update
from fastapi import HTTPException
from app.db.phase3_models import Artwork, SavedProject, ProjectRevision, SavedTemplate
from app.engine.image_qr import prepare_image
from app.engine.content_registry import build_content_payload
from app.services.project_contracts import ProjectDocument, DesignSpec

WRITE_LOCK = RLock()
MAX_ARTWORK_BYTES = 128 * 1024 * 1024


def owned(db, model, id_, owner):
    record = db.query(model).filter(model.id == id_, model.owner == owner).first()
    if record is None: raise HTTPException(404, 'Private resource not found.')
    return record


def upload_artwork(db, owner, role, data):
    image, png = prepare_image(data)
    digest = hashlib.sha256(png).hexdigest()
    with WRITE_LOCK:
        existing = db.query(Artwork).filter_by(owner=owner, role=role, sha256=digest).first()
        if existing is not None: return artwork_metadata(existing)
        total = db.query(func.coalesce(func.sum(func.length(Artwork.png)), 0)).filter_by(owner=owner).scalar()
        if db.query(Artwork).filter_by(owner=owner).count() >= 32 or total + len(png) > MAX_ARTWORK_BYTES:
            raise HTTPException(409, 'Artwork quota reached: 32 assets / 128 MiB. Delete unused artwork first.')
        record = Artwork(id=uuid4().hex, owner=owner, role=role, sha256=digest, png=png, width=image.width, height=image.height)
        db.add(record); db.commit(); db.refresh(record)
        return artwork_metadata(record)


def artwork_metadata(record):
    return {'id': record.id, 'role': record.role, 'sha256': record.sha256, 'width': record.width,
            'height': record.height, 'bytes': len(record.png), 'media_type': 'image/png'}


def assert_artwork(db, owner, design):
    for role, id_ in design.artwork.model_dump().items():
        if id_:
            record = owned(db, Artwork, id_, owner)
            if record.role != role: raise HTTPException(400, f'{role} requires artwork uploaded for that role.')
            if role == 'center_logo' and design.settings.get('fit_mode') == 'crop' and max(record.width, record.height) > 16 * min(record.width, record.height):
                raise HTTPException(400, 'Center-logo crop supports artwork up to 16:1 aspect ratio. Crop the artwork first or use contain.')


def validate_document(db, owner, document):
    build_content_payload(document.content.type, document.content.data, dynamic=document.delivery.mode == 'dynamic')
    assert_artwork(db, owner, document.render)
    if len(document.model_dump_json().encode()) > 64_000: raise HTTPException(400, 'Project configuration exceeds 64 KiB.')


def project_view(record):
    document = json.loads(record.document)
    return {'id': record.id, 'title': record.title, 'revision': record.revision, 'document': document,
            'requires_regeneration': True, 'validation': None, 'trackable': document['delivery']['mode'] == 'dynamic' and bool(document['delivery']['dynamic_slug']),
            'created_at': record.created_at.isoformat(), 'updated_at': record.updated_at.isoformat()}


def save_project(db, owner, title, document):
    validate_document(db, owner, document)
    with WRITE_LOCK:
        if db.query(SavedProject).filter_by(owner=owner).count() >= 100: raise HTTPException(409, 'Project limit is 100.')
        record = SavedProject(id=uuid4().hex, owner=owner, title=title, revision=1, document=document.model_dump_json())
        db.add(record); db.flush()
        db.add(ProjectRevision(project_id=record.id, revision=1, document=record.document))
        db.commit(); db.refresh(record)
        return project_view(record)


def update_project(db, owner, id_, title, document, expected_revision):
    validate_document(db, owner, document)
    record = owned(db, SavedProject, id_, owner)
    encoded = document.model_dump_json()
    with WRITE_LOCK:
        affected = db.execute(update(SavedProject).where(SavedProject.id == id_, SavedProject.owner == owner,
            SavedProject.revision == expected_revision).values(title=title, document=encoded, revision=expected_revision+1))
        if affected.rowcount != 1: db.rollback(); raise HTTPException(409, 'Project changed. Reopen before updating.')
        db.add(ProjectRevision(project_id=id_, revision=expected_revision+1, document=encoded))
        db.commit(); db.refresh(record)
        return project_view(record)


def duplicate_project(db, owner, id_):
    record = owned(db, SavedProject, id_, owner)
    document = ProjectDocument.model_validate_json(record.document)
    # A duplicate must not silently share an editable tracking destination with its source.
    document.delivery.dynamic_slug = None
    return save_project(db, owner, (record.title[:110] + ' (copy)'), document)


def delete_project(db, owner, id_):
    owned(db, SavedProject, id_, owner)
    db.execute(delete(ProjectRevision).where(ProjectRevision.project_id == id_))
    db.execute(delete(SavedProject).where(SavedProject.id == id_, SavedProject.owner == owner)); db.commit()
    return {'deleted': id_, 'artwork_retained': True, 'dynamic_records_retained': True}


def template_view(record):
    return {'id': record.id, 'title': record.title, 'revision': record.revision, 'appearance': json.loads(record.appearance), 'schema_version': 1}


def save_template(db, owner, title, appearance, id_=None, expected_revision=None):
    assert_artwork(db, owner, appearance)
    encoded = appearance.model_dump_json()
    if id_ is None:
        if db.query(SavedTemplate).filter_by(owner=owner).count() >= 50: raise HTTPException(409, 'Template limit is 50.')
        record = SavedTemplate(id=uuid4().hex, owner=owner, title=title, revision=1, appearance=encoded)
        db.add(record)
    else:
        record = owned(db, SavedTemplate, id_, owner)
        affected = db.execute(update(SavedTemplate).where(SavedTemplate.id == id_, SavedTemplate.owner == owner,
            SavedTemplate.revision == expected_revision).values(title=title, appearance=encoded, revision=expected_revision+1))
        if affected.rowcount != 1: db.rollback(); raise HTTPException(409, 'Template changed. Reopen before updating.')
    db.commit(); db.refresh(record); return template_view(record)


def apply_template(document: ProjectDocument, appearance: DesignSpec):
    # Only this explicit appearance subtree is replaced. No content/delivery merge occurs.
    return document.model_copy(deep=True, update={'render': appearance.model_copy(deep=True)})


def artwork_images(db, owner, design):
    assert_artwork(db, owner, design)
    images = {}
    for role, id_ in design.artwork.model_dump().items():
        if id_:
            record = owned(db, Artwork, id_, owner)
            with Image.open(io.BytesIO(record.png)) as image: images[role] = image.convert('RGBA')
    return images


def delete_artwork(db, owner, id_):
    record = owned(db, Artwork, id_, owner)
    for project in db.query(SavedProject).filter_by(owner=owner):
        if id_ in json.loads(project.document)['render']['artwork'].values(): raise HTTPException(409, 'Artwork is referenced by a project; replace or delete that project first.')
    for revision in db.query(ProjectRevision).join(SavedProject, ProjectRevision.project_id == SavedProject.id).filter(SavedProject.owner == owner):
        if id_ in json.loads(revision.document)['render']['artwork'].values(): raise HTTPException(409, 'Artwork is referenced by project revision history; delete that project to release its history.')
    for template in db.query(SavedTemplate).filter_by(owner=owner):
        if id_ in json.loads(template.appearance)['artwork'].values(): raise HTTPException(409, 'Artwork is referenced by a template.')
    # Bulk registers a separate reference check when its tables/workstream are installed.
    from sqlalchemy import inspect
    if 'studio_bulk_jobs' in inspect(db.get_bind()).get_table_names():
        from app.db.bulk_models import BulkJob
        for job in db.query(BulkJob).filter_by(owner=owner):
            if id_ in json.loads(job.spec)['design']['artwork'].values(): raise HTTPException(409, 'Artwork is referenced by a bulk workspace.')
    db.delete(record); db.commit(); return {'deleted': id_}
