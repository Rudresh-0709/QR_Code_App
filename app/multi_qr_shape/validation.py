"""Comprehensive real scan validation across full image, multiscale, blur, and crop conditions."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageColor, ImageFilter

from .models import QRPlacement
from .qr import MiniQR


def validate_placements(
    placements: list[QRPlacement],
    placement_mask: np.ndarray,
) -> tuple[int, int]:
    height, width = placement_mask.shape
    mask_integral = cv2.integral(placement_mask.astype(np.uint8), sdepth=cv2.CV_64F)
    boundary_violations = 0
    overlap_count = 0
    ordered = sorted(placements, key=lambda item: (item.y, item.x))
    previous: list[QRPlacement] = []
    for item in ordered:
        if (
            item.x < 0
            or item.y < 0
            or item.right > width
            or item.bottom > height
            or _rect_sum(mask_integral, item.x, item.y, item.size_px, item.size_px)
            != item.size_px * item.size_px
        ):
            boundary_violations += 1
        previous = [other for other in previous if other.bottom > item.y]
        if any(item.x < other.right and other.x < item.right for other in previous):
            overlap_count += 1
        previous.append(item)
    return boundary_violations, overlap_count


def _rect_sum(integral: np.ndarray, x: int, y: int, width: int, height: int) -> int:
    if x < 0 or y < 0 or y + height >= integral.shape[0] or x + width >= integral.shape[1]:
        return -1
    return int(
        integral[y + height, x + width]
        - integral[y, x + width]
        - integral[y + height, x]
        + integral[y, x]
    )


@dataclass
class ScanConditionResult:
    condition: str
    decoder: str
    matched: bool
    decoded_text: str = ""


@dataclass
class UniversalScanReport:
    scan_status: str  # "verified_full_image" | "verified_crop_only" | "unverified"
    whole_image_scannable: bool
    crop_scannable: bool
    multiscale_scannable: bool
    blur_resilient: bool
    robustness_score: float  # 0.0 to 1.0
    decoders: list[str]
    conditions_tested: list[str]
    successful_conditions: list[str]
    codes: list[dict[str, Any]] = field(default_factory=list)
    decoder_states: dict[str, str] = field(default_factory=dict)


class QRScanValidator:
    """Validate full rendered artwork, simulated phone distances, lens blur, and crops."""

    def __init__(self) -> None:
        self._decoders: list[tuple[str, Any]] = []
        self._states: dict[str, str] = {}
        try:
            from pyzbar.pyzbar import decode, ZBarSymbol
            self._decoders.append(("pyzbar", (decode, ZBarSymbol.QRCODE)))
        except Exception:
            pass
        try:
            import zxingcpp
            self._decoders.append(("zxing_cpp", (zxingcpp, zxingcpp.BarcodeFormat.QRCode)))
        except Exception:
            pass
        try:
            self._decoders.append(("opencv", cv2.QRCodeDetector()))
        except Exception:
            pass

    @property
    def decoder_names(self) -> list[str]:
        return [name for name, _ in self._decoders]

    def _decode_image(self, name: str, decoder: Any, image: Image.Image) -> str:
        try:
            value = self._decode_image_impl(name, decoder, image)
            state = "passed" if value and value == getattr(self, "_expected", None) else "mismatch" if value else "failed"
            if self._states.get(name) != "passed":
                self._states[name] = state
            return value
        except Exception:
            if self._states.get(name) != "passed":
                self._states[name] = "error"
            raise

    def _decode_image_impl(self, name: str, decoder: Any, image: Image.Image) -> str:
        # Decoders are dramatically faster when provided single-channel luminance / grayscale
        gray = image if image.mode == "L" else image.convert("L")
        if name == "pyzbar":
            dec_fn, sym = decoder
            results = dec_fn(gray, symbols=[sym])
            return results[0].data.decode("utf-8", errors="replace") if results else ""
        if name == "zxing_cpp":
            dec_fn, fmt = decoder
            results = dec_fn.read_barcodes(gray, formats=fmt)
            return results[0].text if results else ""
        pixels = np.asarray(gray)
        decoded, _, _ = decoder.detectAndDecode(pixels)
        return decoded or ""

    def verify_rendered_artwork(
        self,
        artwork: Image.Image,
        expected_payload: str,
        functional_box: tuple[int, int, int, int] | None = None,
        candidate_boxes: list[tuple[int, int, int, int]] | None = None,
    ) -> UniversalScanReport:
        """Thoroughly evaluate actual rendered artwork under mobile capture conditions."""
        if not self._decoders:
            return UniversalScanReport(
                scan_status="validation_unavailable",
                whole_image_scannable=False,
                crop_scannable=False,
                multiscale_scannable=False,
                blur_resilient=False,
                robustness_score=0.0,
                decoders=[],
                conditions_tested=[],
                successful_conditions=[],
            )

        self._states = {}
        self._expected = expected_payload
        # Composite artwork on white background for testing optical contrast
        if artwork.mode == "RGBA":
            white_bg = Image.new("RGBA", artwork.size, (255, 255, 255, 255))
            full_gray = Image.alpha_composite(white_bg, artwork).convert("L")
        else:
            full_gray = artwork.convert("L")

        conditions_tested: list[str] = []
        successful_conditions: set[str] = set()

        # 1. Condition: Crop region of functional QR or candidate boxes (fastest, ~2ms)
        crop_success = False
        boxes_to_test = []
        if functional_box is not None:
            boxes_to_test.append(functional_box)
        elif candidate_boxes:
            boxes_to_test.extend(candidate_boxes[:2])

        for bx, by, bw, bh in boxes_to_test:
            cond_crop_key = f"crop_{bx}_{by}"
            conditions_tested.append(cond_crop_key)
            crop = full_gray.crop((bx, by, bx + bw, by + bh))
            for name, dec in self._decoders:
                try:
                    res = self._decode_image(name, dec, crop)
                    if res == expected_payload:
                        successful_conditions.add(cond_crop_key)
                        crop_success = True
                        break
                except Exception:
                    pass
            if crop_success:
                break

        # 2. Condition: Full Image scanning
        conditions_tested.append("full_image_100")
        scan_canvas = full_gray
        # For high-res canvases (>750px), bilinear downscale to 750px mirrors phone sensor distance and decodes in ~40ms
        if max(full_gray.width, full_gray.height) > 750:
            scale_factor = 750.0 / max(full_gray.width, full_gray.height)
            scan_canvas = full_gray.resize(
                (int(full_gray.width * scale_factor), int(full_gray.height * scale_factor)),
                Image.Resampling.BILINEAR,
            )

        for name, dec in self._decoders:
            try:
                res = self._decode_image(name, dec, scan_canvas)
                if res == expected_payload:
                    successful_conditions.add("full_image_100")
                    break
            except Exception:
                pass

        if "full_image_100" not in successful_conditions and scan_canvas is not full_gray:
            for name, dec in self._decoders:
                try:
                    res = self._decode_image(name, dec, full_gray)
                    if res == expected_payload:
                        successful_conditions.add("full_image_100")
                        break
                except Exception:
                    pass

        # 3. Condition: Multi-scale downsampling (0.75x and 0.5x, mobile camera distance)
        for scale in [0.75, 0.50]:
            cond_key = f"multiscale_{int(scale * 100)}"
            conditions_tested.append(cond_key)
            w = max(100, round(full_gray.width * scale))
            h = max(100, round(full_gray.height * scale))
            scaled_img = full_gray.resize((w, h), Image.Resampling.BILINEAR)
            for name, dec in self._decoders:
                try:
                    res = self._decode_image(name, dec, scaled_img)
                    if res == expected_payload:
                        successful_conditions.add(cond_key)
                        break
                except Exception:
                    pass

        # 4. Condition: Simulated lens defocus / optical blur
        conditions_tested.append("optical_blur_sim")
        if functional_box is not None:
            bx, by, bw, bh = functional_box
            blur_target = full_gray.crop((bx, by, bx + bw, by + bh)).filter(ImageFilter.GaussianBlur(radius=0.75))
        else:
            blur_target = full_gray.resize(
                (min(500, full_gray.width), min(500, full_gray.height)),
                Image.Resampling.BILINEAR,
            ).filter(ImageFilter.GaussianBlur(radius=0.75))

        for name, dec in self._decoders:
            try:
                res = self._decode_image(name, dec, blur_target)
                if res == expected_payload:
                    successful_conditions.add("optical_blur_sim")
                    break
            except Exception:
                pass

        whole_image_scannable = "full_image_100" in successful_conditions
        multiscale_scannable = any("multiscale" in c for c in successful_conditions)
        blur_resilient = "optical_blur_sim" in successful_conditions

        # Robustness score across tested conditions
        robustness = round(len(successful_conditions) / max(1, len(conditions_tested)), 2)

        if whole_image_scannable:
            scan_status = "verified_full_image"
        elif crop_success:
            scan_status = "verified_crop_only"
        elif self._states and all(value == "error" for value in self._states.values()):
            scan_status = "validation_error"
        else:
            scan_status = "unverified"

        return UniversalScanReport(
            scan_status=scan_status,
            whole_image_scannable=whole_image_scannable,
            crop_scannable=crop_success,
            multiscale_scannable=multiscale_scannable,
            blur_resilient=blur_resilient,
            robustness_score=robustness,
            decoders=list(self._states),
            conditions_tested=conditions_tested,
            successful_conditions=sorted(successful_conditions),
            codes=[{"matched": whole_image_scannable or crop_success}],
            decoder_states=dict(self._states),
        )

    def verify(
        self,
        image: Image.Image,
        placements: list[QRPlacement],
        expected_payload: str,
    ) -> dict[str, Any]:
        """Backward-compatible crop verification interface for existing tests."""
        if not placements:
            return {
                "status": "not_performed",
                "attempted": 0,
                "successful": 0,
                "failed": 0,
                "decoders": self.decoder_names,
                "codes": [],
            }
        successful = 0
        per_code: list[dict[str, Any]] = []
        for item in placements:
            crop = image.crop((item.x, item.y, item.right, item.bottom)).convert("RGB")
            decoded_by: list[str] = []
            for name, decoder in self._decoders:
                try:
                    decoded = self._decode_image(name, decoder, crop)
                except Exception:
                    decoded = ""
                if decoded == expected_payload:
                    decoded_by.append(name)
            matched = bool(decoded_by)
            successful += int(matched)
            per_code.append({"x": item.x, "y": item.y, "size_px": item.size_px, "matched": matched, "decoded_by": decoded_by})

        attempted = len(placements)
        failed = attempted - successful
        status = "verified" if failed == 0 else "failed"
        return {
            "status": status,
            "attempted": attempted,
            "successful": successful,
            "failed": failed,
            "decoders": self.decoder_names,
            "codes": per_code,
        }


def validate_quiet_zone(qr: MiniQR) -> bool:
    matrix = qr.with_quiet_zone()
    quiet = qr.quiet_zone_modules
    if quiet == 0:
        return True
    return not bool(
        np.any(matrix[:quiet, :])
        or np.any(matrix[-quiet:, :])
        or np.any(matrix[:, :quiet])
        or np.any(matrix[:, -quiet:])
    )
