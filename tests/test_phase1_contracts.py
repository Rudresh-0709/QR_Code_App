"""Phase 1 contracts tested without sockets; TestClient needs a blocked OS socketpair here."""
import inspect
import io
import json
import re
import xml.etree.ElementTree as ET
from dataclasses import replace
from pathlib import Path
import numpy as np
import pytest
from fastapi import HTTPException, UploadFile
from pydantic.fields import FieldInfo
from PIL import Image
import cairosvg
import segno

from app.engine.content_registry import REGISTRY, ContentValidationError, build_content_payload, catalog
from app.engine.center_logo import generate_center_logo_qr
from app.engine.verify import VerificationResult, verify_qr_image
from app.engine import verify as verifier
from app.engine.artifacts import remember_artifact, get_artifact, export_artifact
from app.api.center_logo_routes import generate_center_logo_endpoint
from app.api.studio_routes import ContentRequest, validate_content, ArtifactRequest, validate_artifact, ExportRequest, export


def call_endpoint(function, **kwargs):
    """Call a route with its real FastAPI defaults, without a network/event-loop shim."""
    values = {}
    for name, parameter in inspect.signature(function).parameters.items():
        default = parameter.default
        values[name] = default.default if isinstance(default, FieldInfo) else default
    values.update(kwargs)
    result = function(**values)
    if inspect.iscoroutine(result):
        try:
            result.send(None)
        except StopIteration as done:
            return done.value
        finally:
            result.close()
        raise AssertionError("Endpoint unexpectedly needs an event loop")
    return result


def test_catalog_coverage_and_contract():
    expected = {'url','vcard','wifi','whatsapp','email','phone','sms','text','mecard','event','geo','upi','bitcoin','ethereum','pix',
                'instagram','facebook','linkedin','youtube','tiktok','x','snapchat','pinterest','telegram','line','discord',
                'spotify','soundcloud','twitch','google_reviews','google_forms','google_maps','google_drive','google_docs','google_slides',
                'calendly','zoom','canva','linktree','github','amazon','etsy','paypal','booking','airbnb','tripadvisor','app_store',
                'pdf','audio','gallery','menu','form'}
    assert expected <= set(REGISTRY)
    assert len({x['id'] for x in catalog()}) == len(catalog())
    assert all(x.fields and x.aliases and x.builder for x in REGISTRY.values())
    assert REGISTRY['upi'].dynamic is False


@pytest.mark.parametrize('type_', [key for key, item in REGISTRY.items() if item.builder == 'url'])
def test_all_link_forms_reuse_share_urls(type_):
    url = 'https://share.example/a%20b?ref=1&v=2#section'
    assert build_content_payload(type_, {'url': url}) == url


@pytest.mark.parametrize('type_,data,prefix', [
    ('wifi', {'ssid': 'Guest;网', 'password': 'p:a\\s,s'}, 'WIFI:T:WPA;S:Guest\\;网;'),
    ('vcard', {'firstName': 'J;ane', 'email': 'jane@example.com', 'address': 'A\nB'}, 'BEGIN:VCARD'),
    ('mecard', {'first_name': 'J;ane', 'last_name': 'D,oe', 'phone': '+919876543210'}, 'MECARD:N:D\\,oe,J\\;ane;'),
    ('whatsapp', {'phone': '+91 (987) 654-3210', 'message': 'hi & नमस्ते'}, 'https://wa.me/919876543210?text='),
    ('email', {'email': 'a@example.com', 'body': 'a & b'}, 'mailto:a@example.com?body='),
    ('phone', {'phone': '+91-9876543210'}, 'tel:+91-9876543210'),
    ('sms', {'phone': '+91-9876543210', 'message': 'Hello'}, 'smsto:+919876543210:Hello'),
    ('geo', {'latitude': '-90', 'longitude': '180', 'altitude': '0'}, 'geo:-90,180,0'),
    ('text', {'text': '  नमस्ते 世界  '}, '  नमस्ते 世界  '),
])
def test_representative_payloads(type_, data, prefix):
    assert build_content_payload(type_, data).startswith(prefix)


