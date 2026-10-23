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


@dataclass
class RobustnessReport:
    scale_300px: bool = False
    slight_blur: bool = False
    slight_rotation: bool = False
    phone_camera: bool = False

    def to_dict(self) -> Dict[str, bool]:
        return {
            "scale_300px": self.scale_300px,
            "slight_blur": self.slight_blur,
            "slight_rotation": self.slight_rotation,
            "phone_camera": self.phone_camera,
        }


@dataclass
class VerificationResult:
    scannable: bool
    decoded_text: str
    pyzbar_success: bool
    opencv_success: bool
    matches_expected: bool = True
    robustness: RobustnessReport = field(default_factory=RobustnessReport)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "scannable": self.scannable,
            "decoded_text": self.decoded_text,
            "pyzbar_success": self.pyzbar_success,
            "opencv_success": self.opencv_success,
            "matches_expected": self.matches_expected,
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
    scannable = pyzbar_ok or opencv_ok

    matches = True
    if expected_text is not None:
        if scannable:
            norm_decoded = decoded_text.replace("\r\n", "\n").strip()
            norm_expected = expected_text.replace("\r\n", "\n").strip()
            matches = norm_decoded == norm_expected
        else:
            matches = False

    robustness = RobustnessReport()
    if test_robustness and scannable:
        h, w = img_bgr.shape[:2]

        # 1. Scale down to 300px
        scaled = cv2.resize(img_bgr, (300, 300), interpolation=cv2.INTER_AREA)
        _, pz_s, cv_s = _decode_single(scaled)
        robustness.scale_300px = pz_s or cv_s

        # 2. Slight Gaussian blur (sigma=0.8)
        blurred = cv2.GaussianBlur(img_bgr, (3, 3), 0.8)
        _, pz_b, cv_b = _decode_single(blurred)
        robustness.slight_blur = pz_b or cv_b

        # 3. Slight rotation (3.5 degrees)
        center = (w // 2, h // 2)
        rot_mat = cv2.getRotationMatrix2D(center, 3.5, 1.0)
        rotated = cv2.warpAffine(img_bgr, rot_mat, (w, h), borderValue=(255, 255, 255))
        _, pz_r, cv_r = _decode_single(rotated)
        robustness.slight_rotation = pz_r or cv_r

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

            _, pz_p, cv_p = _decode_single(phone_cam_img)
            robustness.phone_camera = pz_p or cv_p
        except Exception:
            robustness.phone_camera = False

    return VerificationResult(
        scannable=scannable and matches,
        decoded_text=decoded_text,
        pyzbar_success=pyzbar_ok,
        opencv_success=opencv_ok,
        matches_expected=matches,
        robustness=robustness,
    )
