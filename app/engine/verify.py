"""Module for verifying QR scannability using pyzbar and OpenCV QRCodeDetector,
including robustness testing against downscaling, blurring, rotation,
and simulated phone-camera captures (perspective warp + sensor noise + JPEG compression).
"""

from dataclasses import dataclass, field
from typing import Optional, Dict, Any, Union
import numpy as np
from PIL import Image
import cv2
from pyzbar.pyzbar import decode as pyzbar_decode
try:
    import zxingcpp
except ImportError:  # Allows source installs before optional native wheel is available.
    zxingcpp = None
ZXING_AVAILABLE = zxingcpp is not None


@dataclass
class RobustnessReport:
    scale_600px: bool = False
    scale_300px: bool = False
    slight_blur: bool = False
    slight_rotation: bool = False
    phone_camera: bool = False
    decoder_results: Dict[str, Dict[str, bool]] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "scale_600px": self.scale_600px,
            "scale_300px": self.scale_300px,
            "slight_blur": self.slight_blur,
            "slight_rotation": self.slight_rotation,
            "phone_camera": self.phone_camera,
            "decoder_results": self.decoder_results,
        }


@dataclass
class VerificationResult:
    scannable: bool
    decoded_text: str
    pyzbar_success: bool
    opencv_success: bool
    zxing_success: bool = False
    matches_expected: bool = True
    robustness: RobustnessReport = field(default_factory=RobustnessReport)
    decoders_tested: list[str] = field(default_factory=list)
    decoders_passed: list[str] = field(default_factory=list)
    status: str = "scan_checks_failed"
    robustness_score: float = 0.0

    def to_dict(self) -> Dict[str, Any]:
        return {
            "scannable": self.scannable,
            "status": self.status,
            "decoded_text": self.decoded_text,
            "pyzbar_success": self.pyzbar_success,
            "opencv_success": self.opencv_success,
            "zxing_success": self.zxing_success,
            "matches_expected": self.matches_expected,
            "decoders_tested": self.decoders_tested,
            "decoders_passed": self.decoders_passed,
            "robustness_score": self.robustness_score,
            "robustness": self.robustness.to_dict(),
        }


Tuple_Text_Success = tuple[str, bool, bool]


def _decode_single(image_bgr: np.ndarray) -> Tuple_Text_Success:
    """Helper to attempt decoding an image with pyzbar and OpenCV."""
    text = ""
    pyzbar_ok = False
    opencv_ok = False

    # 1. pyzbar
    try:
        results = pyzbar_decode(image_bgr)
        if results:
            text = results[0].data.decode("utf-8", errors="replace")
            pyzbar_ok = True
    except Exception:
        pyzbar_ok = False

    # 2. OpenCV QRCodeDetector
    try:
        detector = cv2.QRCodeDetector()
        cv_text, points, _ = detector.detectAndDecode(image_bgr)
        if cv_text:
            opencv_ok = True
            if not text:
                text = cv_text
        else:
            # Multi-detector fallback
            ret, info, _, _ = detector.detectAndDecodeMulti(image_bgr)
            if ret and info and info[0]:
                opencv_ok = True
                if not text:
                    text = info[0]
    except Exception:
        opencv_ok = False

    return text, pyzbar_ok, opencv_ok


def _decode_zxing(image_bgr: np.ndarray) -> str:
    if zxingcpp is None:
        return ""
    try:
        results = zxingcpp.read_barcodes(cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB))
        return results[0].text if results else ""
    except Exception:
        return ""


def _decode_all(image_bgr: np.ndarray) -> Dict[str, str]:
    found = {"pyzbar": "", "opencv": "", "zxing_cpp": _decode_zxing(image_bgr)}
    try:
        results = pyzbar_decode(image_bgr)
        if results:
            found["pyzbar"] = results[0].data.decode("utf-8", errors="replace")
    except Exception:
        pass
    try:
        detector = cv2.QRCodeDetector()
        value, _, _ = detector.detectAndDecode(image_bgr)
        if value:
            found["opencv"] = value
        else:
            ok, values, _, _ = detector.detectAndDecodeMulti(image_bgr)
            if ok and values and values[0]:
                found["opencv"] = values[0]
    except Exception:
        pass
    return found


def _has_expected(texts: Dict[str, str], expected_text: Optional[str]) -> bool:
    values = [value for value in texts.values() if value]
    if expected_text is None:
        return bool(values)
    expected = expected_text.replace("\r\n", "\n").strip()
    return any(value.replace("\r\n", "\n").strip() == expected for value in values)


def _decoder_matches(texts: Dict[str, str], expected_text: Optional[str]) -> Dict[str, bool]:
    if expected_text is None:
        return {name: bool(value) for name, value in texts.items()}
    expected = expected_text.replace("\r\n", "\n").strip()
    return {name: bool(value) and value.replace("\r\n", "\n").strip() == expected for name, value in texts.items()}


