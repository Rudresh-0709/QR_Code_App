"""Deterministic image preparation and QR/background composition. No artwork generation."""
from __future__ import annotations
import base64
import io
import warnings
import xml.etree.ElementTree as ET
from typing import Literal
from PIL import Image, ImageColor, ImageEnhance, ImageOps
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.engine.center_logo import generate_center_logo_qr
from app.engine.vector_canvas import compose_svg, raster_element
from app.engine.verify import VerificationResult, verify_qr_image

MAX_UPLOAD_BYTES = 8 * 1024 * 1024
MAX_IMAGE_PIXELS = 16_000_000


class ImageQRSettings(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    width: int = Field(900, ge=300, le=2048)
    height: int = Field(900, ge=300, le=2048)
    fit: Literal["contain", "cover"] = "cover"
    image_x: float = Field(0.5, ge=0, le=1)
    image_y: float = Field(0.5, ge=0, le=1)
    brightness: float = Field(1, ge=0, le=2)
    contrast: float = Field(1, ge=0, le=2)
    canvas_color: str = "#FFFFFF"
    qr_size: int = Field(500, ge=300, le=2000)
    qr_x: float = Field(0.5, ge=0, le=1)
    qr_y: float = Field(0.5, ge=0, le=1)
    plate_color: str = "#FFFFFF"
    plate_opacity: float = Field(1, ge=0, le=1)
    plate_padding: int = Field(12, ge=0, le=64)
    foreground_color: str = "#000000"
    error_correction: Literal["L", "M", "Q", "H"] = "H"

    @model_validator(mode="after")
    def fits_canvas(self):
        if self.qr_size + 2 * self.plate_padding > min(self.width, self.height):
            raise ValueError("QR size plus plate padding must fit the canvas; reduce QR size or enlarge the canvas.")
        for value in (self.canvas_color, self.plate_color, self.foreground_color):
            if len(value) != 7 or not value.startswith("#"):
                raise ValueError("Use opaque #RRGGBB colors.")
            ImageColor.getrgb(value)
        return self


def prepare_image(data: bytes):
    if not data or len(data) > MAX_UPLOAD_BYTES:
        raise ValueError("Upload a nonempty PNG, JPEG or WebP of at most 8 MiB.")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as source:
                if source.format not in ("PNG", "JPEG", "WEBP"):
                    raise ValueError("Only PNG, JPEG and WebP artwork is supported; SVG/animated files are not accepted.")
                if source.width * source.height > MAX_IMAGE_PIXELS or getattr(source, "n_frames", 1) != 1:
                    raise ValueError("Use a single-frame image of at most 16 megapixels.")
                source.verify()
            with Image.open(io.BytesIO(data)) as source:
                image = ImageOps.exif_transpose(source).convert("RGBA")
                image.info.clear()
        # Canonical bytes remove metadata and embedded file profiles.
        buffer = io.BytesIO()
        image.save(buffer, format="PNG")
        if len(buffer.getvalue()) > 32 * 1024 * 1024:
            raise ValueError("Prepared image exceeds the 32 MiB artwork limit; resize before upload.")
        return image, buffer.getvalue()
    except (OSError, SyntaxError, EOFError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise ValueError("Image could not be decoded safely. Upload a smaller, valid PNG/JPEG/WebP.") from exc


def compose_image_qr(payload: str, background: Image.Image, settings: ImageQRSettings, *, check: Literal["none", "quick", "full"] = "full"):
    if check not in ("none", "quick", "full"):
        raise ValueError("Unknown validation level.")
    requested = settings.model_dump()
    base = Image.new("RGBA", (settings.width, settings.height), settings.canvas_color)
    source = background.convert("RGBA")
    alpha = source.getchannel("A")
    source = ImageEnhance.Brightness(source).enhance(settings.brightness)
    source = ImageEnhance.Contrast(source).enhance(settings.contrast)
    source.putalpha(alpha)
    if settings.fit == "cover":
        fitted = ImageOps.fit(source, base.size, method=Image.Resampling.LANCZOS, centering=(settings.image_x, settings.image_y))
        image_box = [0, 0, *base.size]
        scale = max(base.width/source.width, base.height/source.height)
        crop_w, crop_h = base.width/scale, base.height/scale
        crop_box = [(source.width-crop_w)*settings.image_x, (source.height-crop_h)*settings.image_y, crop_w, crop_h]
    else:
        fitted = ImageOps.contain(source, base.size, method=Image.Resampling.LANCZOS)
        crop_box = [0, 0, *source.size]
        image_box = [round((base.width - fitted.width) * settings.image_x), round((base.height - fitted.height) * settings.image_y), fitted.width, fitted.height]
    base.alpha_composite(fitted, tuple(image_box[:2]))
    # Light DATA cells may show the prepared image/plate. Functional light cells and the
    # external four-module quiet zone remain opaque, and no dark encoded cell is removed.
    qr, qr_report = generate_center_logo_qr(payload, output_resolution=settings.qr_size,
        foreground_color=settings.foreground_color, background_color="#FFFFFF", transparent_background=True,
        body_style="square", eye_frame_style="square", eye_ball_style="square", error_correction=settings.error_correction,
        verify_scannability=False)
    margin = settings.plate_padding
    if max(qr.size) + 2 * margin > min(base.size):
        raise ValueError("The payload requires a larger QR footprint than fits this composition. Increase the canvas or shorten the content.")
    x = margin + round((base.width - 2 * margin - qr.width) * settings.qr_x)
    y = margin + round((base.height - 2 * margin - qr.height) * settings.qr_y)
    from PIL import ImageDraw
    plate = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ImageDraw.Draw(plate).rectangle((x-margin, y-margin, x+qr.width+margin-1, y+qr.height+margin-1),
        fill=(*ImageColor.getrgb(settings.plate_color), round(255 * settings.plate_opacity)))
    parts = [raster_element(base), f'<rect x="{x-margin}" y="{y-margin}" width="{qr.width+2*margin}" height="{qr.height+2*margin}" fill="{settings.plate_color}" fill-opacity="{round(255*settings.plate_opacity)/255}"/>']
    root = ET.fromstring(qr_report["svg_data"])
    geometry = "".join(ET.tostring(child, encoding="unicode") for child in root)
    parts.append(f'<g transform="translate({x} {y})">{geometry}</g>')
    base = Image.alpha_composite(base, plate)
    base.alpha_composite(qr, (x, y))
    validation = (verify_qr_image(base, payload, test_robustness=check == "full") if check != "none" else
                  VerificationResult(False, "", False, False, matches_expected=False, status="not_checked"))
    applied = {**requested, "qr_size": qr.width, "qr_box": [x, y, *qr.size], "image_box": image_box, "source_crop_box": crop_box,
               "quiet_zone_modules": 4, "functional_regions_protected": True}
    adjustments = []
    if qr.width != settings.qr_size:
        adjustments.append(f"QR size quantized from {settings.qr_size}px to {qr.width}px for complete modules.")
    limitations = ["Software checks do not guarantee physical-phone scanning.", "The background is embedded raster artwork; QR geometry is vector."]
    if check != "none" and not validation.scannable:
        limitations.append("Final composite did not decode the intended content. Increase white plate opacity, increase QR size or reduce background contrast.")
    report = {"mode": "image_qr", "treatment": "image_qr", "payload": payload, "dimensions": list(base.size), "output_size": list(base.size),
              "requested_settings": requested, "applied_settings": applied, "reported_adjustments": adjustments,
              "validation": validation.to_dict(), "scan_status": validation.status, "scannable": validation.scannable,
              "qr_version": qr_report["qr_version"], "error_correction": settings.error_correction,
              "embedded_raster_artwork": True, "vector_qr": True, "limitations": limitations}
    return base, compose_svg(parts, base.width, base.height), report
