"""Private bulk workspace API; preview never creates dynamic records."""
import json
import os
from fastapi import APIRouter, Depends, File, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session
from app.api.management_access import management_owner
from app.db.database import get_db
from app.db.bulk_models import BulkJob
from app.db.phase3_models import SavedTemplate
from app.services.project_store import owned, assert_artwork
from app.services.project_contracts import DesignSpec, DeliverySpec
from app.services.bulk_contracts import CSVTable, BulkSpec, MAX_CSV_BYTES, parse_csv, sample_csv, preview_rows
from app.services import bulk_jobs
from app.engine.content_registry import url_payload

router=APIRouter(prefix='/api/manage/bulk',tags=['Private bounded bulk workspace'])

class BulkInput(BaseModel):
    model_config=ConfigDict(extra='forbid')
    table:CSVTable
    content_type:str='url'
    mapping:dict[str,str]
    design:DesignSpec | None=None
    template_id:str | None=None
    delivery:DeliverySpec=Field(default_factory=DeliverySpec)
    format:str='png'
    width_mm:float=100

class BulkCreate(BulkInput):
    idempotency_key:str=Field(min_length=1,max_length=80)


def resolve_spec(req,db,owner,base_url):
    if bool(req.design)==bool(req.template_id):raise HTTPException(400,'Supply one shared design or one template_id.')
    design=req.design
    if req.template_id:design=DesignSpec.model_validate_json(owned(db,SavedTemplate,req.template_id,owner).appearance)
    assert_artwork(db,owner,design)
    try:
        public_url=url_payload(os.getenv('QRSTUDIO_PUBLIC_BASE_URL',base_url)).rstrip('/')
        return BulkSpec(table=req.table,content_type=req.content_type,mapping=req.mapping,design=design,
            delivery=req.delivery,format=req.format,width_mm=req.width_mm,public_base_url=public_url)
    except ValueError as exc:raise HTTPException(400,str(exc))

@router.get('/sample.csv')
def sample(content_type:str='url',owner:str=Depends(management_owner)):
    try:data=sample_csv(content_type)
    except ValueError as exc:raise HTTPException(400,str(exc))
    return Response(data,media_type='text/csv; charset=utf-8',headers={'Content-Disposition':'attachment; filename="qr-bulk-sample.csv"','Cache-Control':'private, no-store'})

@router.post('/parse')
async def parse(file:UploadFile=File(...),owner:str=Depends(management_owner)):
    data=await file.read(MAX_CSV_BYTES+1)
    try:return {'table':parse_csv(data).model_dump(),'limits':{'bytes':MAX_CSV_BYTES,'rows':50,'columns':32,'cell_bytes':8192}}
    except ValueError as exc:raise HTTPException(400,str(exc))

@router.post('/preview')
def preview(req:BulkInput,request:Request,owner:str=Depends(management_owner),db:Session=Depends(get_db)):
    return {'rows':preview_rows(resolve_spec(req,db,owner,str(request.base_url))),'creates_dynamic_records':False}

@router.post('/jobs')
def create(req:BulkCreate,request:Request,owner:str=Depends(management_owner),db:Session=Depends(get_db)):
    return bulk_jobs.create_job(db,owner,req.idempotency_key,resolve_spec(req,db,owner,str(request.base_url)))

@router.get('/jobs')
def list_jobs(owner:str=Depends(management_owner),db:Session=Depends(get_db)):
    return [bulk_jobs.job_view(db,job) for job in db.query(BulkJob).filter_by(owner=owner).order_by(BulkJob.created_at.desc())]

@router.get('/jobs/{id_}')
def get(id_:str,owner:str=Depends(management_owner),db:Session=Depends(get_db)):
    return bulk_jobs.job_view(db,owned(db,BulkJob,id_,owner))

@router.post('/jobs/{id_}/start')
def start(id_:str,owner:str=Depends(management_owner),db:Session=Depends(get_db)):
    return bulk_jobs.submit_job(db,owner,id_)

@router.post('/jobs/{id_}/retry')
def retry(id_:str,owner:str=Depends(management_owner),db:Session=Depends(get_db)):
    return bulk_jobs.submit_job(db,owner,id_,retry=True)

@router.post('/jobs/{id_}/cancel')
def cancel(id_:str,owner:str=Depends(management_owner),db:Session=Depends(get_db)):
    return bulk_jobs.cancel_job(db,owner,id_)

@router.get('/jobs/{id_}/download')
def download(id_:str,owner:str=Depends(management_owner),db:Session=Depends(get_db)):
    data=bulk_jobs.download_zip(db,owner,id_)
    return Response(data,media_type='application/zip',headers={'Content-Disposition':f'attachment; filename="qr-bulk-{id_}.zip"','Cache-Control':'private, no-store'})

@router.delete('/jobs/{id_}')
def delete(id_:str,owner:str=Depends(management_owner),db:Session=Depends(get_db)):
    return bulk_jobs.delete_job(db,owner,id_)
