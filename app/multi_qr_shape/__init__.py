"""Isolated generator for complete QR codes packed inside image silhouettes."""

from .generator import MultiQRShapeGenerator, PayloadTooLargeError
from .models import MultiQRReport, QRPlacement, ShapeQRConfig, ShapeQRResult

__all__ = [
    "MultiQRShapeGenerator",
    "MultiQRReport",
    "PayloadTooLargeError",
    "QRPlacement",
    "ShapeQRConfig",
    "ShapeQRResult",
]
