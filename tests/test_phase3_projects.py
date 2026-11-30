import io
import json
import pytest
from PIL import Image
from fastapi import HTTPException
from sqlalchemy import create_engine, text
from app.db.database import SessionLocal, init_db
from app.db.phase3_migrations import upgrade
from app.db.phase3_models import SavedProject, ProjectRevision, SavedTemplate
from app.services.project_contracts import ProjectDocument, DesignSpec, TemplateWrite
from app.services import project_store as store
from app.api.management_access import management_owner
from starlette.requests import Request

@pytest.fixture
def db():
    init_db();upgrade()
    with SessionLocal() as session: yield session

def doc():
    return ProjectDocument.model_validate({'content':{'type':'wifi','data':{'ssid':'Private;Net','password':' secret ','encryption':'WPA'}},
        'render':{'treatment':'classic_styled','settings':{'output_resolution':600}}})

def test_project_roundtrip_update_duplicate_delete_and_history(db):
    source=doc();saved=store.save_project(db,'owner','Network',source)
    reopened=store.project_view(store.owned(db,SavedProject,saved['id'],'owner'))
    assert reopened['document']==source.model_dump(mode='json')
    assert reopened['requires_regeneration'] and reopened['validation'] is None and not reopened['trackable']
    changed=source.model_copy(deep=True);changed.content.data['password']='new password'
    updated=store.update_project(db,'owner',saved['id'],'Network new',changed,1)
    assert updated['revision']==2 and db.query(ProjectRevision).filter_by(project_id=saved['id']).count()==2
    with pytest.raises(HTTPException) as conflict:store.update_project(db,'owner',saved['id'],'Lost edit',source,1)
    assert conflict.value.status_code==409
    copy=store.duplicate_project(db,'owner',saved['id']);assert copy['id']!=saved['id'] and copy['document']==updated['document']
    store.delete_project(db,'owner',saved['id'])
    assert db.query(ProjectRevision).filter_by(project_id=saved['id']).count()==0
    assert store.owned(db,SavedProject,copy['id'],'owner')
    with pytest.raises(HTTPException):store.owned(db,SavedProject,copy['id'],'another-owner')


def test_template_changes_only_appearance_not_private_content(db):
    source=doc();appearance=DesignSpec(treatment='classic_styled',settings={'foreground_color':'#113322','output_resolution':600})
    saved=store.save_template(db,'owner','Green',appearance)
    result=store.apply_template(source,appearance)
    assert result.content==source.content and result.delivery==source.delivery
    assert result.content.data['password']==' secret '
    assert 'password' not in json.dumps(saved['appearance']) and 'ssid' not in json.dumps(saved['appearance'])
    with pytest.raises(ValueError):TemplateWrite.model_validate({'title':'Bad','appearance':{**appearance.model_dump(),'content':source.content.model_dump()}})
    with pytest.raises(ValueError):DesignSpec(treatment='classic_styled',settings={'payload':'private destination'})


def test_artwork_roles_roundtrip_and_reference_deletion(db):
    image=Image.new('RGB',(500,400),'navy');buf=io.BytesIO();image.save(buf,format='PNG')
    asset=store.upload_artwork(db,'asset-owner','background',buf.getvalue())
    assert store.upload_artwork(db,'asset-owner','background',buf.getvalue())['id']==asset['id']
    design=DesignSpec(treatment='image_qr',settings={},artwork={'background':asset['id']})
    project=store.save_project(db,'asset-owner','Image',ProjectDocument(content={'type':'url','data':{'url':'https://example.com'}},render=design))
    restored=store.artwork_images(db,'asset-owner',design)
    assert restored['background'].size==(500,400)
    with pytest.raises(HTTPException):store.delete_artwork(db,'asset-owner',asset['id'])
    store.delete_project(db,'asset-owner',project['id'])
    assert store.delete_artwork(db,'asset-owner',asset['id'])['deleted']==asset['id']


