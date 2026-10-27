"""Private single-operator management. No management action uses public /q routes."""
import json
from contextlib import contextmanager
from typing import Literal
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session
from app.api.management_access import management_owner
from app.db.database import get_db
from app.db.models import DynamicQR
from app.db.phase3_models import Artwork, SavedProject, ProjectRevision, SavedTemplate
from app.services.project_contracts import ProjectWrite, ProjectUpdate, ProjectDocument, TemplateWrite, TemplateUpdate
from app.services import project_store as store
from app.services.render_design import generation_response
from app.engine.content_registry import build_content_payload
from app.engine.image_qr import MAX_UPLOAD_BYTES
router = APIRouter(prefix='/api/manage', tags=['Private project/template management'])

@contextmanager
def errors():
    try: yield
    except ValueError as exc: raise HTTPException(400, str(exc))

@router.post('/artwork')
async def upload(file: UploadFile = File(...), role: Literal['background','center_logo','silhouette_mask'] = Form(...),
                 owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    data = await file.read(MAX_UPLOAD_BYTES+1)
    with errors(): return store.upload_artwork(db, owner, role, data)

@router.get('/artwork')
def list_artwork(owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    return [store.artwork_metadata(row) for row in db.query(Artwork).filter_by(owner=owner).order_by(Artwork.created_at.desc())]

@router.get('/artwork/{id_}')
def download_artwork(id_: str, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    row = store.owned(db, Artwork, id_, owner)
    return Response(row.png, media_type='image/png', headers={'Cache-Control':'private, no-store'})

@router.delete('/artwork/{id_}')
def remove_artwork(id_: str, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    return store.delete_artwork(db, owner, id_)

@router.post('/projects')
def create_project(req: ProjectWrite, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    with errors(): return store.save_project(db, owner, req.title, req.document)

@router.get('/projects')
def list_projects(owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    return [{'id':row.id,'title':row.title,'revision':row.revision,'treatment':json.loads(row.document)['render']['treatment'],
             'updated_at':row.updated_at.isoformat()} for row in db.query(SavedProject).filter_by(owner=owner).order_by(SavedProject.updated_at.desc())]

@router.get('/projects/{id_}')
def reopen_project(id_: str, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    return store.project_view(store.owned(db, SavedProject, id_, owner))

@router.put('/projects/{id_}')
def update_project(id_: str, req: ProjectUpdate, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    with errors(): return store.update_project(db, owner, id_, req.title, req.document, req.expected_revision)

@router.post('/projects/{id_}/duplicate')
def duplicate_project(id_: str, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    return store.duplicate_project(db, owner, id_)

@router.delete('/projects/{id_}')
def delete_project(id_: str, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    return store.delete_project(db, owner, id_)

@router.get('/projects/{id_}/revisions')
def revisions(id_: str, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    store.owned(db, SavedProject, id_, owner)
    return [{'revision':row.revision,'document':json.loads(row.document),'requires_regeneration':True} for row in
        db.query(ProjectRevision).filter_by(project_id=id_).order_by(ProjectRevision.revision.desc())]

class PreviewRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    validation_level: Literal['none','quick','full'] = 'quick'
    expected_revision: int = Field(ge=1)

@router.post('/projects/{id_}/preview')
def preview(id_: str, req: PreviewRequest, request: Request, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    record = store.owned(db, SavedProject, id_, owner)
    if req.expected_revision != record.revision: raise HTTPException(409, 'Project changed. Reopen before rendering.')
    document = ProjectDocument.model_validate_json(record.document)
    with errors():
        payload = build_content_payload(document.content.type, document.content.data)
        if document.delivery.mode == 'dynamic':
            qr = db.query(DynamicQR).filter_by(slug=document.delivery.dynamic_slug).first() if document.delivery.dynamic_slug else None
            if qr is None or not qr.is_active: raise HTTPException(409, 'Explicitly save an active dynamic record before rendering this project.')
            if qr.destination_url != payload or qr.content_type != document.content.type:
                raise HTTPException(409, 'Dynamic destination differs from the project. Explicitly update the dynamic record first.')
            payload = str(request.base_url).rstrip('/') + '/q/' + qr.slug
        result = generation_response(payload, document.render, store.artwork_images(db, owner, document.render), req.validation_level)
        result.update(project_id=id_, revision=record.revision, trackable=document.delivery.mode == 'dynamic')
        return result

@router.post('/templates')
def create_template(req: TemplateWrite, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    return store.save_template(db, owner, req.title, req.appearance)

@router.get('/templates')
def list_templates(owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    return [store.template_view(row) for row in db.query(SavedTemplate).filter_by(owner=owner).order_by(SavedTemplate.updated_at.desc())]

@router.get('/templates/{id_}')
def get_template(id_: str, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    return store.template_view(store.owned(db, SavedTemplate, id_, owner))

@router.put('/templates/{id_}')
def update_template(id_: str, req: TemplateUpdate, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    return store.save_template(db, owner, req.title, req.appearance, id_, req.expected_revision)

@router.post('/templates/{id_}/duplicate')
def duplicate_template(id_: str, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    row = store.owned(db, SavedTemplate, id_, owner)
    from app.services.project_contracts import DesignSpec
    return store.save_template(db, owner, row.title[:110]+' (copy)', DesignSpec.model_validate_json(row.appearance))

@router.delete('/templates/{id_}')
def delete_template(id_: str, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    row = store.owned(db, SavedTemplate, id_, owner); db.delete(row); db.commit()
    return {'deleted':id_, 'artwork_retained':True}

class ApplyTemplateRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    template_id: str
    expected_revision: int = Field(ge=1)

@router.post('/projects/{id_}/apply-template')
def apply_template(id_: str, req: ApplyTemplateRequest, owner: str = Depends(management_owner), db: Session = Depends(get_db)):
    project = store.owned(db, SavedProject, id_, owner)
    template = store.owned(db, SavedTemplate, req.template_id, owner)
    from app.services.project_contracts import DesignSpec
    document = store.apply_template(ProjectDocument.model_validate_json(project.document), DesignSpec.model_validate_json(template.appearance))
    return store.update_project(db, owner, id_, project.title, document, req.expected_revision)
