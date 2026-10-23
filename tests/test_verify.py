"""Unit tests for verify.py scannability and robustness checking."""

import numpy as np
from PIL import Image
import pytest

from app.engine.qr_matrix import generate_qr_matrix
from app.engine.compose import render_high_res_qr
from app.engine.verify import verify_qr_image


def test_verify_standard_qr():
    content = "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:John Doe\r\nTEL:123456\r\nEND:VCARD\r\n"
    # Auto version fits content at level H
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


def test_verify_unscannable_noise():
    # Random noise image should not scan
    noise = np.random.randint(0, 255, size=(400, 400, 3), dtype=np.uint8)
    img = Image.fromarray(noise)

    res = verify_qr_image(img, test_robustness=False)
    assert res.scannable == False
    assert res.pyzbar_success == False
    assert res.opencv_success == False
