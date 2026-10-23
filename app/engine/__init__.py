"""Logo QR Card core engine modules."""

from app.engine.vcard import ContactData, build_vcard, escape_vcard_text
from app.engine.mask import load_image_from_bytes, process_logo_mask, crop_mask_to_content
from app.engine.qr_matrix import generate_qr_matrix, QRMatrixInfo, get_reserved_pattern_mask
from app.engine.compose import (
    fit_mask_to_grid,
    compose_qr_grid,
    render_contrast_qr,
    render_high_res_qr,
    calculate_shape_visibility,
    export_svg,
    parse_color,
    blend_tint_color,
)
from app.engine.verify import verify_qr_image, VerificationResult, RobustnessReport
from app.engine.auto_tune import auto_tune_qr, AutoTuneResult

__all__ = [
    "ContactData",
    "build_vcard",
    "escape_vcard_text",
    "load_image_from_bytes",
    "process_logo_mask",
    "crop_mask_to_content",
    "generate_qr_matrix",
    "QRMatrixInfo",
    "get_reserved_pattern_mask",
    "fit_mask_to_grid",
    "compose_qr_grid",
    "render_contrast_qr",
    "render_high_res_qr",
    "calculate_shape_visibility",
    "export_svg",
    "parse_color",
    "blend_tint_color",
    "verify_qr_image",
    "VerificationResult",
    "RobustnessReport",
    "auto_tune_qr",
    "AutoTuneResult",
]
