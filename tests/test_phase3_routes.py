import io
import json
from PIL import Image
import httpx
from tests.test_phase1_http_contracts import asgi_request
from app.main import app

def test_image_qr_real_multipart_routes_are_connected():
    image=Image.new('RGB',(600,400),'#558899');out=io.BytesIO();image.save(out,format='PNG')
    response=asgi_request(httpx.Request('POST','http://testserver/api/image-qr/prepare',files={'background':('background.png',out.getvalue(),'image/png')}))
    assert response.status_code==200 and response.json()['width']==600
    response=asgi_request(httpx.Request('POST','http://testserver/api/image-qr/generate',
        data={'content_type':'url','content_json':json.dumps({'url':'https://example.com'}),'validation_level':'quick'},
        files={'background':('background.png',out.getvalue(),'image/png')}))
    assert response.status_code==200,response.text
    assert response.json()['report']['validation']['scannable'] and response.json()['artifact_id']
    bad=asgi_request(httpx.Request('POST','http://testserver/api/image-qr/prepare',files={'background':('fake.png',b'<svg/>','image/png')}))
    assert bad.status_code==400

def test_all_phase3_contracts_are_registered():
    paths=app.openapi()['paths']
    for path in ('/api/manage/projects','/api/manage/templates','/api/manage/artwork','/api/manage/bulk/parse','/api/manage/bulk/preview','/api/manage/bulk/jobs','/api/image-qr/generate'):
        assert path in paths


def test_management_handlers_connect_save_restore_preview_and_explicit_bulk_execution(monkeypatch):
    # Synchronous handlers are called with real dependencies; this sandbox blocks TestClient's socketpair.
    from app.db.database import init_db,SessionLocal
    from app.db.phase3_migrations import upgrade
    from app.db.models import DynamicQR
    from app.services.project_contracts import ProjectWrite
    from app.api import project_routes,bulk_routes
    from app.services import bulk_jobs
    from starlette.requests import Request
    init_db();upgrade()
    request=Request({'type':'http','scheme':'https','server':('qr.example',443),'path':'/api/manage','query_string':b'',
                     'headers':[(b'host',b'qr.example')],'client':('127.0.0.1',123)})
    with SessionLocal() as db:
        before=db.query(DynamicQR).count()
        write=ProjectWrite(title='Handler roundtrip',document={'content':{'type':'url','data':{'url':'https://example.com'}},'render':{'treatment':'classic_styled','settings':{'output_resolution':600}}})
        saved=project_routes.create_project(write,'handler-owner',db)
        reopened=project_routes.reopen_project(saved['id'],'handler-owner',db)
        assert reopened['document']==write.document.model_dump(mode='json') and reopened['validation'] is None
        rendered=project_routes.preview(saved['id'],project_routes.PreviewRequest(expected_revision=1),request,'handler-owner',db)
        assert rendered['artifact_id'] and rendered['report']['validation']['scannable']
        base={'table':{'headers':['url'],'rows':[['https://example.com']]},'mapping':{'url':'url'},'design':write.document.render.model_dump(mode='json')}
        preview=bulk_routes.preview(bulk_routes.BulkInput(**base),request,'handler-owner',db)
        assert preview['rows'][0]['valid'] and not preview['creates_dynamic_records']
        planned=bulk_routes.create(bulk_routes.BulkCreate(**base,idempotency_key='handler-run'),request,'handler-owner',db)
        assert planned['state']=='planned' and db.query(DynamicQR).count()==before
        monkeypatch.setattr(bulk_jobs._POOL,'submit',lambda function:function())
        bulk_routes.start(planned['id'],'handler-owner',db);db.expire_all()
        finished=bulk_routes.get(planned['id'],'handler-owner',db)
        assert finished['state']=='completed' and finished['rows'][0]['validation']['scannable']
        assert bulk_routes.download(planned['id'],'handler-owner',db).body.startswith(b'PK')
        assert db.query(DynamicQR).count()==before
