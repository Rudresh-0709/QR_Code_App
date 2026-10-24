"""QR matrix generation, including QR Code data padding steering for logo art."""

from dataclasses import dataclass
from typing import Optional
import numpy as np
import segno
import segno.encoder as enc
from segno import consts


@dataclass
class QRMatrixInfo:
    matrix: np.ndarray          # 2D boolean array (True = dark module, False = light module)
    version: int                # QR version (1 to 40)
    error_level: str            # Error correction level (e.g. 'H')
    reserved_mask: np.ndarray   # 2D boolean array (True = reserved functional pattern)
    size: int                   # Matrix width/height (N = 17 + 4 * version)


def get_reserved_pattern_mask(version: int) -> np.ndarray:
    """Generate a boolean mask of all ISO/IEC 18004 reserved functional patterns for the given QR version.

    Reserved functional patterns include:
    - 3 finder patterns + 1-module separators (8x8 squares in corners)
    - Horizontal & vertical timing patterns
    - Alignment patterns (for version >= 2)
    - Format information regions (along row 8 and col 8) and dark module
    - Version information regions (for version >= 7)
    """
    width = enc.calc_matrix_size(version)
    base_matrix = enc.make_matrix(width, width)
    enc.add_finder_patterns(base_matrix, width, width)
    enc.add_alignment_patterns(base_matrix, width, width)

    # Any cell initialized with 0x0 or 0x1 is reserved; data/codeword regions are 0x2
    reserved = np.array([[cell != 0x2 for cell in row] for row in base_matrix], dtype=bool)

    # Explicitly ensure the dark module (width - 8, 8) is marked
    reserved[width - 8, 8] = True

    return reserved


def generate_qr_matrix(
    content: str,
    version: Optional[int] = None,
    error_level: str = "H",
    mode: Optional[str] = "auto",
) -> QRMatrixInfo:
    """Generate a QR matrix using Segno with the specified error correction level and version.

    Args:
        content: The text content to encode (e.g. vCard string).
        version: Specific QR version (1 to 40) or None to auto-pick the smallest fitting version.
        error_level: Error correction level ('H' recommended, 'Q', 'M', 'L').
        mode: Payload encoding ('auto', 'byte', 'alphanumeric', or 'numeric').

    Returns:
        QRMatrixInfo containing the full matrix, version, and reserved pattern mask.
    """
    normalized_error = error_level.lower()
    if normalized_error != "h":
        # Keep warning/acceptance, but defaults and prompt require level H
        pass

    # Create QR with boost_error=False to strictly preserve requested error level and version
    qr = segno.make(
        content,
        mode=_qr_mode(mode, content),
        error=normalized_error,
        version=version,
        boost_error=False,
        micro=False,
    )

    actual_version = qr.version
    matrix_tuple = qr.matrix
    matrix_np = np.array([[bool(val) for val in row] for row in matrix_tuple], dtype=bool)

    reserved_mask = get_reserved_pattern_mask(actual_version)

    return QRMatrixInfo(
        matrix=matrix_np,
        version=actual_version,
        error_level=error_level.upper(),
        reserved_mask=reserved_mask,
        size=matrix_np.shape[0],
    )


def _qr_mode(mode: Optional[str], content: str):
    """Resolve the requested QR payload mode, preferring alphanumeric when safe."""
    normalized = "auto" if mode is None else str(mode).lower()
    if normalized == "auto":
        alphanumeric = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:"
        return consts.MODE_ALPHANUMERIC if all(char in alphanumeric for char in content) else consts.MODE_BYTE
    if normalized in ("alphanumeric", "alpha"):
        return consts.MODE_ALPHANUMERIC
    if normalized == "byte":
        return consts.MODE_BYTE
    if normalized == "numeric":
        return consts.MODE_NUMERIC
    raise ValueError("payload mode must be auto, byte, alphanumeric, or numeric")


