import io
import pytest
from PIL import Image
from pydantic import ValidationError
from app.engine.image_qr import ImageQRSettings, prepare_image, compose_image_qr, MAX_UPLOAD_BYTES
from app.engine.artifacts import remember_artifact, get_artifact, export_artifact
from app.engine.verify import verify_qr_image

def background():
    image = Image.new('RGB', (900, 600), '#497FA3')
    buf=io.BytesIO(); image.save(buf,format='PNG')
    return image,buf.getvalue()

def test_image_validation_and_canonical_preparation():
    image,data=background();prepared,png=prepare_image(data)
    assert prepared.size==image.size and png.startswith(b'\x89PNG')
    for invalid in (b'', b'fake', b'x'*(MAX_UPLOAD_BYTES+1), b'<svg/>'):
        with pytest.raises(ValueError):prepare_image(invalid)
    with pytest.raises(ValidationError):ImageQRSettings(qr_size=900)
    with pytest.raises(ValidationError):ImageQRSettings(brightness=float('nan'))

@pytest.mark.parametrize('fit',['contain','cover'])
def test_deterministic_final_composition_and_protected_quiet_zone(fit):
    image,_=background();settings=ImageQRSettings(fit=fit,qr_x=0,qr_y=1,plate_opacity=.85)
    output,svg,report=compose_image_qr('https://example.com',image,settings,check='full')
    output2,svg2,_=compose_image_qr('https://example.com',image,settings,check='none')
    assert output.tobytes()==output2.tobytes() and svg==svg2
    assert report['validation']['scannable']
    x,y,w,h=report['applied_settings']['qr_box']
    assert output.getpixel((x,y))[:3]==(255,255,255)
    assert x>=0 and y+h<=settings.height
    assert report['applied_settings']['functional_regions_protected']

@pytest.mark.parametrize('format_',['png','jpeg','webp','svg','pdf'])
def test_image_exports_use_final_composite(format_):
    image,_=background();output,svg,report=compose_image_qr('https://example.com',image,ImageQRSettings(),check='none')
    identity=remember_artifact(output,svg,'https://example.com',report)
    data,mime,raster=export_artifact(get_artifact(identity['artifact_id']),format_)
    assert data and verify_qr_image(raster,'https://example.com',False).scannable
    assert mime=={'svg':'image/svg+xml','pdf':'application/pdf'}.get(format_,'image/'+format_)

def test_image_failure_is_actionable_and_never_fabricated():
    image,_=background();output,svg,report=compose_image_qr('https://example.com',image,ImageQRSettings(foreground_color='#FFFFFF'),check='quick')
    assert not report['scannable'] and report['scan_status']=='scan_checks_failed'
    assert any('opacity' in text for text in report['limitations'])


def test_zero_opacity_still_preserves_dark_modules_functional_cells_and_quiet_zone():
    import numpy as np
    import segno
    from app.engine.qr_matrix import get_reserved_pattern_mask
    payload='https://example.com/protection'
    output,_,report=compose_image_qr(payload,Image.new('RGB',(900,900),'red'),ImageQRSettings(plate_opacity=0),check='none')
    x,y,w,_=report['applied_settings']['qr_box']
    qr=segno.make(payload,error='h',micro=False,boost_error=False)
    matrix=np.array(qr.matrix,dtype=bool);reserved=get_reserved_pattern_mask(qr.version)
    module=w//(len(matrix)+8)
    for row in range(len(matrix)+8):
        for col in range(len(matrix)+8):
            pixel=output.getpixel((x+col*module+module//2,y+row*module+module//2))[:3]
            if min(row,col)<4 or max(row,col)>=len(matrix)+4:assert pixel==(255,255,255)
            elif matrix[row-4,col-4]:assert pixel==(0,0,0)
            elif reserved[row-4,col-4]:assert pixel==(255,255,255)