def test_escaping_folding_unicode_and_event_zones():
    data = {'title': 'Meeting; ' + '界'*60, 'start': '2026-11-01T10:00:00+05:30', 'end': '2026-11-01T11:00:00+05:30', 'description': 'A\nB, C'}
    event = build_content_payload('event', data)
    assert 'DTSTART:20261101T043000Z' in event
    assert 'DTEND:20261101T053000Z' in event
    assert 'DESCRIPTION:A\\nB\\, C' in event
    assert all(len(line.encode()) <= 75 for line in event.split('\r\n'))
    assert '界'*60 in event.replace('\r\n ', '')
    for bad in ({'start': '2026-11-01T10:00:00'}, {'end': '2026-10-01T10:00:00Z'}):
        with pytest.raises(ContentValidationError): build_content_payload('event', {**data, **bad})
    event = build_content_payload('event', {'title':'Day', 'all_day':True, 'start':'2026-11-01', 'end':'2026-11-02'})
    assert 'DTSTART;VALUE=DATE:20261101' in event


@pytest.mark.parametrize('type_,data', [
 ('url', {'url':'javascript:alert(1)'}), ('url', {'url':'https://'}), ('url', {'url':'https://u:p@example.com'}),
 ('geo', {'latitude':'91','longitude':'0'}), ('geo', {'latitude':'NaN','longitude':'0'}),
 ('wifi', {'ssid':'net','encryption':'WPA3','password':'x'}), ('wifi', {'ssid':'net'}),
 ('vcard', {'first_name':'Jane'}), ('email', {'email':'abc'}), ('phone', {'phone':'abc'}),
 ('unknown', {'payload':'anything'}), ('upi', {'pa':'bad','pn':'Name'}),
 ('upi', {'pa':'name@upi','pn':'Name','amount':'-1'}), ('upi', {'pa':'name@upi','pn':'Name','amount':'1.001'}),
 ('bitcoin', {'address':'1BoatSLRHtKNngkdXEeobR76b53LETtpyX'}),
 ('bitcoin', {'address':'bc1unsupported'}),
 ('ethereum', {'address':'0xfb6916095ca1df60bB79Ce92cE3Ea74c37c5d359','chain_id':'1'}),
 ('pix', {'key':'12345678901','name':'NAME','city':'CITY'}),
 ('pix', {'key':'a@example.com','name':'N'*26,'city':'CITY'}),
])
def test_invalid_payload_fields(type_, data):
    with pytest.raises(ContentValidationError): build_content_payload(type_,data)


def test_payment_reference_payloads():
    from urllib.parse import parse_qs, urlsplit
    upi = build_content_payload('upi', {'pa':'merchant@upi','pn':'स्टूडियो','amount':'10.50','note':'A&B'})
    assert parse_qs(urlsplit(upi).query) == {'pa':['merchant@upi'],'pn':['स्टूडियो'],'am':['10.50'],'cu':['INR'],'tn':['A&B']}
    btc = build_content_payload('bitcoin', {'address':'1BoatSLRHtKNngkdXEeobR76b53LETtpyT','amount':'0.00000001'})
    assert btc.endswith('?amount=0.00000001')
    eth = build_content_payload('ethereum', {'address':'0xde709f2102306220921060314715629080e2fb77','amount':'2.014','chain_id':'1'})
    assert eth.endswith('@1?value=2014000000000000000')
    # Published BCB static Pix example, including its independent expected CRC.
    pix = build_content_payload('pix', {'key':'123e4567-e12b-12d1-a456-426655440000','name':'FULANO DE TAL','city':'BRASILIA','amount':'123.45','txid':'***'})
    assert '0014br.gov.bcb.pix0136' in pix and '53039865406123.45' in pix
    # Independent CCITT test via stdlib rather than the builder's bit loop.
    import binascii
    assert int(pix[-4:],16) == binascii.crc_hqx(pix[:-4].encode(), 0xFFFF)


def test_url_handles_and_utm_fragment():
    assert build_content_payload('github', {'handle':'@studio'}) == 'https://github.com/studio'
    assert build_content_payload('instagram', {'handle':'studio'}) == 'https://www.instagram.com/studio'
    assert build_content_payload('url', {'url':'https://example.com/a?x=1#anchor','utm_source':'hello world'}) == 'https://example.com/a?x=1&utm_source=hello+world#anchor'


