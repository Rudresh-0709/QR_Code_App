import io
import json
import zipfile
from uuid import uuid4
import pytest
from fastapi import HTTPException
from app.db.database import init_db,SessionLocal
from app.db.phase3_migrations import upgrade
from app.db.bulk_models import BulkJob,BulkRow
from app.db.models import DynamicQR
from app.services.bulk_contracts import parse_csv,CSVTable,BulkSpec,preview_rows,sample_csv
from app.services.project_contracts import DesignSpec
from app.services import bulk_jobs

@pytest.fixture
def db():
    init_db();upgrade()
    with SessionLocal() as session:yield session

def spec(rows=None,dynamic=False):
    return BulkSpec(table=CSVTable(headers=['url','filename'],rows=rows or [['https://example.com','sample']]),
        mapping={'url':'url','__filename':'filename'},design=DesignSpec(treatment='classic_styled',settings={'output_resolution':600}),
        delivery={'mode':'dynamic' if dynamic else 'static'},public_base_url='https://qr.example')

def create(db,value):return bulk_jobs.create_job(db,'bulk-owner',uuid4().hex,value)


def test_csv_bounds_mapping_unicode_and_no_silent_skips():
    table=parse_csv(b'\xef\xbb\xbfurl,filename\r\nhttps://example.com,Same\r\njavascript:alert(1),Same\r\n\r\n')
    value=spec(table.rows);result=preview_rows(value)
    assert len(result)==3 and result[0]['valid'] and not result[1]['valid'] and not result[2]['valid']
    assert result[0]['filename']!=result[1]['filename']
    assert all('/' not in row['filename'] and '\\' not in row['filename'] for row in preview_rows(spec([['https://example.com','../../CON']])) )
    for data in (b'',b'url,url\na,b',b'url\n'+b'x\n'*51,b'url\n"unterminated',b'url\n\xff'):
        with pytest.raises(ValueError):parse_csv(data)
    from app.engine.content_registry import REGISTRY
    for content_type in REGISTRY:
        example=parse_csv(sample_csv(content_type))
        value=BulkSpec(table=example,content_type=content_type,mapping={h:h for h in example.headers if h!='filename'},design=DesignSpec())
        assert preview_rows(value)[0]['valid'], content_type
    with pytest.raises(ValueError):BulkSpec.model_validate({**spec().model_dump(),'mapping':{'url':'absent'}})


def test_mixed_rows_real_outputs_and_manifest(db):
    value=spec([['https://example.com/one','same'],['javascript:bad','same'],['https://example.com/two','same']])
    planned=create(db,value);assert planned['counts']=={'pending':2,'failed_validation':1}
    bulk_jobs.run_job(planned['id'])
    db.expire_all();job=bulk_jobs.job_view(db,db.get(BulkJob,planned['id']))
    assert job['state']=='partial_failed' and job['counts']['completed']==2 and job['processed']==3
    assert all(not row['trackable'] for row in job['rows'])
    with zipfile.ZipFile(io.BytesIO(bulk_jobs.download_zip(db,'bulk-owner',job['id']))) as archive:
        manifest=json.loads(archive.read('manifest.json'))
        assert len(manifest['job']['rows'])==3 and len(archive.namelist())==3
        assert archive.read('0001-same.png').startswith(b'\x89PNG')
        assert archive.read('0003-same.png').startswith(b'\x89PNG')
        assert 'destination_url' not in archive.read('manifest.json').decode()


def test_idempotent_workspace_and_dynamic_retry_without_duplicate(db,monkeypatch):
    value=spec(dynamic=True);key=uuid4().hex
    planned=bulk_jobs.create_job(db,'bulk-owner',key,value)
    assert bulk_jobs.create_job(db,'bulk-owner',key,value)['id']==planned['id']
    with pytest.raises(HTTPException):bulk_jobs.create_job(db,'bulk-owner',key,spec([['https://changed.example','other']],True))
    original=bulk_jobs.export_artifact;calls=0
    def fail_once(*args,**kwargs):
        nonlocal calls;calls+=1
        if calls==1:raise RuntimeError('Transient export failure')
        return original(*args,**kwargs)
    monkeypatch.setattr(bulk_jobs,'export_artifact',fail_once)
    bulk_jobs.run_job(planned['id']);db.expire_all()
    row=db.get(BulkRow,(planned['id'],1));slug=row.dynamic_slug
    assert row.status=='failed_export' and slug and row.attempts==1
    assert db.query(DynamicQR).filter_by(slug=slug).count()==1
    monkeypatch.setattr(bulk_jobs._POOL,'submit',lambda function:function())
    bulk_jobs.submit_job(db,'bulk-owner',planned['id'],retry=True);db.expire_all()
    row=db.get(BulkRow,(planned['id'],1))
    assert row.status=='completed' and row.attempts==2 and row.dynamic_slug==slug
    assert db.query(DynamicQR).filter_by(slug=slug).count()==1
    assert row.validation and json.loads(row.validation)['scannable']


def test_cancel_queued_restart_and_delete_preserve_dynamic_records(db):
    planned=create(db,spec());record=db.get(BulkJob,planned['id']);record.state='queued';record.worker=None;db.commit()
    assert bulk_jobs.cancel_job(db,'bulk-owner',record.id)['state']=='cancel_requested'
    bulk_jobs.run_job(record.id);db.expire_all()
    assert db.get(BulkJob,record.id).state=='cancelled'
    assert db.get(BulkRow,(record.id,1)).status=='cancelled'
    planned2=create(db,spec());record2=db.get(BulkJob,planned2['id']);record2.state='running'
    row=db.get(BulkRow,(record2.id,1));row.status='processing';db.commit()
    bulk_jobs.recover_jobs(db);db.expire_all()
    assert db.get(BulkJob,record2.id).state=='interrupted' and db.get(BulkRow,(record2.id,1)).status=='interrupted'
    assert bulk_jobs.delete_job(db,'bulk-owner',record2.id)['dynamic_records_retained']