def build_data_bitstream(content: str, version: int, error_level: str = "M", pad_bits=None,
                         mode: Optional[str] = "auto"):
    """Build a QR data stream with byte or alphanumeric payload encoding.

    The byte-mode header, payload, terminator, and byte alignment are fixed;
    complete codewords after that point are free padding and may be steered.
    """
    error = enc.normalize_errorlevel(error_level.lower())
    selected_mode = _qr_mode(mode, content)
    segments = enc.prepare_data(content, selected_mode, encoding="utf-8")
    buff = enc.Buffer()
    for segment in segments:
        enc.write_segment(buff, segment, None, enc.version_range(version), False)
    capacity = consts.SYMBOL_CAPACITY[version][error]
    enc.write_terminator(buff, capacity, None, len(buff))
    enc.write_padding_bits(buff, version, len(buff))
    fixed = list(buff.getbits())
    free_count = capacity - len(fixed)
    if free_count < 0:
        raise ValueError(f"Payload does not fit QR version {version} at level {error_level}")
    if pad_bits is None:
        # Standards-compliant alternating pad codewords provide a deterministic baseline.
        enc.write_pad_codewords(buff, version, capacity, len(buff))
    else:
        bits = list(pad_bits)
        if len(bits) != free_count:
            raise ValueError(f"Expected {free_count} free bits, got {len(bits)}")
        buff.extend(bits)
    return buff, len(fixed), free_count


def build_steered_qr_matrix(content: str, version: int, error_level: str = "M", mask_pattern: int = 0,
                            pad_bits=None, mode: Optional[str] = "auto") -> QRMatrixInfo:
    """Encode an exact payload while allowing data padding codewords to vary."""
    error = enc.normalize_errorlevel(error_level.lower())
    buff, _, _ = build_data_bitstream(content, version, error_level, pad_bits, mode)
    final_bits = enc.make_final_message(version, error, buff)
    width = enc.calc_matrix_size(version)
    matrix = enc.make_matrix(width, width)
    enc.add_finder_patterns(matrix, width, width)
    enc.add_alignment_patterns(matrix, width, width)
    enc.add_codewords(matrix, final_bits, version)
    _, matrix = enc.find_and_apply_best_mask(matrix, width, width, mask_pattern)
    enc.add_format_info(matrix, version, error, mask_pattern)
    enc.add_version_info(matrix, version)
    mat = np.array([[bool(v) for v in row] for row in matrix], dtype=bool)
    return QRMatrixInfo(mat, version, error_level.upper(), get_reserved_pattern_mask(version), width)


def build_steered_token_data_bitstream(prefix: str, token_length: int, version: int,
                                       error_level: str = "M", free_bits=None,
                                       prefix_mode: str = "alphanumeric"):
    """Build an alpha-prefix + byte-token stream with each token low nibble free.

    Token characters are ASCII 0x40-0x4F. The returned variables are four
    low-nibble bits per token character followed by the usual post-terminator
    padding bits. High token nibbles and prefix/header bits remain fixed.
    """
    if token_length < 1:
        raise ValueError("token_length must be positive")
    normalized_prefix_mode = str(prefix_mode).lower()
    if normalized_prefix_mode in ("alpha", "alphanumeric"):
        prefix_qr_mode = consts.MODE_ALPHANUMERIC
    elif normalized_prefix_mode == "byte":
        prefix_qr_mode = consts.MODE_BYTE
    else:
        raise ValueError("prefix_mode must be alphanumeric or byte")
    placeholder = "@" * int(token_length)
    segments = enc.prepare_data(
        [(prefix, prefix_qr_mode), (placeholder, consts.MODE_BYTE)], None, "utf-8")
    buffer = enc.Buffer()
    ver_range = enc.version_range(version)
    enc.write_segment(buffer, segments[0], None, ver_range, False)
    token_start = len(buffer)
    enc.write_segment(buffer, segments[1], None, ver_range, False)
    count_bits = consts.CHAR_COUNT_INDICATOR_LENGTH[consts.MODE_BYTE][ver_range]
    token_low_positions = [token_start + 4 + count_bits + index * 8 + offset
                           for index in range(token_length) for offset in range(4, 8)]
    capacity = consts.SYMBOL_CAPACITY[version][enc.normalize_errorlevel(error_level.lower())]
    enc.write_terminator(buffer, capacity, None, len(buffer))
    enc.write_padding_bits(buffer, version, len(buffer))
    fixed_stream_bits = len(buffer)
    padding_positions = list(range(fixed_stream_bits, capacity))
    variable_positions = token_low_positions + padding_positions
    free_count = len(variable_positions)
    fixed_bit_count = fixed_stream_bits - 4 * token_length
    if free_bits is None:
        variable_values = [0] * free_count
    else:
        variable_values = [int(bit) & 1 for bit in free_bits]
        if len(variable_values) != free_count:
            raise ValueError(f"Expected {free_count} token/padding bits, got {len(variable_values)}")
    values = list(buffer.getbits())
    for raw_position, value in zip(token_low_positions, variable_values[:4 * token_length]):
        values[raw_position] = value
    values.extend(variable_values[4 * token_length:])
    token_chars = []
    for index in range(token_length):
        offset = index * 4
        nibble = sum(variable_values[offset + bit] << (3 - bit) for bit in range(4))
        token_chars.append(chr(0x40 + nibble))
    return (enc.Buffer(values), fixed_bit_count, free_count, variable_positions,
            "".join(token_chars))


