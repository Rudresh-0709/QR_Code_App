"""One render adapter for reopened projects and bulk rows; all existing engines are reused."""
import base64
import io
import time
from dataclasses import asdict
from app.engine.image_qr import compose_image_qr, ImageQRSettings
from app.engine.center_logo import generate_center_logo_qr
from app.multi_qr_shape.generator import MultiQRShapeGenerator
from app.multi_qr_shape.models import ShapeQRConfig
from app.engine.verify import verify_qr_image
from app.engine.artifacts import remember_artifact

def render_design(payload, design, images, check='quick'):
    if design.treatment == 'image_qr':
        image, svg, report = compose_image_qr(payload, images['background'], ImageQRSettings.model_validate(design.settings), check=check)
    elif design.treatment in ('classic_styled', 'center_logo'):
        image, report = generate_center_logo_qr(payload, images.get('center_logo'), **design.settings,
            verify_scannability=check != 'none', test_robustness=check == 'full')
        svg = report.pop('svg_data', None)
    else:
        result = MultiQRShapeGenerator().generate(images['silhouette_mask'], ShapeQRConfig(payload=payload, **design.settings, skip_scan_validation=True))
        image, svg, report = result.image, result.svg_data, asdict(result.report)
        report['embedded_raster_artwork'] = True
        report['vector_qr'] = bool(result.report.functional_regions) and not design.settings.get("transparent_background", True)
        if check != 'none':
            validation = verify_qr_image(image, payload, test_robustness=check == 'full')
            report.update(validation=validation.to_dict(), scan_status=validation.status, scannable=validation.scannable)
    return image, svg, report

def generation_response(payload, design, images, check='quick'):
    started = time.perf_counter()
    image, svg, report = render_design(payload, design, images, check)
    buffer = io.BytesIO(); image.save(buffer, format='PNG')
    return {'success': True, **remember_artifact(image, svg, payload, report), 'image_base64': 'data:image/png;base64,' + base64.b64encode(buffer.getvalue()).decode(),
            'debug_image_base64':'data:image/png;base64,' + base64.b64encode(buffer.getvalue()).decode(),
            'generation_time_ms':round((time.perf_counter()-started)*1000,1), 'svg_data': svg, 'report': report}
