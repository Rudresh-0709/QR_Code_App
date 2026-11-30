"""Durable single-process bulk jobs. One worker, two execution slots, bounded row/output budgets."""
from __future__ import annotations
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import hashlib
import io
import json
import time
from threading import BoundedSemaphore, RLock
from uuid import uuid4
import zipfile
from fastapi import HTTPException
from sqlalchemy import func, update, delete
from sqlalchemy.orm import defer
from app.db.database import SessionLocal
from app.db.models import DynamicQR
from app.db.bulk_models import BulkJob, BulkRow
from app.db.phase3_models import now
from app.services.bulk_contracts import BulkSpec, preview_rows
from app.services.project_store import owned, artwork_images, assert_artwork
from app.services.render_design import render_design
from app.engine.content_registry import build_content_payload
from app.engine.artifacts import Artifact, export_artifact
from app.engine.verify import verify_qr_image

MAX_OUTPUT_BYTES=32*1024*1024
MAX_ROW_BYTES=5*1024*1024
MAX_ATTEMPTS=3
MAX_JOB_SECONDS=180
TERMINAL={'completed','partial_failed','failed','cancelled','interrupted'}
RETRYABLE={'failed_render','failed_export','failed_limit','cancelled','interrupted','pending'}
_POOL=ThreadPoolExecutor(max_workers=1,thread_name_prefix='qr-bulk')
_SLOTS=BoundedSemaphore(2)
_LOCK=RLock()
_ACTIVE=set()


def job_view(db,job):
    records=db.query(BulkRow,func.length(BulkRow.output)).options(defer(BulkRow.output)).filter(BulkRow.job_id==job.id).order_by(BulkRow.row_number).all()
    rows=[row for row,size in records]
    counts=Counter(row.status for row in rows)
    finished=sum(value for key,value in counts.items() if key not in {'pending','processing'})
    return {'id':job.id,'state':job.state,'total':len(rows),'processed':finished,'progress':round(finished/max(1,len(rows)),4),
        'counts':dict(counts),'limits':{'rows':50,'attempts':MAX_ATTEMPTS,'job_seconds':MAX_JOB_SECONDS,'output_bytes':MAX_OUTPUT_BYTES},
        'rows':[{'row_number':row.row_number,'content_type':row.content_type,'filename':row.filename,'status':row.status,
                 'attempts':row.attempts,'error':row.error,'validation':json.loads(row.validation) if row.validation else None,
                 'dynamic_slug':row.dynamic_slug,'trackable':bool(row.dynamic_slug),'bytes':size or 0} for row,size in records]}


def create_job(db,owner,client_key,spec:BulkSpec):
    encoded=spec.model_dump_json()
    digest=hashlib.sha256(encoded.encode()).hexdigest()
    with _LOCK:
        existing=db.query(BulkJob).filter_by(owner=owner,client_key=client_key).first()
        if existing:
            if existing.input_hash!=digest:raise HTTPException(409,'This idempotency key belongs to different input. Use a new key for a new workspace.')
            return job_view(db,existing)
        if db.query(BulkJob).filter_by(owner=owner).count()>=10:raise HTTPException(409,'Bulk workspace limit is 10. Delete finished workspaces first.')
        assert_artwork(db,owner,spec.design)
        rows=preview_rows(spec)
        job=BulkJob(id=uuid4().hex,owner=owner,client_key=client_key,input_hash=digest,spec=encoded,state='planned')
        db.add(job);db.flush()
        for item in rows:
            db.add(BulkRow(job_id=job.id,row_number=item['row_number'],content_type=item['content_type'],
                content_data=json.dumps(item['data'],ensure_ascii=False),filename=item['filename'],
                status='pending' if item['valid'] else 'failed_validation',error=None if item['valid'] else json.dumps(item['field_errors'])))
        db.commit();db.refresh(job);return job_view(db,job)