def test_content_route_errors_and_capacity():
    result = validate_content(ContentRequest(content_type='text', data={'text':'界'*4000}))
    assert not result['valid'] and result['payload'] is None
    result = validate_content(ContentRequest(content_type='upi', data={}, dynamic=True))
    assert not result['valid']
    with pytest.raises(HTTPException):
        call_endpoint(generate_center_logo_endpoint, payload_json=json.dumps({"latitude": "91", "longitude":"0"}), content_type="geo")


def test_final_candidate_and_framing_svg(monkeypatch):
    calls = []
    def verify(image, payload, **kw):
        calls.append(image.size)
        return VerificationResult(scannable=len(calls) == 1, decoded_text=payload, pyzbar_success=len(calls)==1,
                                  opencv_success=False, matches_expected=len(calls)==1, status='limited_scan_reliability', robustness_score=0.4 if len(calls)==1 else 0)
    monkeypatch.setattr('app.engine.center_logo.verify_qr_image', verify)
    logo=Image.new('RGBA',(70,70),'red')
    image, report = generate_center_logo_qr('https://example.com', logo, module_scale=0.2, logo_size_ratio=0.35, cta_frame_style='top_ribbon', cta_text='A < B & C')
    assert len(calls) >= 2
    assert report['scannable'] and report['applied_settings']['logo_size_ratio'] == 0.35
    root=ET.fromstring(report['svg_data'])
    assert (int(root.attrib['width']),int(root.attrib['height'])) == image.size == tuple(report['dimensions'])
    raster=Image.open(io.BytesIO(cairosvg.svg2png(bytestring=report['svg_data'].encode()))).convert('RGBA')
    # Shared geometry tolerates renderer antialiasing, never a different badge or QR version.
    assert np.abs(np.array(raster,dtype=float)-np.array(image,dtype=float)).mean() < 8


