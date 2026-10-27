"""Versioned, content-neutral appearance schema and complete saved-project contract."""
from __future__ import annotations
import inspect
from dataclasses import asdict
import json
import math
from PIL import ImageColor
from typing import Any, Literal, get_type_hints
from pydantic import BaseModel, ConfigDict, Field, create_model, model_validator, TypeAdapter
from app.engine.center_logo import generate_center_logo_qr
from app.engine.image_qr import ImageQRSettings
from app.multi_qr_shape.models import ShapeQRConfig

class StrictModel(BaseModel):
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)

# Share the renderer's existing parameter contract, excluding content and validation switches.
_signature = inspect.signature(generate_center_logo_qr)
_hints = get_type_hints(generate_center_logo_qr)
CenterSettings = create_model('CenterSettings', __config__=ConfigDict(extra='forbid', allow_inf_nan=False), **{
    name: (_hints[name], parameter.default) for name, parameter in _signature.parameters.items()
    if name not in {'payload', 'logo_image', 'verify_scannability', 'test_robustness'}
})

def validate_style_bounds(settings):
    """Bound allocations and reject malformed colors/gradients before persistence or jobs."""
    bounds = {'body_rounding': (0, .5), 'module_scale': (.2, 1), 'logo_size_ratio': (.05, .4),
        'logo_padding_modules': (0, 4), 'logo_border_width_px': (0, 30),
        'original_color_saturation': (0, 3), 'original_color_brightness': (0, 3),
        'original_color_contrast': (0, 3), 'original_color_smoothing': (0, 10), 'gradient_angle': (-360, 360)}
    for key, (minimum, maximum) in bounds.items():
        value = settings.get(key)
        if value is not None and (not math.isfinite(value) or not minimum <= value <= maximum):
            raise ValueError(f'{key} must be between {minimum} and {maximum}.')
    def color(value):
        if not isinstance(value, str) or len(value) > 32:
            raise ValueError('Use a valid opaque RGB color.')
        try: result = ImageColor.getrgb(value)
        except ValueError as exc: raise ValueError('Use a valid opaque RGB color.') from exc
        if len(result) != 3: raise ValueError('Use opaque RGB colors; transparency has its own setting.')
    for key in ('foreground_color', 'background_color', 'eye_frame_color', 'eye_ball_color',
                'logo_border_color', 'cta_text_color', 'cta_frame_bg_color', 'solid_color', 'remove_background_color'):
        if settings.get(key) is not None: color(settings[key])
    for key in ('gradient_colors', 'gradient_background_colors'):
        for value in settings.get(key) or []: color(value)
    stops = settings.get('gradient_stops')
    if settings.get('gradient_stops_json'):
        try: stops = json.loads(settings['gradient_stops_json'])
        except (ValueError, TypeError) as exc: raise ValueError('Gradient stops must be a JSON array.') from exc
    if stops is not None:
        if not isinstance(stops, list) or not 2 <= len(stops) <= 16:
            raise ValueError('Use 2-16 gradient stops.')
        for stop in stops:
            if not isinstance(stop, dict) or set(stop) != {'offset', 'color'}:
                raise ValueError('Gradient stops accept only offset and color.')
            offset = stop['offset']
            if not isinstance(offset, (int, float)) or not math.isfinite(offset) or not 0 <= offset <= 1:
                raise ValueError('Gradient offsets must be between 0 and 1.')
            color(stop['color'])
    if len(settings.get('cta_text', '')) > 200: raise ValueError('CTA text is limited to 200 characters.')


class ArtworkReferences(StrictModel):
    background: str | None = None
    center_logo: str | None = None
    silhouette_mask: str | None = None