def build_steered_token_qr_matrix(prefix: str, token_length: int, version: int,
                                  error_level: str = "M", mask_pattern: int = 0,
                                  free_bits=None, prefix_mode: str = "alphanumeric"):
    """Return `(matrix_info, full_payload, fixed_bits, free_bits, positions, token)`."""
    error = enc.normalize_errorlevel(error_level.lower())
    data, fixed_bits, free_count, positions, token = build_steered_token_data_bitstream(
        prefix, token_length, version, error_level, free_bits, prefix_mode)
    final_bits = enc.make_final_message(version, error, data)
    width = enc.calc_matrix_size(version)
    matrix = enc.make_matrix(width, width)
    enc.add_finder_patterns(matrix, width, width)
    enc.add_alignment_patterns(matrix, width, width)
    enc.add_codewords(matrix, final_bits, version)
    _, matrix = enc.find_and_apply_best_mask(matrix, width, width, mask_pattern)
    enc.add_format_info(matrix, version, error, mask_pattern)
    enc.add_version_info(matrix, version)
    mat = np.array([[bool(value) for value in row] for row in matrix], dtype=bool)
    return (QRMatrixInfo(mat, version, error_level.upper(), get_reserved_pattern_mask(version), width),
            prefix + token, fixed_bits, free_count, positions, token)


def steer_padding_to_mask(grid_mask: np.ndarray, version: int, error_level: str, mask_pattern: int, fixed_bits: int) -> list[int]:
    """Choose each free data bit to match the silhouette where QR data permits."""
    error = enc.normalize_errorlevel(error_level.lower())
    ec_infos = consts.ECC[version][error]
    blocks, offset = [], 0
    for info in ec_infos:
        for _ in range(info.num_blocks):
            blocks.append(list(range(offset, offset + info.num_data)))
            offset += info.num_data
    interleaved = [blocks[b][col] for col in range(max(map(len, blocks))) for b in range(len(blocks)) if col < len(blocks[b])]
    data_codewords = len(interleaved)
    capacity_bits = consts.SYMBOL_CAPACITY[version][error]
    free_start = (fixed_bits + 7) // 8 * 8
    free_count = capacity_bits - free_start
    result = [0] * free_count
    matrix = enc.make_matrix(17 + 4 * version, 17 + 4 * version)
    enc.add_finder_patterns(matrix, len(matrix), len(matrix))
    enc.add_alignment_patterns(matrix, len(matrix), len(matrix))
    mask_fn = enc.get_data_mask_functions(False)[mask_pattern]
    idx = 0
    size = len(matrix)
    for right in range(size - 1, 0, -2):
        if right <= 6:
            right -= 1
        for vertical in range(size):
            for z in range(2):
                j = right - z
                upwards = ((right) & 2) == 0
                upwards ^= j < 6
                i = (size - 1 - vertical) if upwards else vertical
                if matrix[i][j] != 0x2:
                    continue
                stream_byte, bit = divmod(idx, 8)
                if stream_byte < data_codewords:
                    source_byte = interleaved[stream_byte]
                    source_bit = source_byte * 8 + bit
                    if source_bit >= free_start:
                        pad_index = source_bit - free_start
                        target_dark = bool(grid_mask[i, j])
                        result[pad_index] = int(target_dark ^ bool(mask_fn(i, j)))
                idx += 1
    return result