def reserve_dynamic(db,job,row,spec):
    if row.dynamic_qr_id:
        record=db.get(DynamicQR,row.dynamic_qr_id)
        if record is None or not record.is_active:raise ValueError('Existing dynamic record is unavailable/disabled. It will not be silently replaced.')
        intended=build_content_payload(row.content_type,json.loads(row.content_data),dynamic=True)
        if record.destination_url!=intended or record.content_type!=row.content_type:
            raise ValueError('Dynamic destination was edited outside this workspace. Retry cannot overwrite or silently reuse that changed destination.')
        return record
    if row.dynamic_slug:raise ValueError('Previously bound dynamic record was deleted. A retry cannot silently replace it.')
    slug='b'+hashlib.sha256(f'{job.id}:{row.row_number}'.encode()).hexdigest()[:17]
    with _LOCK:
        if db.query(DynamicQR).filter_by(slug=slug).first():raise ValueError('Dynamic slug collision; no unrelated record was reused.')
        data=json.loads(row.content_data)
        record=DynamicQR(slug=slug,title=f'Bulk {job.id[:8]} row {row.row_number}',content_type=row.content_type,
            content_data=row.content_data,destination_url=build_content_payload(row.content_type,data,dynamic=True),tier=spec.delivery.tier,
            is_active=True,total_scans=0)
        db.add(record);db.flush();row.dynamic_qr_id=record.id;row.dynamic_slug=record.slug
        db.commit();db.refresh(record)
        return record


def _stop_pending(db,job,status,error):
    db.execute(update(BulkRow).where(BulkRow.job_id==job.id,BulkRow.status.in_(['pending','processing'])).values(status=status,error=error))
    db.commit()


def run_job(job_id,session_factory=SessionLocal):
    """Synchronous worker entry is also used directly with temporary databases in tests."""
    started=time.monotonic();worker=uuid4().hex
    with session_factory() as db:
        # Atomic claim prevents two workers from processing the same workspace.
        claim=db.execute(update(BulkJob).where(BulkJob.id==job_id,BulkJob.state.in_(['planned','queued'])).values(state='running',worker=worker))
        if claim.rowcount!=1:
            db.rollback();job=db.get(BulkJob,job_id)
            if job is not None and job.state=='cancel_requested' and job.worker is None:
                _stop_pending(db,job,'cancelled','Cancelled while queued.');job.state='cancelled';db.commit()
            return
        db.commit();job=db.get(BulkJob,job_id);spec=BulkSpec.model_validate_json(job.spec)
        try:
            images=artwork_images(db,job.owner,spec.design)
            numbers=[r.row_number for r in db.query(BulkRow).filter_by(job_id=job_id,status='pending').order_by(BulkRow.row_number)]
            for number in numbers:
                db.refresh(job)
                if job.state=='cancel_requested':
                    _stop_pending(db,job,'cancelled','Cancelled before this row could complete.');job.state='cancelled';db.commit();return
                if time.monotonic()-started>MAX_JOB_SECONDS:
                    _stop_pending(db,job,'failed_limit','180-second execution budget exhausted. Retry remaining rows explicitly.');break
                row=db.get(BulkRow,(job_id,number))
                if row.attempts>=MAX_ATTEMPTS:row.status='failed_limit';row.error='Maximum three attempts reached.';db.commit();continue
                row.status='processing';row.attempts+=1;row.error=None;db.commit()
                stage='failed_render'
                try:
                    payload=build_content_payload(row.content_type,json.loads(row.content_data),dynamic=spec.delivery.mode=='dynamic')
                    if spec.delivery.mode=='dynamic':
                        record=reserve_dynamic(db,job,row,spec)
                        payload=spec.public_base_url.rstrip('/')+'/q/'+record.slug
                    image,svg,report=render_design(payload,spec.design,images,check='none')
                    buffer=io.BytesIO();image.save(buffer,format='PNG')
                    artifact=Artifact(buffer.getvalue(),svg,payload,report,'bulk-row',time.monotonic())
                    stage='failed_export'
                    output,mime,raster=export_artifact(artifact,spec.format,spec.width_mm)
                    validation=verify_qr_image(raster,payload,test_robustness=True).to_dict()
                    validation.pop('decoded_text',None)
                    row.validation=json.dumps(validation)
                    if not validation['scannable']:raise ValueError('Final exported composition did not decode the intended payload. Increase contrast/size or change design.')
                    stored=db.query(func.coalesce(func.sum(func.length(BulkRow.output)),0)).filter_by(job_id=job_id).scalar()
                    if len(output)>MAX_ROW_BYTES or stored+len(output)>MAX_OUTPUT_BYTES:
                        stage='failed_limit'
                        raise ValueError('Output budget exceeded: 5 MiB per row / 32 MiB per workspace. Reduce resolution or choose a raster format.')
                    db.refresh(job)
                    if job.state=='cancel_requested':row.status='cancelled';row.error='Cancelled during rendering. No file was committed.'
                    else:row.output=output;row.status='completed'
                    db.commit()
                except Exception as exc:
                    db.rollback();row=db.get(BulkRow,(job_id,number));row.status=stage;row.error=str(exc)[:1000]
                    # Preserve measured failures even though the row transaction was rolled back.
                    if 'validation' in locals():row.validation=json.dumps(validation)
                    db.commit()
                finally:
                    if 'validation' in locals():del validation
            db.refresh(job)
            if job.state=='cancel_requested':
                _stop_pending(db,job,'cancelled','Cancelled before processing.');job.state='cancelled'
            else:
                statuses=[r.status for r in db.query(BulkRow).filter_by(job_id=job_id)]
                job.state='completed' if all(s=='completed' for s in statuses) else 'partial_failed' if 'completed' in statuses else 'failed'
            db.commit()
        except Exception as exc:
            db.rollback();job=db.get(BulkJob,job_id)
            _stop_pending(db,job,'failed_render',str(exc)[:1000]);job.state='failed';db.commit()