def test_additive_migration_preserves_legacy_dynamic_records(tmp_path):
    engine=create_engine('sqlite:///'+str(tmp_path/'legacy.db'))
    with engine.begin() as conn:
        conn.execute(text('CREATE TABLE dynamic_qrs (id INTEGER PRIMARY KEY, slug TEXT, destination_url TEXT, total_scans INTEGER)'))
        conn.execute(text("INSERT INTO dynamic_qrs VALUES (1,'existing','https://example.com',17)"))
        before=conn.execute(text("SELECT sql FROM sqlite_master WHERE name='dynamic_qrs'")).scalar()
    upgrade(engine);upgrade(engine)
    with engine.connect() as conn:
        assert conn.execute(text('SELECT slug,total_scans FROM dynamic_qrs')).one()==('existing',17)
        assert conn.execute(text("SELECT sql FROM sqlite_master WHERE name='dynamic_qrs'")).scalar()==before
        assert conn.execute(text('SELECT COUNT(*) FROM studio_schema_migrations')).scalar()==2
    engine.dispose()


def test_management_access_local_remote_and_origin(monkeypatch):
    monkeypatch.delenv('QRSTUDIO_MANAGEMENT_TOKEN',raising=False)
    def request(host='127.0.0.1',headers=()):
        return Request({'type':'http','scheme':'http','server':('localhost',8000),'path':'/api/manage/projects','query_string':b'',
            'headers':[(b'host',b'localhost:8000'),*headers], 'client':(host,1000)})
    assert management_owner(request())=='local-operator'
    for req in (request('10.1.2.3'),request(headers=[(b'origin',b'https://attacker.example')]),request(headers=[(b'x-forwarded-for',b'10.1.2.3')])):
        with pytest.raises(HTTPException):management_owner(req)
    monkeypatch.setenv('QRSTUDIO_MANAGEMENT_TOKEN','test-only-token')
    with pytest.raises(HTTPException):management_owner(request())
    assert management_owner(request('10.1.2.3',[(b'authorization',b'Bearer test-only-token')]))=='local-operator'

def test_reopened_artwork_regenerates_through_real_renderer(db):
    from app.services.render_design import generation_response
    image=Image.new('RGB',(600,600),'#7799AA');buffer=io.BytesIO();image.save(buffer,format='PNG')
    asset=store.upload_artwork(db,'render-owner','background',buffer.getvalue())
    document=ProjectDocument(content={'type':'url','data':{'url':'https://example.com'}},render={'treatment':'image_qr','artwork':{'background':asset['id']},'settings':{}})
    saved=store.save_project(db,'render-owner','Photo',document)
    reopened=ProjectDocument.model_validate(store.project_view(store.owned(db,SavedProject,saved['id'],'render-owner'))['document'])
    output=generation_response('https://example.com',reopened.render,store.artwork_images(db,'render-owner',reopened.render))
    assert output['report']['validation']['scannable'] and output['artifact_id']
    assert output['report']['mode']=='image_qr'


def test_saved_design_rejects_unbounded_allocations_and_malformed_gradients():
    for settings in ({'logo_size_ratio':1e8},{'module_scale':1e8},{'logo_padding_modules':1e8},
                     {'foreground_color':'not-a-color'},{'gradient_stops':[{'offset':float('inf'),'color':'#000000'}]}):
        with pytest.raises(ValueError):DesignSpec(treatment='center_logo',settings=settings)
    for settings in ({'tile_size_px':1},{'tile_size_px':1_000_000},{'overlap_px':115}):
        with pytest.raises(ValueError):DesignSpec(treatment='shape_silhouette',settings=settings,artwork={'silhouette_mask':'asset'})


def test_project_revision_artwork_is_retained_until_project_deleted(db):
    def upload(color):
        out=io.BytesIO();Image.new('RGB',(400,400),color).save(out,format='PNG')
        return store.upload_artwork(db,'history-owner','background',out.getvalue())['id']
    old=upload('red');new=upload('blue')
    document=ProjectDocument(content={'type':'url','data':{'url':'https://example.com'}},render={'treatment':'image_qr','artwork':{'background':old}})
    saved=store.save_project(db,'history-owner','History',document)
    document.render.artwork.background=new
    store.update_project(db,'history-owner',saved['id'],'History',document,1)
    with pytest.raises(HTTPException) as error:store.delete_artwork(db,'history-owner',old)
    assert 'revision history' in error.value.detail
    store.delete_project(db,'history-owner',saved['id'])
    assert store.delete_artwork(db,'history-owner',old)['deleted']==old
