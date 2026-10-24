"""QArt-style linear steering with strict light-module constraints outside a logo."""
from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from math import floor
from time import monotonic
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

import numpy as np
import cv2
from PIL import Image
import segno.encoder as enc
from segno import consts

from app.engine.qr_matrix import (QRMatrixInfo, build_data_bitstream, build_steered_qr_matrix,
                                  build_steered_token_data_bitstream,
                                  build_steered_token_qr_matrix, get_reserved_pattern_mask)


@dataclass
class SteeringResult:
    qr: QRMatrixInfo
    allowed_mask: np.ndarray
    mask_pattern: int
    free_bits: List[int]
    constraints_total: int
    constraints_satisfied: int
    erased_modules: int
    errors_by_block: Dict[int, int]
    budget_by_block: Dict[int, int]
    white_area_percent: float
    minimum_white_area_percent: float
    dropped_patterns: List[str]
    feasible: bool
    target_satisfied: int = 0
    target_total: int = 0
    texture_metrics: Optional[Dict[str, float]] = None
    reserved_exceptions: Optional[np.ndarray] = None
    alignment_pattern_mask: Optional[np.ndarray] = None
    anchor_policy: str = "none"
    anchor_exemption_mask: Optional[np.ndarray] = None
    fixed_modules_outside: int = 0
    decoder_results: Optional[Dict[str, bool]] = None
    format_version_exemption_mask: Optional[np.ndarray] = None
    format_version_outside_dark_modules: int = 0
    payload_text: Optional[str] = None
    token: Optional[str] = None


def solve_gf2(rows: Iterable[int], rhs_values: Iterable[int], variable_count: int) -> Tuple[List[int], List[int], List[int]]:
    """Solve A*x=b over GF(2), returning one solution, null-space basis, conflicts."""
    basis: Dict[int, Tuple[int, int]] = {}
    conflicts: List[int] = []
    row_count = 0
    for row_count, (row, rhs) in enumerate(zip(rows, rhs_values)):
        rhs = int(rhs) & 1
        while row:
            pivot = row.bit_length() - 1
            existing = basis.get(pivot)
            if existing is None:
                basis[pivot] = (row, rhs)
                break
            row ^= existing[0]
            rhs ^= existing[1]
        if row == 0 and rhs:
            conflicts.append(row_count)
    pivots = set(basis)

    def backsolve(free_variable: Optional[int] = None) -> List[int]:
        value = 0 if free_variable is None else (1 << free_variable)
        for pivot in sorted(basis):
            row, rhs = basis[pivot]
            parity = (row & value).bit_count() & 1
            bit_value = rhs ^ parity
            if bit_value:
                value |= 1 << pivot
            else:
                value &= ~(1 << pivot)
        return [(value >> i) & 1 for i in range(variable_count)]

    particular = backsolve()
    nullspace = [backsolve(i) for i in range(variable_count) if i not in pivots]
    return particular, nullspace, conflicts


def solve_gf2_multi(rows: List[int], rhs_columns: List[List[int]], variable_count: int, deadline: Optional[float] = None):
    """Eliminate once for several right-hand sides sharing the same matrix."""
    columns = len(rhs_columns)
    basis: Dict[int, Tuple[int, int]] = {}
    conflicts = [[] for _ in range(columns)]
    for row_index, row in enumerate(rows):
        if deadline is not None and monotonic() >= deadline:
            raise TimeoutError("GF(2) elimination exceeded its time budget")
        rhs = sum((int(rhs_columns[c][row_index]) & 1) << c for c in range(columns))
        reductions = 0
        while row:
            reductions += 1
            if deadline is not None and reductions % 64 == 0 and monotonic() >= deadline:
                raise TimeoutError("GF(2) elimination exceeded its time budget")
            pivot = row.bit_length() - 1
            existing = basis.get(pivot)
            if existing is None:
                basis[pivot] = (row, rhs)
                break
            row ^= existing[0]
            rhs ^= existing[1]
        if row == 0:
            for c in range(columns):
                if (rhs >> c) & 1:
                    conflicts[c].append(row_index)
    pivots = set(basis)

    def backsolve(column: Optional[int] = None, free_variable: Optional[int] = None) -> List[int]:
        value = 0 if free_variable is None else (1 << free_variable)
        for index, pivot in enumerate(sorted(basis)):
            if deadline is not None and index % 256 == 0 and monotonic() >= deadline:
                raise TimeoutError("GF(2) back-substitution exceeded its time budget")
            row, rhs_mask = basis[pivot]
            rhs = 0 if column is None else ((rhs_mask >> column) & 1)
            if rhs ^ ((row & value).bit_count() & 1):
                value |= 1 << pivot
            else:
                value &= ~(1 << pivot)
        return [(value >> i) & 1 for i in range(variable_count)]

    solutions = [backsolve(c) for c in range(columns)]
    # A small deterministic subset is enough for bounded texture optimization;
    # materializing every null-space vector is quadratic for large QR versions.
    free_variables = (i for i in range(variable_count) if i not in pivots)
    nullspace = []
    for _, free_variable in zip(range(64), free_variables):
        nullspace.append(backsolve(free_variable=free_variable))
    return solutions, nullspace, conflicts