def verify_qr_image(
    image: Union[Image.Image, np.ndarray],
    expected_text: Optional[str] = None,
    test_robustness: bool = True,
) -> VerificationResult:
    """Decode a QR image using pyzbar and OpenCV, testing robustness.

    Args:
        image: PIL Image or numpy BGR/RGB array.
        expected_text: Optional string to verify that decoded text matches exactly.
        test_robustness: If True, tests 300px scale, blur, rotation, and simulated phone camera.

    Returns:
        VerificationResult with scan results and robustness breakdown.
    """
    if isinstance(image, Image.Image):
        img_np = np.array(image.convert("RGB"))
        img_bgr = cv2.cvtColor(img_np, cv2.COLOR_RGB2BGR)
    elif isinstance(image, np.ndarray):
        if image.ndim == 2:
            img_bgr = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
        elif image.shape[2] == 4:
            img_bgr = cv2.cvtColor(image, cv2.COLOR_RGBA2BGR)
        else:
            img_bgr = image
    else:
        raise ValueError("Unsupported image type for verification.")

    # Primary decode
    decoded_text, pyzbar_ok, opencv_ok = _decode_single(img_bgr)
    primary_texts = _decode_all(img_bgr)
    zxing_text = primary_texts["zxing_cpp"]
    if expected_text is not None:
        norm_expected = expected_text.replace("\r\n", "\n").strip()
        exact = {name: value.replace("\r\n", "\n").strip() == norm_expected for name, value in primary_texts.items()}
        pyzbar_ok, opencv_ok, zxing_ok = exact["pyzbar"], exact["opencv"], exact["zxing_cpp"]
        scannable = any(exact.values())
        if scannable:
            decoded_text = norm_expected
    else:
        zxing_ok = bool(zxing_text)
        scannable = pyzbar_ok or opencv_ok or zxing_ok

    matches = True
    if expected_text is not None:
        if scannable:
            decoded_candidates = [v for v in primary_texts.values() if v]
            matches = any(t.replace("\r\n", "\n").strip() == expected_text.replace("\r\n", "\n").strip() for t in decoded_candidates)
        else:
            matches = False

    robustness = RobustnessReport()
    if test_robustness:
        h, w = img_bgr.shape[:2]

        # 1. Scale down to 600px and 300px; require exact payload when supplied.
        scaled600 = cv2.resize(img_bgr, (600, 600), interpolation=cv2.INTER_AREA)
        d600 = _decode_all(scaled600)
        r600 = _decoder_matches(d600, expected_text)
        robustness.decoder_results["scale_600px"] = r600
        robustness.scale_600px = any(r600.values())
        scaled = cv2.resize(img_bgr, (300, 300), interpolation=cv2.INTER_AREA)
        d300 = _decode_all(scaled)
        r300 = _decoder_matches(d300, expected_text)
        robustness.decoder_results["scale_300px"] = r300
        robustness.scale_300px = any(r300.values())

        # 2. Slight Gaussian blur (sigma=0.8)
        blurred = cv2.GaussianBlur(img_bgr, (3, 3), 0.8)
        db = _decode_all(blurred)
        rb = _decoder_matches(db, expected_text)
        robustness.decoder_results["slight_blur"] = rb
        robustness.slight_blur = any(rb.values())

        # 3. Slight rotation (3.5 degrees)
        center = (w // 2, h // 2)
        rot_mat = cv2.getRotationMatrix2D(center, 3.5, 1.0)
        rotated = cv2.warpAffine(img_bgr, rot_mat, (w, h), borderValue=(255, 255, 255))
        dr = _decode_all(rotated)
        rr = _decoder_matches(dr, expected_text)
        robustness.decoder_results["slight_rotation"] = rr
        robustness.slight_rotation = any(rr.values())

        # 4. Simulated phone-camera test (perspective warp + sensor noise + JPEG compression quality 60)
        try:
            src = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
            dst = np.float32([
                [0.03 * w, 0.04 * h],
                [0.97 * w, 0.02 * h],
                [0.95 * w, 0.96 * h],
                [0.05 * w, 0.98 * h],
            ])
            p_mat = cv2.getPerspectiveTransform(src, dst)
            warped = cv2.warpPerspective(img_bgr, p_mat, (w, h), borderValue=(255, 255, 255))

            # Camera noise
            noise = np.random.normal(0, 6, warped.shape).astype(np.float32)
            noisy = np.clip(warped.astype(np.float32) + noise, 0, 255).astype(np.uint8)

            # JPEG compression at quality 60
            _, enc_jpg = cv2.imencode(".jpg", noisy, [int(cv2.IMWRITE_JPEG_QUALITY), 60])
            phone_cam_img = cv2.imdecode(enc_jpg, cv2.IMREAD_COLOR)

            dp = _decode_all(phone_cam_img)
            rp = _decoder_matches(dp, expected_text)
            robustness.decoder_results["phone_camera"] = rp
            robustness.phone_camera = any(rp.values())
        except Exception:
            robustness.phone_camera = False

    decoders_tested = ["pyzbar", "opencv"]
    if zxingcpp is not None:
        decoders_tested.append("zxing-cpp")

    decoders_passed = []
    if pyzbar_ok:
        decoders_passed.append("pyzbar")
    if opencv_ok:
        decoders_passed.append("opencv")
    if zxing_ok:
        decoders_passed.append("zxing-cpp")

    is_overall_scannable = bool(scannable and matches)

    robustness_score = 0.0
    if test_robustness:
        tests = [
            robustness.scale_600px,
            robustness.scale_300px,
            robustness.slight_blur,
            robustness.slight_rotation,
            robustness.phone_camera,
        ]
        robustness_score = round(sum(1.0 for t in tests if t) / len(tests), 2)
    elif is_overall_scannable:
        robustness_score = 1.0

    if not is_overall_scannable:
        status = "scan_checks_failed"
    elif test_robustness and robustness_score < 0.8:
        status = "limited_scan_reliability"
    else:
        status = "software_checks_passed"

    return VerificationResult(
        scannable=is_overall_scannable,
        decoded_text=decoded_text,
        pyzbar_success=pyzbar_ok,
        opencv_success=opencv_ok,
        zxing_success=zxing_ok,
        matches_expected=matches,
        robustness=robustness,
        decoders_tested=decoders_tested,
        decoders_passed=decoders_passed,
        status=status,
        robustness_score=robustness_score,
    )