class DesignSpec(StrictModel):
    treatment: Literal['classic_styled', 'center_logo', 'shape_silhouette', 'image_qr'] = 'classic_styled'
    settings: dict[str, Any] = Field(default_factory=dict)
    artwork: ArtworkReferences = Field(default_factory=ArtworkReferences)

    @model_validator(mode='after')
    def validate_appearance(self):
        if len(json.dumps(self.settings, allow_nan=False).encode()) > 48_000:
            raise ValueError('Appearance settings exceed 48 KiB.')
        if self.treatment == 'image_qr':
            self.settings = ImageQRSettings.model_validate(self.settings).model_dump(mode='json')
            if not self.artwork.background: raise ValueError('Image QR requires a background artwork reference.')
            if self.artwork.center_logo or self.artwork.silhouette_mask: raise ValueError('Background, center logo and silhouette artwork have distinct roles.')
        elif self.treatment in ('classic_styled', 'center_logo'):
            self.settings = CenterSettings.model_validate(self.settings).model_dump(mode='json')
            if not 300 <= self.settings['output_resolution'] <= 2048: raise ValueError('Saved/bulk rendering resolution must be 300-2048px.')
            if self.artwork.background or self.artwork.silhouette_mask: raise ValueError('This treatment only accepts center-logo artwork.')
            if self.treatment == 'classic_styled' and self.artwork.center_logo: raise ValueError('Classic treatment does not use a center logo.')
            if self.settings.get('qr_version') is not None and not 1 <= self.settings['qr_version'] <= 40: raise ValueError('QR version must be 1-40.')
            validate_style_bounds(self.settings)
            if self.settings['error_correction'].upper() not in {'L','M','Q','H'}: raise ValueError('Unsupported error correction.')
            if self.settings['fit_mode'] not in {'contain','crop'}: raise ValueError('fit_mode must be contain or crop.')
        else:
            allowed = set(ShapeQRConfig.__dataclass_fields__) - {'payload', 'skip_scan_validation'}
            if set(self.settings) - allowed: raise ValueError('Unsupported silhouette appearance setting.')
            checked = TypeAdapter(ShapeQRConfig).validate_python({'payload': 'schema-validation', **self.settings})
            dimensions = (checked.output_resolution,)*2 if isinstance(checked.output_resolution, int) else checked.output_resolution
            if not all(300 <= value <= 2048 for value in dimensions): raise ValueError('Saved/bulk rendering resolution must be 300-2048px.')
            if not 60 <= checked.effective_tile_size_px <= 512: raise ValueError('Saved/bulk silhouette tile size must be 60-512px after scaling.')
            strides = [checked.effective_tile_size_px - checked.overlap_px + gap for gap in (checked.effective_spacing_x_px, checked.effective_spacing_y_px)]
            if min(strides) < 20 or math.prod(math.ceil(value/stride)+2 for value,stride in zip(dimensions,strides)) > 1600:
                raise ValueError('Silhouette density exceeds the 1600-tile / 20px-stride processing bound.')
            if checked.antialias_scale > 8 or checked.mask_upscale_factor > 4: raise ValueError('Use at most 8x module antialiasing and 4x mask processing.')
            if not self.artwork.silhouette_mask: raise ValueError('Silhouette treatment requires a mask artwork reference.')
            if self.artwork.background or self.artwork.center_logo: raise ValueError('This treatment only accepts silhouette-mask artwork.')
            self.settings = {key:value for key,value in asdict(checked).items() if key not in {'payload', 'skip_scan_validation'}}
            validate_style_bounds(self.settings)
        return self

class ContentSpec(StrictModel):
    type: str
    data: dict[str, Any]

class DeliverySpec(StrictModel):
    mode: Literal['static', 'dynamic'] = 'static'
    dynamic_slug: str | None = Field(default=None, max_length=20)
    tier: Literal['free', 'pro'] = 'free'

class ExportPreferences(StrictModel):
    format: Literal['png','jpeg','webp','svg','pdf'] = 'png'
    width_mm: float = Field(100, ge=10, le=1000)

class ProjectDocument(StrictModel):
    schema_version: Literal[1] = 1
    content: ContentSpec
    delivery: DeliverySpec = Field(default_factory=DeliverySpec)
    render: DesignSpec
    export_settings: ExportPreferences = Field(default_factory=ExportPreferences)

class ProjectWrite(StrictModel):
    title: str = Field(min_length=1, max_length=120)
    document: ProjectDocument

class ProjectUpdate(ProjectWrite):
    expected_revision: int = Field(ge=1)

class TemplateWrite(StrictModel):
    title: str = Field(min_length=1, max_length=120)
    appearance: DesignSpec

class TemplateUpdate(TemplateWrite):
    expected_revision: int = Field(ge=1)
