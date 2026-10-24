"""Unit tests for QR matrix generation and reserved pattern detection."""

import numpy as np
import pytest

from app.engine.qr_matrix import (generate_qr_matrix, get_reserved_pattern_mask,
    build_data_bitstream, build_steered_qr_matrix, steer_padding_to_mask,
    build_steered_token_data_bitstream, build_steered_token_qr_matrix)


def test_generate_qr_matrix_auto_version():
    info = generate_qr_matrix("HELLO WORLD", version=None, error_level="H")
    assert info.version >= 1
    assert info.error_level == "H"
    assert info.matrix.shape[0] == 17 + 4 * info.version
    assert info.matrix.dtype == bool


def test_generate_qr_matrix_forced_version():
    info = generate_qr_matrix("HELLO WORLD", version=5, error_level="H")
    assert info.version == 5
    assert info.size == 17 + 4 * 5  # 37
    assert info.matrix.shape == (37, 37)


def test_reserved_pattern_mask():
    mask = get_reserved_pattern_mask(version=1)
    assert mask.shape == (21, 21)

    # Top-left finder pattern and separator (8x8) must all be True
    assert np.all(mask[0:8, 0:8] == True)

    # Top-right finder pattern (8x8) must be True
    assert np.all(mask[0:8, 13:21] == True)

    # Bottom-left finder pattern (8x8) must be True
    assert np.all(mask[13:21, 0:8] == True)

    # Timing patterns
    assert np.all(mask[6, 8:13] == True)  # Horizontal timing pattern between finders
    assert np.all(mask[8:13, 6] == True)  # Vertical timing pattern between finders


def test_reserved_mask_higher_version():
    # Version 7 has alignment patterns and version information blocks
    mask = get_reserved_pattern_mask(version=7)
    width = 17 + 4 * 7  # 45
    assert mask.shape == (45, 45)
    # Check that reserved cells exist
    assert mask.sum() > 300


def test_explicit_bitstream_has_fixed_payload_and_free_padding():
    bits, fixed, free = build_data_bitstream("https://example.com/a", 10, "M")
    assert fixed > 0 and free > 0
    assert len(bits.getbits()) == fixed + free


def test_uppercase_urls_use_alphanumeric_mode_and_reduce_fixed_bits():
    long_url = "HTTPS://EXAMPLE.COM/C/ABC123"
    short_url = "HTTPS://Q.CO/ABC123"
    _, long_byte, _ = build_data_bitstream(long_url, 20, "L", mode="byte")
    _, long_alpha, _ = build_data_bitstream(long_url, 20, "L", mode="alphanumeric")
    _, long_auto, _ = build_data_bitstream(long_url, 20, "L")
    _, short_byte, _ = build_data_bitstream(short_url, 20, "L", mode="byte")
    _, short_alpha, _ = build_data_bitstream(short_url, 20, "L", mode="alphanumeric")

    assert (long_byte, long_alpha, long_auto) == (256, 176, 176)
    assert (short_byte, short_alpha) == (184, 128)
    assert generate_qr_matrix(long_url, 20, "L").version == 20


def test_alphanumeric_mode_rejects_lowercase_payload():
    with pytest.raises(ValueError):
        build_data_bitstream("https://example.com/c/abc123", 20, "L", mode="alphanumeric")


def test_steered_token_has_fixed_high_nibble_and_free_low_nibbles():
    prefix = "HTTPS://Q.CO/"
    baseline, fixed_mixed, free_mixed, positions, token = build_steered_token_data_bitstream(
        prefix, 6, 20, "L")
    assert fixed_mixed == 136
    assert free_mixed == 6752
    assert len(positions) == free_mixed
    assert positions[:24]
    assert token == "@@@@@@"

    one_token = [0, 0, 0, 1] * 6 + [0] * (free_mixed - 24)
    changed, _, _, _, token = build_steered_token_data_bitstream(
        prefix, 6, 20, "L", one_token)
    assert token == "AAAAAA"
    assert baseline.getbits() != changed.getbits()

    qr, payload, fixed_bits, free_bits, _, _ = build_steered_token_qr_matrix(
        prefix, 6, 20, "L", 0, one_token)
    assert payload == "HTTPS://Q.CO/AAAAAA"
    assert fixed_bits == fixed_mixed and free_bits == free_mixed
    assert qr.matrix.shape == (97, 97)


def test_steered_token_mode_saves_fixed_bits_vs_single_byte_segment():
    prefix = "HTTPS://Q.CO/"
    token_placeholder = "@" * 6
    _, byte_fixed_total, _ = build_data_bitstream(
        prefix + token_placeholder, 20, "L", mode="byte")
    single_byte_fixed = byte_fixed_total - 4 * len(token_placeholder)
    _, mixed_fixed, mixed_free, _, _ = build_steered_token_data_bitstream(
        prefix, 6, 20, "L")
    assert single_byte_fixed == 160
    assert mixed_fixed == 136
    assert mixed_free == 6752


def test_steering_changes_padding_but_preserves_matrix_contract():
    content = "https://example.com/a"
    _, fixed, free = build_data_bitstream(content, 10, "M")
    target = np.zeros((57, 57), dtype=bool)
    target[10:45, 15:40] = True
    pad = steer_padding_to_mask(target, 10, "M", 3, fixed)
    assert len(pad) == free
    a = build_steered_qr_matrix(content, 10, "M", 3, pad)
    b = build_steered_qr_matrix(content, 10, "M", 2, pad)
    assert a.size == 57 and a.reserved_mask.shape == (57, 57)
    assert not np.array_equal(a.matrix, b.matrix)