def submit_job(db,owner,id_,retry=False):
    job=owned(db,BulkJob,id_,owner)
    with _LOCK:
        if id_ in _ACTIVE:return job_view(db,job)
        if retry:
            if job.state not in TERMINAL:raise HTTPException(409,'Only finished/cancelled/interrupted workspaces can be retried.')
            eligible=db.query(BulkRow).filter(BulkRow.job_id==id_,BulkRow.status.in_(RETRYABLE),BulkRow.attempts<MAX_ATTEMPTS).all()
            if not eligible:raise HTTPException(409,'No retryable rows. Invalid CSV rows need a corrected new workspace.')
        elif job.state!='planned':raise HTTPException(409,'Use retry for a finished workspace.')
        if not _SLOTS.acquire(blocking=False):raise HTTPException(429,'Bulk execution queue is full (one worker, two slots). Try again later.')
        try:
            if retry:
                for row in eligible:row.status='pending';row.error=None;row.validation=None;row.output=None
            job.state='queued';job.worker=None;db.commit();_ACTIVE.add(id_)
            def work():
                try:run_job(id_)
                finally:
                    with _LOCK:_ACTIVE.discard(id_)
                    _SLOTS.release()
            _POOL.submit(work)
        except Exception:
            _ACTIVE.discard(id_);_SLOTS.release();raise
    return job_view(db,job)


def cancel_job(db,owner,id_):
    job=owned(db,BulkJob,id_,owner)
    if job.state in TERMINAL:return job_view(db,job)
    if job.state=='planned':
        _stop_pending(db,job,'cancelled','Cancelled before execution.');job.state='cancelled'
    else:job.state='cancel_requested'
    db.commit();return job_view(db,job)


def recover_jobs(db):
    # Called once on single-process app startup after additive migrations.
    for job in db.query(BulkJob).filter(BulkJob.state.in_(['queued','running','cancel_requested'])):
        db.execute(update(BulkRow).where(BulkRow.job_id==job.id,BulkRow.status.in_(['pending','processing'])).values(status='interrupted',error='Server restarted; retry explicitly.'))
        job.state='interrupted';job.worker=None
    db.commit()


def download_zip(db,owner,id_):
    job=owned(db,BulkJob,id_,owner)
    if job.state not in TERMINAL:raise HTTPException(409,'Wait for completion or cancellation before downloading.')
    manifest={'schema_version':1,'job':job_view(db,job)}
    buffer=io.BytesIO()
    with zipfile.ZipFile(buffer,'w',compression=zipfile.ZIP_DEFLATED) as archive:
        for row in db.query(BulkRow).filter_by(job_id=id_).order_by(BulkRow.row_number):
            if row.status=='completed' and row.output:archive.writestr(row.filename,row.output)
        archive.writestr('manifest.json',json.dumps(manifest,ensure_ascii=False,indent=2))
    return buffer.getvalue()


def delete_job(db,owner,id_):
    job=owned(db,BulkJob,id_,owner)
    if job.state not in TERMINAL and job.state!='planned':raise HTTPException(409,'Cancel and wait for the running job before deleting it.')
    db.execute(delete(BulkRow).where(BulkRow.job_id==id_));db.delete(job);db.commit()
    return {'deleted':id_,'dynamic_records_retained':True}
