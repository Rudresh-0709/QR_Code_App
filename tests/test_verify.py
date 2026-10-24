"""Unit tests for verify.py scannability and robustness checking."""

import numpy as np
from PIL import Image
import pytest

from app.engine.qr_matrix import generate_qr_matrix
from app.engine.compose import render_high_res_qr
from app.engine.verify import verify_qr_image


def test_verify_standard_qr():
    content = "https://example.com/c/abc123"
    qr = generate_qr_matrix(content, version=None, error_level="H")
    img = render_high_res_qr(qr.matrix, quiet_zone=4, min_resolution=800)

    res = verify_qr_image(img, expected_text=content, test_robustness=True)

    assert res.scannable == True
    assert res.matches_expected == True
    assert res.pyzbar_success == True
    assert res.decoded_text.strip() == content.strip()
    # Check robustness
    assert res.robustness.scale_300px == True
    assert res.robustness.slight_blur == True
    assert res.robustness.slight_rotation == True
    assert res.robustness.phone_camera == True


def test_verify_unscannable_noise():
    noise = np.random.randint(0, 255, size=(400, 400, 3), dtype=np.uint8)
    img = Image.fromarray(noise)

    res = verify_qr_image(img, test_robustness=False)
    assert res.scannable == False
    assert res.pyzbar_success == False
    assert res.opencv_success == False


def test_robustness_checks_run_even_when_base_image_does_not_decode():
    image = Image.new("RGB", (320, 320), "white")
    result = verify_qr_image(image, expected_text="https://example.com/c/abc123", test_robustness=True)
    assert not result.scannable
    assert set(result.robustness.decoder_results) == {
        "scale_600px", "scale_300px", "slight_blur", "slight_rotation", "phone_camera"
    }
    assert not any((result.robustness.scale_600px, result.robustness.scale_300px,
                    result.robustness.slight_blur, result.robustness.slight_rotation,
                    result.robustness.phone_camera))