def solve_gf2_priority_multi(
    high_rows: Sequence[int], high_rhs_columns: Sequence[Sequence[int]],
    low_rows: Sequence[int], low_rhs_columns: Sequence[Sequence[int]],
    variable_count: int, *, seed: int = 0, deadline: Optional[float] = None,
    solution_variants: int = 1, preserve_free_variables: int = 0,
):
    """Solve all high-priority rows, then fit as many low-priority rows as possible.

    Right-hand sides are bit-packed across candidates. Contradictions in the low
    set are discarded without changing the high-priority solution.
    """
    from random import Random
    columns = len(high_rhs_columns)
    if len(low_rhs_columns) != columns or any(len(rhs) != len(high_rows) for rhs in high_rhs_columns):
        raise ValueError("High-priority right-hand sides do not match their rows")
    if any(len(rhs) != len(low_rows) for rhs in low_rhs_columns):
        raise ValueError("Low-priority right-hand sides do not match their rows")
    basis: Dict[int, Tuple[int, int]] = {}
    high_conflicts = [[] for _ in range(columns)]
    low_conflicts = [[] for _ in range(columns)]

    def add_rows(rows, rhs_columns, conflicts, offset, preserve_nullspace=False):
        rank_limit = (max(0, variable_count - max(0, int(preserve_free_variables)))
                      if preserve_nullspace else variable_count)
        for row_index, original_row in enumerate(rows):
            if deadline is not None and monotonic() >= deadline:
                raise TimeoutError("Priority GF(2) elimination exceeded its time budget")
            row = int(original_row)
            rhs_mask = sum((int(rhs_columns[c][row_index]) & 1) << c for c in range(columns))
            reductions = 0
            skipped_for_nullspace = False
            while row:
                reductions += 1
                if deadline is not None and reductions % 64 == 0 and monotonic() >= deadline:
                    raise TimeoutError("Priority GF(2) elimination exceeded its time budget")
                pivot = row.bit_length() - 1
                existing = basis.get(pivot)
                if existing is None:
                    if preserve_nullspace and len(basis) >= rank_limit:
                        skipped_for_nullspace = True
                        break
                    basis[pivot] = (row, rhs_mask)
                    break
                row ^= existing[0]
                rhs_mask ^= existing[1]
            if skipped_for_nullspace:
                for column in range(columns):
                    conflicts[column].append(offset + row_index)
            elif not row:
                for column in range(columns):
                    if (rhs_mask >> column) & 1:
                        conflicts[column].append(offset + row_index)

    add_rows(high_rows, high_rhs_columns, high_conflicts, 0)
    # The high-priority outside equations are always complete. Reserve a small
    # nullspace only among low-priority target rows.
    add_rows(low_rows, low_rhs_columns, low_conflicts, len(high_rows), preserve_nullspace=True)
    pivots = set(basis)
    variant_count = max(1, int(solution_variants))
    solutions_by_variant = []
    pivot_order = sorted(basis)
    for variant in range(variant_count):
        solutions = []
        for column in range(columns):
            rng = Random(seed + variant * 0xD1B54A32D192ED03 + column * 0x9E3779B1)
            value = rng.getrandbits(variable_count)
            for index, pivot in enumerate(pivot_order):
                if deadline is not None and index % 256 == 0 and monotonic() >= deadline:
                    raise TimeoutError("Priority GF(2) back-substitution exceeded its time budget")
                row, rhs_mask = basis[pivot]
                rhs = (rhs_mask >> column) & 1
                other_variables = row ^ (1 << pivot)
                if rhs ^ ((other_variables & value).bit_count() & 1):
                    value |= (1 << pivot)
                else:
                    value &= ~(1 << pivot)
            solutions.append([(value >> bit) & 1 for bit in range(variable_count)])
        solutions_by_variant.append(solutions)
    if variant_count == 1:
        return solutions_by_variant[0], high_conflicts, low_conflicts, variable_count - len(pivots)
    return solutions_by_variant, high_conflicts, low_conflicts, variable_count - len(pivots)


def calculate_error_budgets(version: int, error_level: str, safety_margin: float = .30) -> Tuple[Dict[int, int], Dict[int, int]]:
    """Per RS block, use floor(ec/2) with the requested safety margin."""
    error = enc.normalize_errorlevel(error_level.lower())
    budgets, ec_words = {}, {}
    block_index = 0
    for info in consts.ECC[version][error]:
        count = info.num_total - info.num_data
        safe = floor(floor(count / 2) * (1.0 - safety_margin))
        for _ in range(info.num_blocks):
            ec_words[block_index] = count
            budgets[block_index] = safe
            block_index += 1
    return budgets, ec_words


def mask_candidate_rank(feasible: bool, unsatisfied: int, inside_dark: int, mask_pattern: int,
                        texture_penalty: float = 0.0, fixed_dark_outside: int = 0,
                        format_dark_outside: int = 0) -> Tuple[float, ...]:
    """Prefer fewer outside conflicts, budget safety, then balanced QR texture."""
    return (fixed_dark_outside, format_dark_outside, unsatisfied, not feasible,
            texture_penalty, -inside_dark, mask_pattern)


def _dither_target(row: int, col: int, seed: int = 20261023) -> int:
    """Stable, non-periodic 50% binary texture target (SplitMix coordinate hash)."""
    mask64 = (1 << 64) - 1
    value = (seed + (row + 1) * 0x9E3779B185EBCA87 + (col + 1) * 0xC2B2AE3D27D4EB4F) & mask64
    value = ((value ^ (value >> 30)) * 0xBF58476D1CE4E5B9) & mask64
    value = ((value ^ (value >> 27)) * 0x94D049BB133111EB) & mask64
    value ^= value >> 31
    return (value >> 63) & 1