def test_failed_checks_never_produce_successful_files(db,monkeypatch):
    planned=create(db,spec())
    from app.engine.verify import VerificationResult
    monkeypatch.setattr(bulk_jobs,'verify_qr_image',lambda *args,**kwargs:VerificationResult(False,'',False,False))
    bulk_jobs.run_job(planned['id']);db.expire_all()
    row=db.get(BulkRow,(planned['id'],1))
    assert row.status=='failed_export' and row.output is None
    assert json.loads(row.validation)['status']=='scan_checks_failed'
    with zipfile.ZipFile(io.BytesIO(bulk_jobs.download_zip(db,'bulk-owner',planned['id']))) as archive:
        assert archive.namelist()==['manifest.json']


def test_execution_output_attempt_and_queue_limits(db,monkeypatch):
    owner='limits-owner'
    planned=bulk_jobs.create_job(db,owner,uuid4().hex,spec())
    monkeypatch.setattr(bulk_jobs,'MAX_OUTPUT_BYTES',0)
    bulk_jobs.run_job(planned['id']);db.expire_all()
    row=db.get(BulkRow,(planned['id'],1))
    assert row.status=='failed_limit' and row.output is None
    row.attempts=3;db.commit()
    with pytest.raises(HTTPException) as error:bulk_jobs.submit_job(db,owner,planned['id'],retry=True)
    assert error.value.status_code==409
    another=bulk_jobs.create_job(db,owner,uuid4().hex,spec())
    assert bulk_jobs._SLOTS.acquire(blocking=False) and bulk_jobs._SLOTS.acquire(blocking=False)
    try:
        with pytest.raises(HTTPException) as full:bulk_jobs.submit_job(db,owner,another['id'])
        assert full.value.status_code==429
        assert db.get(BulkJob,another['id']).state=='planned'
    finally:bulk_jobs._SLOTS.release();bulk_jobs._SLOTS.release()


def test_cancellation_during_render_commits_no_file(db,monkeypatch):
    owner='cancel-render-owner';planned=bulk_jobs.create_job(db,owner,uuid4().hex,spec())
    original=bulk_jobs.render_design
    def cancel_during_render(*args,**kwargs):
        result=original(*args,**kwargs)
        with SessionLocal() as other:bulk_jobs.cancel_job(other,owner,planned['id'])
        return result
    monkeypatch.setattr(bulk_jobs,'render_design',cancel_during_render)
    bulk_jobs.run_job(planned['id']);db.expire_all()
    row=db.get(BulkRow,(planned['id'],1))
    assert row.status=='cancelled' and row.output is None
    assert db.get(BulkJob,planned['id']).state=='cancelled'


def test_retry_refuses_an_externally_edited_dynamic_destination(db,monkeypatch):
    owner='edited-dynamic-owner';planned=bulk_jobs.create_job(db,owner,uuid4().hex,spec(dynamic=True))
    monkeypatch.setattr(bulk_jobs,'render_design',lambda *a,**k:(_ for _ in ()).throw(ValueError('Retryable rendering failure')))
    bulk_jobs.run_job(planned['id']);db.expire_all()
    row=db.get(BulkRow,(planned['id'],1));record=db.get(DynamicQR,row.dynamic_qr_id);slug=record.slug
    record.destination_url='https://externally-edited.example';db.commit()
    monkeypatch.setattr(bulk_jobs._POOL,'submit',lambda function:function())
    bulk_jobs.submit_job(db,owner,planned['id'],retry=True);db.expire_all()
    row=db.get(BulkRow,(planned['id'],1))
    assert row.status=='failed_render' and 'edited outside' in row.error
    assert db.query(DynamicQR).filter_by(slug=slug).count()==1
    assert db.get(DynamicQR,row.dynamic_qr_id).destination_url=='https://externally-edited.example'


def test_mixed_content_rows_and_template_are_snapshotted(db):
    from app.api.bulk_routes import BulkInput,resolve_spec
    from app.services.project_store import save_template
    from app.db.phase3_models import SavedTemplate
    template=save_template(db,'snapshot-owner','Original',spec().design)
    request=BulkInput(table={'headers':['kind','value'],'rows':[['url','https://example.com'],['text','Unicode \u2603'],['unknown','anything']]},
        content_type='url',mapping={'__content_type':'kind','url':'value','text':'value'},template_id=template['id'])
    resolved=resolve_spec(request,db,'snapshot-owner','https://qr.example')
    result=preview_rows(resolved)
    assert [r['valid'] for r in result]==[True,True,False] and result[1]['payload']=='Unicode \u2603'
    planned=bulk_jobs.create_job(db,'snapshot-owner',uuid4().hex,resolved)
    stored=db.get(SavedTemplate,template['id']);stored.appearance=DesignSpec(settings={'foreground_color':'#FF0000'}).model_dump_json();db.commit()
    assert json.loads(db.get(BulkJob,planned['id']).spec)['design']['settings']['foreground_color']=='#000000'
    assert preview_rows(spec(dynamic=True))[0]['trackable'] is False