def test_functional_cells_and_quiet_zone_survive_logo():
    from app.engine.qr_matrix import get_reserved_pattern_mask
    image, report = generate_center_logo_qr('https://example.com', Image.new('RGBA',(100,100),'red'),
       qr_version=7, logo_size_ratio=0.4, verify_scannability=False, transparent_background=True)
    qr=segno.make('https://example.com',error='h',version=7,boost_error=False,micro=False)
    matrix=np.array(qr.matrix); reserved=get_reserved_pattern_mask(7); p=report['module_px']; pixels=np.array(image)
    center = len(matrix) // 2
    logo_radius_modules = int(len(matrix) * 0.4 / 2)
    for r,c in zip(*np.where(reserved)):
        in_eye=(r<7 and c<7) or (r<7 and c>=len(matrix)-7) or (r>=len(matrix)-7 and c<7)
        under_logo = abs(r - center) <= logo_radius_modules and abs(c - center) <= logo_radius_modules
        if not in_eye and not under_logo:
            value=pixels[(r+4)*p+p//2,(c+4)*p+p//2,:3]
            assert np.all(value == (0 if matrix[r,c] else 255))
    assert np.all(pixels[:4*p,:,:] == 255)
    assert report['occlusion_is_recovery_budget'] is False


def test_verifier_exact_payload_and_truthful_failures(monkeypatch):
    def evidence(states, texts):
        result=verifier.DecodeEvidence(); result.update(texts); result.states.update(states); return result
    image=Image.new('RGB',(100,100),'white')
    monkeypatch.setattr(verifier,'_decode_all',lambda _: evidence({'pyzbar':'decoded','opencv':'failed','zxing_cpp':'unavailable'}, {'pyzbar':'hello '}))
    assert not verify_qr_image(image,'hello',False).scannable
    monkeypatch.setattr(verifier,'_decode_all',lambda _: evidence(dict.fromkeys(['pyzbar','opencv','zxing_cpp'],'unavailable'), {}))
    assert verify_qr_image(image,'hello',False).status == 'validation_unavailable'
    monkeypatch.setattr(verifier,'_decode_all',lambda _: evidence(dict.fromkeys(['pyzbar','opencv','zxing_cpp'],'error'), {}))
    assert verify_qr_image(image,'hello',False).status == 'validation_error'


@pytest.fixture
def artifact():
    image, report=generate_center_logo_qr('https://example.com',verify_scannability=False,cta_frame_style='bottom_badge',cta_text='A < B & C')
    identity=remember_artifact(image,report['svg_data'],'https://example.com',report)
    return identity, image


@pytest.mark.parametrize('format_,magic,mime', [('png',b'\x89PNG','image/png'),('jpeg',b'\xff\xd8','image/jpeg'),('webp',b'RIFF','image/webp'),('svg',b'<svg','image/svg+xml'),('pdf',b'%PDF-','application/pdf')])
def test_export_final_bytes(artifact,format_,magic,mime):
    identity,image=artifact
    req=ExportRequest(artifact_id=identity['artifact_id'],artifact_fingerprint=identity['artifact_fingerprint'],format=format_)
    response=export(req)
    assert response.body.startswith(magic)
    assert response.media_type == mime
    assert response.headers['content-disposition'].endswith(f'.{format_}"')
    metadata=json.loads(response.headers['x-qr-export'])
    assert metadata['validation']['scannable']
    assert metadata['artifact_id'] == identity['artifact_id']
    assert metadata['vector_qr'] and metadata['embedded_raster_artwork']
    if format_ in ('png','jpeg','webp'):
        assert Image.open(io.BytesIO(response.body)).size == image.size
    if format_ == 'pdf':
        # Cairo dimensions: requested physical width in PDF points.
        import shutil, subprocess, tempfile
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "export.pdf"
            path.write_bytes(response.body)
            info = subprocess.check_output([shutil.which("pdfinfo"), str(path)], text=True)
        match = re.search(r"Page size:\s+([\d.]+) x ([\d.]+)", info)
        assert match and float(match[1]) == pytest.approx(100*72/25.4, abs=0.02)


def test_artifact_identity_expiry_and_unverified_gate(artifact,monkeypatch):
    identity,_=artifact
    with pytest.raises(ValueError): get_artifact(identity['artifact_id'],'wrong')
    with pytest.raises(ValueError): get_artifact(identity['artifact_id'],'')
    with pytest.raises(HTTPException) as error:
        validate_artifact(ArtifactRequest(artifact_id='missing',artifact_fingerprint='missing'))
    assert error.value.status_code == 410
    monkeypatch.setattr('app.api.studio_routes.verify_qr_image',lambda *a,**kw: VerificationResult(False,'',False,False))
    response = export(ExportRequest(**identity))
    assert response.status_code == 200 and response.body
    assert response.headers['content-disposition'].startswith('attachment;')
    metadata = json.loads(response.headers['x-qr-export'])
    assert metadata['validation']['scannable'] is False
    assert 'decoded_text' not in metadata['validation']
    with pytest.raises(HTTPException) as error:
        export(ExportRequest(artifact_id=identity['artifact_id'],artifact_fingerprint=identity['artifact_fingerprint'],allow_unverified=False))
    assert error.value.status_code == 422


def test_direct_generation_route_and_requested_settings():
    response=call_endpoint(generate_center_logo_endpoint,payload='https://example.com', format='json',output_resolution=100,validation_level='none')
    data=json.loads(response.body)
    assert data['artifact_id'] and data['report']['scan_status'] == 'not_checked'
    assert data['report']['requested_settings']['output_resolution'] == 100
    assert data['report']['applied_settings']['output_resolution'] == data['report']['dimensions']
    with pytest.raises(HTTPException): call_endpoint(generate_center_logo_endpoint,payload='https://example.com',format='eps')
    with pytest.raises(HTTPException): call_endpoint(generate_center_logo_endpoint,payload='x'*500,qr_version=1)


def test_silhouette_skipped_and_hybrid_vector():
    from app.multi_qr_shape.generator import MultiQRShapeGenerator
    from app.multi_qr_shape.models import ShapeQRConfig
    image=Image.new('RGBA',(300,300),'black')
    result=MultiQRShapeGenerator().generate(image,ShapeQRConfig(payload='https://example.com',output_resolution=500,tile_size_px=100,skip_scan_validation=True))
    assert result.report.scan_status == 'not_checked'
    assert result.report.scan_attempted == result.report.scan_successful == 0
    assert not result.report.whole_image_scannable and result.report.robustness_score == 0
    raster=Image.open(io.BytesIO(cairosvg.svg2png(bytestring=result.svg_data.encode())))
    assert raster.size == result.image.size
    assert '<rect' in result.svg_data and '<image' in result.svg_data
    assert verify_qr_image(raster,'https://example.com',False).scannable

def test_generation_has_no_persistence_or_analytics_side_effects():
    from app.db.database import init_db, SessionLocal
    from app.db.models import DynamicQR, ScanEvent
    init_db()
    with SessionLocal() as db:
        before=(db.query(DynamicQR).count(),db.query(ScanEvent).count())
    response=call_endpoint(generate_center_logo_endpoint,payload='https://example.com',format='json',validation_level='quick')
    data=json.loads(response.body)
    assert data['artifact_id'] and data['report']['scan_status'] == 'limited_scan_reliability'
    with SessionLocal() as db:
        assert (db.query(DynamicQR).count(),db.query(ScanEvent).count()) == before


def test_explicit_dynamic_routes_validate_before_writing():
    from starlette.requests import Request
    from app.api.dynamic_routes import CreateDynamicQRRequest, UpdateDynamicQRRequest, create_dynamic_qr, update_dynamic_qr
    from app.db.database import init_db, SessionLocal
    from app.db.models import DynamicQR
    init_db()
    req=Request({'type':'http','scheme':'https','server':('example.com',443),'path':'/api/dynamic/create','root_path':'','query_string':b'','headers':[]})
    with SessionLocal() as db:
        item=create_dynamic_qr(CreateDynamicQRRequest(content_type='github',content_data={'handle':'studio'},slug='phase1-direct'),req,db)
        assert item['destination_url'] == 'https://github.com/studio'
        req=Request({'type':'http','scheme':'https','server':('example.com',443),'path':'/api/dynamic/create','root_path':'','query_string':b'','headers':[(b'x-qr-management-key',item['management_key'].encode())]})
        old=db.query(DynamicQR).filter_by(slug='phase1-direct').one().destination_url
        with pytest.raises(HTTPException):
            update_dynamic_qr('phase1-direct',UpdateDynamicQRRequest(destination_url='javascript:alert(1)'),req,db)
        assert db.query(DynamicQR).filter_by(slug='phase1-direct').one().destination_url == old
        changed=update_dynamic_qr('phase1-direct',UpdateDynamicQRRequest(content_type='instagram',content_data={'handle':'studio'}),req,db)
        assert changed['destination_url'] == 'https://www.instagram.com/studio'
        with pytest.raises(HTTPException):
            create_dynamic_qr(CreateDynamicQRRequest(content_type='upi',content_data={'pa':'pay@upi','pn':'Name'}),req,db)


def test_structured_silhouette_route_without_raw_payload():
    from app.multi_qr_shape.api import generate_shape_qr
    import tempfile
    buf=tempfile.SpooledTemporaryFile(); Image.new('RGBA',(150,150),'black').save(buf,format='PNG');buf.seek(0)
    response=call_endpoint(generate_shape_qr,logo=UploadFile(buf,filename='square.png'),content_type='geo',payload_json=json.dumps({'latitude':'19','longitude':'72'}),
                           tile_size=100,output_resolution=500,skip_scan_validation=True,gradient_enabled=False,format='json')
    data=json.loads(response.body)
    assert data['report']['payload'] == 'geo:19,72' and data['artifact_id']
    assert data['report']['scan_status'] == 'not_checked'


def test_pdf_requires_real_final_check_and_never_substitutes(artifact,monkeypatch):
    identity,_=artifact
    monkeypatch.setattr('shutil.which',lambda _:None)
    with pytest.raises(HTTPException) as err:
        export(ExportRequest(artifact_id=identity['artifact_id'],artifact_fingerprint=identity['artifact_fingerprint'],format='pdf'))
    assert err.value.status_code == 422 and 'Poppler' in err.value.detail
