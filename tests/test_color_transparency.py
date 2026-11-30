"""User-selected colors and transparent QR negative space survive generation/export."""
import io
import json
from dataclasses import replace
import numpy as np
import pytest
from PIL import Image, ImageDraw
import cairosvg
from app.multi_qr_shape.generator import MultiQRShapeGenerator
from app.multi_qr_shape.models import ShapeQRConfig
from app.engine.artifacts import remember_artifact
from app.api.studio_routes import ExportRequest, export
from app.engine.verify import VerificationResult


@pytest.fixture(scope='module')
def artwork():
    logo = Image.new('RGBA', (160, 160))
    ImageDraw.Draw(logo).ellipse((10, 10, 150, 150), fill='red')
    config = ShapeQRConfig(payload='https://example.com', output_resolution=400,
        tile_size_px=145, transparent_background=True, color_mode='custom',
        custom_color_type='solid', solid_color='#EEEEEE', foreground_color='#EEEEEE',
        background_color='#FFFFFF', gradient_enabled=False, skip_scan_validation=True)
    return logo, config, MultiQRShapeGenerator().generate(logo, config)


def test_low_contrast_warns_and_preserves_requested_color(artwork):
    _, _, result = artwork
    assert any('contrast' in warning.lower() for warning in result.report.limitations)
    rgba = np.asarray(result.image)
    assert np.any(rgba[..., 3] == 255)
    assert np.all(rgba[..., :3][rgba[..., 3] == 255] == 238)


def test_transparency_includes_internal_negative_space_and_svg(artwork):
    _, _, result = artwork
    alpha = np.asarray(result.image.getchannel('A'))
    assert np.all(alpha[~result.silhouette_mask] == 0)
    assert np.any(alpha[result.silhouette_mask] == 0)
    raster = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=result.svg_data.encode()))).convert('RGBA')
    svg_alpha = np.asarray(raster.getchannel('A'))
    assert np.any(svg_alpha[result.silhouette_mask] == 0)
    assert np.any(svg_alpha == 255)
    # Functional vector region must not add an opaque card/white finder holes.
    assert np.count_nonzero(svg_alpha == 0) == pytest.approx(np.count_nonzero(alpha == 0), rel=.02)


@pytest.mark.parametrize('format_', ['png', 'webp', 'svg'])
def test_unscannable_transparent_artwork_is_downloadable(artwork, monkeypatch, format_):
    _, config, result = artwork
    monkeypatch.setattr('app.api.studio_routes.verify_qr_image', lambda *a, **k: VerificationResult(False, '', False, False))
    identity = remember_artifact(result.image, result.svg_data, config.payload, {})
    response = export(ExportRequest(**identity, format=format_))
    assert response.status_code == 200
    assert json.loads(response.headers['x-qr-export'])['validation']['scannable'] is False
    data = cairosvg.svg2png(bytestring=response.body) if format_ == 'svg' else response.body
    rgba = np.asarray(Image.open(io.BytesIO(data)).convert('RGBA'))
    assert np.any(rgba[..., 3][result.silhouette_mask] == 0)


def test_opaque_output_keeps_background(artwork):
    logo, config, _ = artwork
    result = MultiQRShapeGenerator().generate(logo, replace(config, transparent_background=False))
    assert np.all(np.asarray(result.image.convert('RGBA'))[..., 3] == 255)
