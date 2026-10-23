"""Module for generating QR matrix with error correction level H and extracting reserved functional patterns."""

from dataclasses import dataclass
from typing import Optional
import numpy as np
import segno
import segno.encoder as enc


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
) -> QRMatrixInfo:
    """Generate a QR matrix using Segno with the specified error correction level and version.

    Args:
        content: The text content to encode (e.g. vCard string).
        version: Specific QR version (1 to 40) or None to auto-pick the smallest fitting version.
        error_level: Error correction level ('H' recommended, 'Q', 'M', 'L').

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