def blue_noise_target_grid(size: int, seed: int = 20261023,
                           allowed_mask: Optional[np.ndarray] = None,
                           reserved_mask: Optional[np.ndarray] = None) -> np.ndarray:
    """Create a 50% seeded blue-noise target, balancing texture and squint visibility."""
    choices = np.array([[1, 1, 0, 0], [0, 0, 1, 1], [1, 0, 1, 0],
                        [0, 1, 0, 1], [1, 0, 0, 1], [0, 1, 1, 0]], dtype=bool).reshape(6, 2, 2)
    target_allowed = np.ones((size, size), dtype=bool) if allowed_mask is None else np.asarray(allowed_mask, dtype=bool)
    target_reserved = np.zeros((size, size), dtype=bool) if reserved_mask is None else np.asarray(reserved_mask, dtype=bool)
    valid = target_allowed & ~target_reserved
    best_texture, best_any = None, None
    for attempt in range(64):
        rng = np.random.default_rng(seed + attempt)
        block_rows, block_cols = (size + 1) // 2, (size + 1) // 2
        block_ids = rng.integers(0, len(choices), (block_rows, block_cols))
        target = choices[block_ids].transpose(0, 2, 1, 3).reshape(block_rows * 2, block_cols * 2)[:size, :size]
        metrics = texture_metrics(target, target_allowed, target_reserved)
        texture_ok = (metrics["left_right_diff_pp"] < 8 and metrics["tile_dark_density_std_pp"] <= 8
                      and metrics["longest_run"] <= 8 and metrics["max_autocorrelation"] <= .15)
        candidate_score = (-texture_penalty(metrics),)
        if best_any is None or candidate_score > best_any[0]:
            best_any = (candidate_score, target.copy())
        if not texture_ok:
            continue
        data_gray = np.where(target & valid, 0, 255).astype(np.uint8)
        gray48 = cv2.resize(data_gray, (48, 48), interpolation=cv2.INTER_AREA)
        _, observed = cv2.threshold(gray48, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
        observed = observed > 0
        target48 = cv2.resize(target_allowed.astype(np.uint8), (48, 48), interpolation=cv2.INTER_AREA) >= .5
        valid48 = cv2.resize((~target_reserved).astype(np.uint8), (48, 48), interpolation=cv2.INTER_NEAREST) > 0
        observed &= valid48
        target48 &= valid48
        union = np.count_nonzero(observed | target48)
        iou = np.count_nonzero(observed & target48) / union if union else 0.0
        candidate_score = (iou, -texture_penalty(metrics))
        if texture_ok and (best_texture is None or candidate_score > best_texture[0]):
            best_texture = (candidate_score, target.copy())
        if texture_ok and iou >= .75:
            return target
    return best_texture[1] if best_texture is not None else best_any[1]


def texture_metrics(matrix: np.ndarray, allowed: np.ndarray, reserved: Optional[np.ndarray] = None) -> Dict[str, float]:
    """Measure silhouette texture without counting reserved QR modules."""
    dark = np.asarray(matrix, dtype=bool)
    valid = np.asarray(allowed, dtype=bool).copy()
    if reserved is not None:
        valid &= ~np.asarray(reserved, dtype=bool)
    n = dark.shape[0]
    left = valid[:, :n // 2]
    right = valid[:, n // 2:]
    left_density = float(dark[:, :n // 2][left].mean()) if np.any(left) else 0.0
    right_density = float(dark[:, n // 2:][right].mean()) if np.any(right) else 0.0
    tiles = []
    for rows in np.array_split(np.arange(n), 8):
        for cols in np.array_split(np.arange(n), 8):
            tile_valid = valid[np.ix_(rows, cols)]
            if tile_valid.any():
                tiles.append(float(dark[np.ix_(rows, cols)][tile_valid].mean()))
    tile_std = float(np.std(tiles)) if tiles else 0.0

    longest = 0
    for axis in (0, 1):
        values = dark if axis == 1 else dark.T
        masks = valid if axis == 1 else valid.T
        for line, line_valid in zip(values, masks):
            run = 0
            previous = None
            for bit, is_valid in zip(line, line_valid):
                if not is_valid:
                    run, previous = 0, None
                elif previous is not None and bool(bit) == previous:
                    run += 1
                else:
                    run, previous = 1, bool(bit)
                longest = max(longest, run)

    correlations = []
    max_lag = min(12, max(1, n - 1))
    for axis in (0, 1):
        values = dark.astype(float) if axis == 1 else dark.T.astype(float)
        masks = valid if axis == 1 else valid.T
        for lag in range(2, max_lag + 1):
            a, b = values[:, :-lag], values[:, lag:]
            pair_valid = masks[:, :-lag] & masks[:, lag:]
            if pair_valid.sum() < 20:
                continue
            av, bv = a[pair_valid], b[pair_valid]
            if av.std() > 1e-8 and bv.std() > 1e-8:
                correlations.append(float(abs(np.corrcoef(av, bv)[0, 1])))
    return {
        "left_right_diff_pp": abs(left_density - right_density) * 100.0,
        "tile_dark_density_std_pp": tile_std * 100.0,
        "longest_run": float(longest),
        "max_autocorrelation": max(correlations, default=0.0),
    }


def texture_penalty(metrics: Dict[str, float]) -> float:
    """Penalty used when choosing among ISO mask patterns."""
    return (max(0.0, metrics["left_right_diff_pp"] - 8.0)
            + max(0.0, metrics["tile_dark_density_std_pp"] - 8.0)
            + 2.0 * max(0.0, metrics["longest_run"] - 8.0)
            + 100.0 * max(0.0, metrics["max_autocorrelation"] - .15))


def _matrix_data_locations(version: int) -> Tuple[np.ndarray, List[Tuple[int, int]]]:
    size = 17 + 4 * version
    matrix = enc.make_matrix(size, size)
    enc.add_finder_patterns(matrix, size, size)
    enc.add_alignment_patterns(matrix, size, size)
    locations: List[Tuple[int, int]] = []
    for right in range(size - 1, 0, -2):
        if right <= 6:
            right -= 1
        for vertical in range(size):
            for z in range(2):
                col = right - z
                upwards = ((right) & 2) == 0
                upwards ^= col < 6
                row = size - 1 - vertical if upwards else vertical
                if matrix[row][col] == 0x2:
                    locations.append((row, col))
    reserved = np.array([[cell != 0x2 for cell in row] for row in matrix], dtype=bool)
    return reserved, locations


def _stream_block_map(version: int, error_level: str) -> List[Optional[int]]:
    error = enc.normalize_errorlevel(error_level.lower())
    data_blocks: List[Tuple[int, int]] = []
    ec_blocks: List[Tuple[int, int]] = []
    block_id = 0
    infos = consts.ECC[version][error]
    for info in infos:
        for _ in range(info.num_blocks):
            data_blocks.append((block_id, info.num_data))
            ec_blocks.append((block_id, info.num_total - info.num_data))
            block_id += 1
    result: List[Optional[int]] = []
    for col in range(max(n for _, n in data_blocks)):
        result.extend(block for block, n in data_blocks if col < n)
    for col in range(max(n for _, n in ec_blocks)):
        result.extend(block for block, n in ec_blocks if col < n)
    return result


def _stream_raw_data_positions(version: int, error_level: str) -> List[Optional[int]]:
    """Map interleaved data bits to raw data-buffer bits; ECC entries map to None."""
    error = enc.normalize_errorlevel(error_level.lower())
    block_data: List[int] = []
    for info in consts.ECC[version][error]:
        block_data.extend([info.num_data] * info.num_blocks)
    data_stream = [
        (block, local)
        for local in range(max(block_data))
        for block, length in enumerate(block_data)
        if local < length
    ]
    raw_offsets, offset = [], 0
    for length in block_data:
        raw_offsets.append(offset)
        offset += length
    positions = [
        (raw_offsets[block] + local) * 8 + bit
        for block, local in data_stream for bit in range(8)
    ]
    codeword_bits = _total_codeword_bits(version, error_level)
    positions.extend([None] * max(0, codeword_bits - len(positions)))
    return positions


def _fixed_payload_module_mask(content: str, version: int, error_level: str,
                               payload_encoding: str = "auto",
                               free_positions: Optional[Sequence[int]] = None) -> np.ndarray:
    """Mark direct data modules whose source bits are not solver variables."""
    size = 17 + 4 * version
    reserved, locations = _matrix_data_locations(version)
    if free_positions is None:
        _, fixed_bits, _ = build_data_bitstream(content, version, error_level,
                                                mode=payload_encoding)
        free_start = ((fixed_bits + 7) // 8) * 8
        capacity = consts.SYMBOL_CAPACITY[version][enc.normalize_errorlevel(error_level.lower())]
        free_positions = range(free_start, capacity)
    variable_positions = set(int(position) for position in free_positions)
    raw_positions = _stream_raw_data_positions(version, error_level)
    fixed_mask = np.zeros((size, size), dtype=bool)
    for stream_index, (row, col) in enumerate(locations[:len(raw_positions)]):
        raw_position = raw_positions[stream_index]
        if raw_position is not None and raw_position not in variable_positions:
            fixed_mask[row, col] = True
    return fixed_mask & ~reserved


def _fixed_dark_masks_for_data(data, version: int, error_level: str,
                               free_positions: Sequence[int]) -> List[np.ndarray]:
    error = enc.normalize_errorlevel(error_level.lower())
    stream = list(enc.make_final_message(version, error, data).getbits())
    _, locations = _matrix_data_locations(version)
    fixed_mask = _fixed_payload_module_mask("", version, error_level,
                                            free_positions=free_positions)
    output = []
    for mask_fn in enc.get_data_mask_functions(False):
        dark = np.zeros_like(fixed_mask)
        for stream_index, (row, col) in enumerate(locations):
            if fixed_mask[row, col]:
                dark[row, col] = bool(stream[stream_index]) ^ bool(mask_fn(row, col))
        output.append(dark)
    return output


def fixed_dark_module_masks(content: str, version: int, error_level: str,
                            payload_encoding: str = "auto") -> List[np.ndarray]:
    """Return the fixed-payload dark modules for each standard QR mask pattern."""
    _, fixed_bits, free_count = build_data_bitstream(content, version, error_level,
                                                      mode=payload_encoding)
    data, _, _ = build_data_bitstream(content, version, error_level,
                                      [0] * free_count, mode=payload_encoding)
    free_start = ((fixed_bits + 7) // 8) * 8
    capacity = consts.SYMBOL_CAPACITY[version][enc.normalize_errorlevel(error_level.lower())]
    return _fixed_dark_masks_for_data(data, version, error_level,
                                      range(free_start, capacity))


def _format_version_info_masks(version: int) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Return disjoint masks for format bits, version bits, and the fixed dark module."""
    size = 17 + 4 * version
    format_info = np.zeros((size, size), dtype=bool)
    format_info[8, :6] = True
    format_info[:6, 8] = True
    format_info[7:9, 8] = True
    format_info[8, 7:9] = True
    format_info[8, size - 8:] = True
    format_info[size - 7:, 8] = True
    version_info = np.zeros((size, size), dtype=bool)
    if version >= 7:
        version_info[:6, size - 11:size - 8] = True
        version_info[size - 11:size - 8, :6] = True
    dark_module = np.zeros((size, size), dtype=bool)
    dark_module[size - 8, 8] = True
    format_info &= ~version_info
    format_info &= ~dark_module
    return format_info, version_info, dark_module


def _finder_pattern_mask(size: int) -> np.ndarray:
    finders = np.zeros((size, size), dtype=bool)
    for row0, col0 in ((0, 0), (0, size - 7), (size - 7, 0)):
        finders[row0:row0 + 7, col0:col0 + 7] = True
    return finders


@lru_cache(maxsize=64)
def _rs_unit_parity(data_words: int, ec_words: int, data_pos: int, bit: int) -> Tuple[int, ...]:
    """Parity bytes for one unit data bit; cached block transform over GF(256)."""
    error_block = bytearray(data_words + ec_words)
    error_block[data_pos] = 1 << (7 - bit)
    log, exp = consts.GALIOS_LOG, consts.GALIOS_EXP
    generator = consts.GEN_POLY[ec_words]
    for k in range(data_words):
        coef = error_block[k]
        if coef:
            lcoef = log[coef]
            for j in range(ec_words):
                error_block[k + j + 1] ^= exp[lcoef + generator[j]]
    return tuple(error_block[data_words:])


_COEFFICIENT_CACHE: Dict[Tuple[int, str, Tuple[int, ...]], Tuple[Tuple[int, ...], Tuple[Tuple[int, int], ...], int]] = {}


def _linear_coefficients(version: int, error_level: str, free_positions, deadline: Optional[float] = None) -> Tuple[Tuple[int, ...], Tuple[Tuple[int, int], ...], int]:
    """Build codeword influence bitsets from cached per-block RS unit transforms."""
    error = enc.normalize_errorlevel(error_level.lower())
    capacity = consts.SYMBOL_CAPACITY[version][error]
    positions = (tuple(range(int(free_positions), capacity)) if isinstance(free_positions, int)
                 else tuple(int(position) for position in free_positions))
    cache_key = (version, error_level.upper(), positions)
    if cache_key in _COEFFICIENT_CACHE:
        return _COEFFICIENT_CACHE[cache_key]
    free_count = len(positions)
    base_buffer = enc.Buffer([0] * capacity)
    base_stream = list(enc.make_final_message(version, error, base_buffer).getbits())
    reserved, locations = _matrix_data_locations(version)
    # Non-reserved QR modules have one final stream bit, including remainder bits.
    stream_len = len(base_stream)
    if len(locations) != stream_len:
        raise ValueError(f"QR placement mismatch: {len(locations)} modules for {stream_len} stream bits")
    infos = consts.ECC[version][error]
    block_specs: List[Tuple[int, int, int]] = []
    data_layout: List[Tuple[int, int]] = []
    block = 0
    for info in infos:
        ec_words = info.num_total - info.num_data
        for _ in range(info.num_blocks):
            block_specs.append((block, info.num_data, ec_words))
            data_layout.extend((block, local) for local in range(info.num_data))
            block += 1
    data_index: Dict[Tuple[int, int], int] = {}
    ec_index: Dict[Tuple[int, int], int] = {}
    output_cw = 0
    for local in range(max(spec[1] for spec in block_specs)):
        for block_id, data_words, _ in block_specs:
            if local < data_words:
                data_index[(block_id, local)] = output_cw
                output_cw += 1
    for local in range(max(spec[2] for spec in block_specs)):
        for block_id, _, ec_words in block_specs:
            if local < ec_words:
                ec_index[(block_id, local)] = output_cw
                output_cw += 1
    # Placement lookup is direct by codeword stream bit.
    rows = [0] * reserved.size
    parity_cache: Dict[Tuple[int, int, int, int], Tuple[int, ...]] = {}
    for variable in range(free_count):
        if deadline is not None and variable % 16 == 0 and monotonic() >= deadline:
            raise TimeoutError("RS influence matrix exceeded its time budget")
        raw_bit = positions[variable]
        raw_byte, bit = divmod(raw_bit, 8)
        block_id, local_byte = data_layout[raw_byte]
        var_bit = 1 << variable
        direct_stream_index = data_index[(block_id, local_byte)] * 8 + bit
        row, col = locations[direct_stream_index]
        rows[row * (17 + 4 * version) + col] |= var_bit
        _, data_words, ec_words = block_specs[block_id]
        key = (data_words, ec_words, local_byte, bit)
        parity = parity_cache.get(key)
        if parity is None:
            parity = _rs_unit_parity(data_words, ec_words, local_byte, bit)
            parity_cache[key] = parity
        for ec_byte, value in enumerate(parity):
            if value == 0:
                continue
            start = ec_index[(block_id, ec_byte)] * 8
            for ec_bit in range(8):
                if (value >> (7 - ec_bit)) & 1:
                    stream_index = start + ec_bit
                    row, col = locations[stream_index]
                    rows[row * (17 + 4 * version) + col] |= var_bit
    result = (tuple(rows), tuple(locations), free_count)
    _COEFFICIENT_CACHE[cache_key] = result
    return result


def _corner_plates(allowed: np.ndarray, version: int) -> np.ndarray:
    size = allowed.shape[0]
    result = allowed.copy()
    for r0, c0 in ((0, 0), (0, size - 9), (size - 9, 0)):
        result[r0:r0 + 9, c0:c0 + 9] = True
    result |= _keep_functional(allowed, version)
    return result


def _keep_functional(allowed: np.ndarray, version: int) -> np.ndarray:
    """Finder, separator, format/version areas and dark module may remain outside for keep_outside."""
    size = allowed.shape[0]
    keep = np.zeros_like(allowed)
    for r0, c0 in ((0, 0), (0, size - 8), (size - 8, 0)):
        keep[r0:r0 + 8, c0:c0 + 8] = True
    keep[8, :9] = True
    keep[:9, 8] = True
    keep[8, size - 8:] = True
    keep[size - 8:, 8] = True
    keep[size - 8, 8] = True
    if version >= 7:
        keep[0:6, size - 11:size - 8] = True
        keep[size - 11:size - 8, 0:6] = True
    return keep


def _minimal_eye_exceptions(size: int) -> np.ndarray:
    """Exactly three finder eyes and their one-module separators."""
    keep = np.zeros((size, size), dtype=bool)
    for r0, c0 in ((0, 0), (0, size - 8), (size - 8, 0)):
        keep[r0:r0 + 8, c0:c0 + 8] = True
    return keep


def _alignment_pattern_template(version: int) -> np.ndarray:
    """Return the module locations covered by all QR alignment patterns."""
    size = 17 + 4 * version
    alignment = np.zeros((size, size), dtype=bool)
    if version >= 2:
        # Segno's tuple starts at version 2, so version v maps to index v-2.
        positions = consts.ALIGNMENT_POS[version - 2]
        for center_r in positions:
            for center_c in positions:
                if (center_r, center_c) in ((6, 6), (6, size - 7), (size - 7, 6)):
                    continue
                alignment[center_r - 2:center_r + 3, center_c - 2:center_c + 3] = True
    return alignment


def _timing_pattern_template(size: int) -> np.ndarray:
    timing = np.zeros((size, size), dtype=bool)
    # The timing tracks run between the three finder separators.
    timing[6, 8:size - 8] = True
    timing[8:size - 8, 6] = True
    return timing


def _anchor_exemption_mask(allowed: np.ndarray, version: int, policy: str) -> np.ndarray:
    """Return the explicitly permitted outside timing/alignment modules."""
    policy = str(policy or "none").lower().replace("-", "_")
    allowed_policies = {
        "none", "br_alignment", "timing", "br_alignment+timing",
        "all_alignment", "all_alignment+timing",
    }
    if policy not in allowed_policies:
        raise ValueError(f"unknown anchor policy: {policy}")
    n = allowed.shape[0]
    selected = np.zeros_like(allowed)
    if "timing" in policy:
        selected |= _timing_pattern_template(n)
    if "alignment" in policy:
        alignments = _alignment_pattern_template(version)
        if policy.startswith("br_"):
            if version >= 2:
                centers = consts.ALIGNMENT_POS[version - 2]
                center = centers[-1]
                br = np.zeros_like(allowed)
                br[center - 2:center + 3, center - 2:center + 3] = True
                selected |= alignments & br
        else:
            selected |= alignments
    return selected & ~np.asarray(allowed, dtype=bool)


def _total_codeword_bits(version: int, error_level: str) -> int:
    error = enc.normalize_errorlevel(error_level.lower())
    return sum(info.num_total * info.num_blocks * 8 for info in consts.ECC[version][error])


def _actual_wrong_codewords(raw: np.ndarray, rendered: np.ndarray, version: int,
                            error_level: str, mask_pattern: int) -> Dict[int, int]:
    """Compare unmasked codeword bits before/after rendering, once per RS word."""
    _, locations = _matrix_data_locations(version)
    codeword_bits = _total_codeword_bits(version, error_level)
    mask_fn = enc.get_data_mask_functions(False)[mask_pattern]
    changed_words: Dict[int, set] = {}
    block_map = _stream_block_map(version, error_level)
    for stream_index, (row, col) in enumerate(locations[:codeword_bits]):
        if (bool(raw[row, col]) ^ bool(mask_fn(row, col))) == (bool(rendered[row, col]) ^ bool(mask_fn(row, col))):
            continue
        word = stream_index // 8
        block = block_map[word]
        if block is not None:
            changed_words.setdefault(block, set()).add(word)
    return {block: len(words) for block, words in changed_words.items()}


def _solve_with_codeword_sacrifices(
    constrained: Sequence[Tuple[int, int]], matrix_rows: Sequence[int],
    high_rhs: Sequence[int], inside_rows: Sequence[int], low_rhs: Sequence[int],
    variable_count: int, *, seed: int, deadline: float,
    preserve_free_variables: int = 0,
):
    """Drop outside rows in whole codewords until the remaining system is consistent."""
    sacrificed = set()
    active = list(range(len(constrained)))
    solution = None
    low_conflicts = []
    while True:
        rows = [matrix_rows[index] for index in active]
        rhs = [high_rhs[index] for index in active]
        solutions, high_conflicts, low_conflict_columns, _ = solve_gf2_priority_multi(
            rows, [rhs], inside_rows, [low_rhs], variable_count, seed=seed,
            deadline=deadline, preserve_free_variables=preserve_free_variables,
        )
        solution = solutions[0]
        low_conflicts = low_conflict_columns[0]
        conflict_rows = high_conflicts[0]
        if not conflict_rows:
            break
        conflict_words = {constrained[active[index]][0] // 8 for index in conflict_rows}
        if not conflict_words:
            break
        outside_rows_per_word = {}
        for index in active:
            word = constrained[index][0] // 8
            outside_rows_per_word[word] = outside_rows_per_word.get(word, 0) + 1
        selected = max(conflict_words, key=lambda word: (outside_rows_per_word.get(word, 0), -word))
        sacrificed.add(selected)
        active = [index for index in active if constrained[index][0] // 8 != selected]
        if monotonic() >= deadline:
            raise TimeoutError("Whole-codeword sacrifice search exceeded its time budget")
    return solution, sacrificed, low_conflicts


def solve_art_matrix(
    content: str, logo_mask: np.ndarray, version: int, error_level: str = "L",
    finder_policy: str = "inside_logo", safety_margin: float = .30, time_budget_seconds: float = 8.0,
    seed: int = 20261023, anchor_policy: str = "none",
    require_all_decoders: bool = False, preserve_free_variables: int = 4096,
    payload_encoding: str = "auto", token_mode: str = "fixed", token_length: int = 6,
) -> SteeringResult:
    """Steer post-terminator padding and, optionally, token low nibbles."""
    deadline = monotonic() + max(.1, time_budget_seconds)
    token_mode = str(token_mode or "fixed").lower()
    token = None
    if token_mode == "steered":
        base_data, fixed_bits, free_count, free_positions, token = build_steered_token_data_bitstream(
            content, token_length, version, error_level, prefix_mode="alphanumeric")
    elif token_mode == "fixed":
        _, fixed_bits, free_count = build_data_bitstream(content, version, error_level,
                                                         mode=payload_encoding)
        free_start = ((fixed_bits + 7) // 8) * 8
        capacity = consts.SYMBOL_CAPACITY[version][enc.normalize_errorlevel(error_level.lower())]
        free_positions = tuple(range(free_start, capacity))
        base_data, _, _ = build_data_bitstream(content, version, error_level,
                                               [0] * free_count, mode=payload_encoding)
    else:
        raise ValueError("token_mode must be 'fixed' or 'steered'")
    payload_text = content + token if token_mode == "steered" else content
    reserved, locations = _matrix_data_locations(version)
    n = reserved.shape[0]
    if logo_mask.shape != (n, n):
        raise ValueError(f"Logo grid must be {(n, n)}, got {logo_mask.shape}")
    allowed = np.asarray(logo_mask, dtype=bool).copy()
    if finder_policy == "corner_plates":
        allowed = _corner_plates(allowed, version)
    elif finder_policy not in ("keep_outside", "inside_logo", "minimal_eyes", "negative_space"):
        raise ValueError("unknown finder policy")

    coefficients, _, cached_free_count = _linear_coefficients(version, error_level.upper(),
                                                               free_positions, deadline)
    if cached_free_count != free_count:
        raise RuntimeError("Free-bit geometry mismatch")
    base_stream = list(enc.make_final_message(version, enc.normalize_errorlevel(error_level.lower()), base_data).getbits())
    budgets, ec_counts = calculate_error_budgets(version, error_level, safety_margin)
    stream_blocks = _stream_block_map(version, error_level)
    codeword_bits = _total_codeword_bits(version, error_level)
    remainder_coords = locations[codeword_bits:]
    anchor_exemptions = _anchor_exemption_mask(allowed, version, anchor_policy)
    fixed_dark_masks = _fixed_dark_masks_for_data(base_data, version, error_level, free_positions)
    fixed_payload_mask = _fixed_payload_module_mask(content, version, error_level, payload_encoding,
                                                    free_positions=free_positions)
    format_info_mask, version_info_mask, dark_module_mask = _format_version_info_masks(version)
    format_version_outside = (format_info_mask | version_info_mask | dark_module_mask) & ~allowed
    mask_functions = enc.get_data_mask_functions(False)
    best = None
    candidates = []
    constrained: List[Tuple[int, int]] = []
    for stream_index, (row, col) in enumerate(locations):
        if (stream_index >= codeword_bits or reserved[row, col] or allowed[row, col]
                or fixed_payload_mask[row, col]):
            continue
        constrained.append((stream_index, row * n + col))
    matrix_rows = [coefficients[module_index] for _, module_index in constrained]
    inside_coords = [(r, c) for r, c in locations if not reserved[r, c] and allowed[r, c]]
    stream_index_by_coord = {coord: index for index, coord in enumerate(locations)}
    inside_rows = [coefficients[r * n + c] for r, c in inside_coords]
    target_grid = blue_noise_target_grid(n, seed, allowed, reserved)
    target_values = [int(target_grid[r, c]) for r, c in inside_coords]
    high_rhs_columns: List[List[int]] = []
    low_rhs_columns: List[List[int]] = []
    for mask_fn in mask_functions:
        high_rhs_columns.append([
            base_stream[stream_index] ^ int(mask_fn(locations[stream_index][0], locations[stream_index][1]))
            for stream_index, _ in constrained
        ])
        low_rhs_columns.append([
            target ^ base_stream[stream_index_by_coord[(r, c)]] ^ int(mask_fn(r, c))
            for (r, c), target in zip(inside_coords, target_values)
        ])
    solution_variants = (1 if preserve_free_variables >= free_count else 4) if require_all_decoders else 1
    solutions, high_conflicts_by_mask, low_conflicts_by_mask, _ = solve_gf2_priority_multi(
        matrix_rows, high_rhs_columns, inside_rows, low_rhs_columns, free_count,
        seed=seed, deadline=deadline, solution_variants=solution_variants,
        preserve_free_variables=(preserve_free_variables if require_all_decoders else 0))
    solution_groups = solutions if solution_variants > 1 else [solutions]
    for variant_solutions in solution_groups:
        for mask_pattern, mask_fn in enumerate(mask_functions):
            solution = variant_solutions[mask_pattern]
            conflicts = high_conflicts_by_mask[mask_pattern]
            target_conflicts = low_conflicts_by_mask[mask_pattern]
            sacrificed_words = set()
            low_conflicts = target_conflicts
            if conflicts:
                solution, sacrificed_words, low_conflicts = _solve_with_codeword_sacrifices(
                    constrained, matrix_rows, high_rhs_columns[mask_pattern], inside_rows,
                    low_rhs_columns[mask_pattern], free_count, seed=seed + mask_pattern,
                    deadline=deadline,
                    preserve_free_variables=(preserve_free_variables if require_all_decoders else 0),
                )
            erased = [item for item in constrained if item[0] // 8 in sacrificed_words]
            if token_mode == "steered":
                candidate_qr, candidate_payload, _, _, _, candidate_token = build_steered_token_qr_matrix(
                    content, token_length, version, error_level, mask_pattern, solution,
                    prefix_mode="alphanumeric")
            else:
                candidate_qr = build_steered_qr_matrix(content, version, error_level,
                    mask_pattern, solution, mode=payload_encoding)
                candidate_payload, candidate_token = content, None
            raw_candidate_matrix = candidate_qr.matrix.copy()
            # Fixed payload bits outside the allowed shape cannot be steered.
            # Whiten them explicitly, then account for their actual RS symbols.
            candidate_qr.matrix[fixed_dark_masks[mask_pattern] & ~allowed] = False
            # A sacrificed row set is always a union of complete codewords.
            # Whiten every outside module in each selected word, not scattered rows.
            for stream_index, (row, col) in enumerate(locations[:codeword_bits]):
                if stream_index // 8 in sacrificed_words and not allowed[row, col]:
                    candidate_qr.matrix[row, col] = False
            exceptions = _minimal_eye_exceptions(n) if finder_policy == "minimal_eyes" else np.zeros_like(allowed)
            keep = _keep_functional(allowed, version) if finder_policy == "keep_outside" else exceptions
            keep |= format_version_outside
            keep |= anchor_exemptions
            candidate_qr.matrix[reserved & ~allowed & ~keep] = False
            for row, col in remainder_coords:
                candidate_qr.matrix[row, col] = False
            texture = texture_metrics(candidate_qr.matrix, allowed, candidate_qr.reserved_mask)
            target_satisfied = len(inside_coords) - len(low_conflicts)
            fixed_dark_outside = int(np.count_nonzero(fixed_dark_masks[mask_pattern] & ~allowed))
            format_dark_outside = int(np.count_nonzero(
                candidate_qr.matrix & format_version_outside & (format_info_mask | version_info_mask)))
            preliminary_errors = _actual_wrong_codewords(raw_candidate_matrix, candidate_qr.matrix,
                                                         version, error_level, mask_pattern)
            error_counts = {block: preliminary_errors.get(block, 0) for block in budgets}
            feasible = all(error_counts[b] <= budgets[b] for b in budgets)
            rank = mask_candidate_rank(feasible, len(erased), target_satisfied, mask_pattern,
                                       texture_penalty(texture), fixed_dark_outside,
                                       format_dark_outside)
            candidate = (rank, mask_pattern, solution, erased, error_counts, feasible, constrained,
                         target_satisfied, len(inside_coords), candidate_qr, texture, exceptions,
                         raw_candidate_matrix, fixed_dark_outside, format_dark_outside,
                         candidate_payload, candidate_token)
            candidates.append(candidate)
            if best is None or candidate[0] < best[0]:
                best = candidate
    decoder_results = None
    if require_all_decoders:
        from app.engine.compose import render_high_res_qr
        from app.engine.verify import verify_qr_image
        eligible = sorted((candidate for candidate in candidates if candidate[5]), key=lambda item: item[0])
        for candidate in eligible:
            image = render_high_res_qr(candidate[9].matrix, quiet_zone=4, min_resolution=1600)
            verification = verify_qr_image(image, expected_text=candidate[15], test_robustness=False)
            decoder_results = {
                "pyzbar": verification.pyzbar_success,
                "opencv": verification.opencv_success,
                "zxing_cpp": verification.zxing_success,
            }
            if all(decoder_results.values()):
                best = candidate
                break
    (_, mask_pattern, solution, conflicts, error_counts, feasible, constrained,
     target_satisfied, target_total, qr, texture, exceptions, raw_matrix,
     fixed_dark_outside, format_dark_outside, payload_text, token) = best
    # The chosen candidate already has fixed payload modules and complete
    # sacrificed codewords whitened. Retain this block for compatibility with
    # candidate tuples produced by older call paths.

    # Timing and alignment patterns outside the allowed shape are always removed.
    # Finder/format/version exceptions are limited to the explicitly selected policy.
    keep = _keep_functional(allowed, version) if finder_policy == "keep_outside" else exceptions
    keep |= format_version_outside
    keep |= anchor_exemptions
    removed_reserved = reserved & ~allowed & ~keep
    qr.matrix[removed_reserved] = False
    for row, col in remainder_coords:
        qr.matrix[row, col] = False
    dropped = []
    timing = np.zeros_like(removed_reserved)
    timing[6, :] = True
    timing[:, 6] = True
    alignment = _alignment_pattern_template(version)
    if np.any(removed_reserved & alignment):
        dropped.append("alignment patterns outside mask")
    if np.any(removed_reserved & timing):
        dropped.append("timing patterns outside mask")
    functional_outside = reserved & ~allowed & _keep_functional(allowed, version) & ~keep
    if np.any(functional_outside):
        dropped.append("format/version info outside minimal eyes" if finder_policy == "minimal_eyes"
                       else "finder/format/version patterns outside mask")
    satisfied = len(constrained) - len(conflicts)
    actual_percent = 100.0 * float(np.mean(allowed))
    # Estimate the added allowed area needed to remove the excess RS symbols.
    excess_symbols = sum(max(0, error_counts[b] - budgets[b]) for b in budgets)
    min_percent = min(100.0, actual_percent + 800.0 * excess_symbols / (n * n))
    texture = texture_metrics(qr.matrix, allowed, qr.reserved_mask)
    exceptions = keep.copy()
    actual_errors = _actual_wrong_codewords(raw_matrix, qr.matrix, version, error_level, mask_pattern)
    error_counts = {block: actual_errors.get(block, 0) for block in budgets}
    feasible = all(error_counts[b] <= budgets[b] for b in budgets)
    erased_modules = len(conflicts)
    format_dark_outside = int(np.count_nonzero(qr.matrix & format_version_outside &
                                               (format_info_mask | version_info_mask)))
    return SteeringResult(qr, allowed, mask_pattern, solution, len(constrained), satisfied, erased_modules,
                          error_counts, budgets, actual_percent, min_percent, dropped, feasible,
                          target_satisfied, target_total, texture, exceptions, alignment & allowed,
                          anchor_policy, anchor_exemptions, fixed_dark_outside, decoder_results,
                          format_version_outside, format_dark_outside, payload_text, token)


def outside_clean_check(matrix: np.ndarray, allowed_mask: np.ndarray, reserved_exceptions: Optional[np.ndarray] = None) -> Tuple[bool, int]:
    """Count dark matrix modules outside the allowed white mask, ignoring reserved exceptions."""
    outside = ~np.asarray(allowed_mask, dtype=bool)
    if reserved_exceptions is not None:
        outside &= ~np.asarray(reserved_exceptions, dtype=bool)
    count = int(np.count_nonzero(np.asarray(matrix, dtype=bool) & outside))
    return count == 0, count


def outside_pixels_clean_check(image: Image.Image, allowed_mask: np.ndarray, quiet_zone: int = 4,
                              reserved_exceptions: Optional[np.ndarray] = None) -> Tuple[bool, int]:
    """Check rendered dark pixels module-by-module outside the permitted mask."""
    n = allowed_mask.shape[0]
    module_px = image.width // (n + 2 * quiet_zone)
    gray = np.asarray(image.convert("L"))
    active = gray[quiet_zone * module_px:(quiet_zone + n) * module_px,
                  quiet_zone * module_px:(quiet_zone + n) * module_px]
    dark = active.reshape(n, module_px, n, module_px).min(axis=(1, 3)) < 128
    return outside_clean_check(dark, allowed_mask, reserved_exceptions)
