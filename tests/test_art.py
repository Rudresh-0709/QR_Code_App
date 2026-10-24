import numpy as np
import cv2
from time import monotonic
import pytest

from app.engine.art import (
    calculate_error_budgets,
    mask_candidate_rank,
    outside_clean_check,
    outside_pixels_clean_check,
    solve_gf2,
    solve_gf2_multi,
    solve_gf2_priority_multi,
    texture_metrics,
    texture_penalty,
    _minimal_eye_exceptions,
    _alignment_pattern_template,
    blue_noise_target_grid,
    _keep_functional,
    _finder_pattern_mask,
    _solve_with_codeword_sacrifices,
    _timing_pattern_template,
    solve_art_matrix,
)
from app.engine.auto_tune import _place_logo_around_finders
from PIL import Image
from app.engine.compose import calculate_squint_metrics, render_high_res_qr


def test_gf2_solver_returns_solution_and_detects_conflict():
    solution, nullspace, conflicts = solve_gf2([0b11, 0b01, 0b10], [1, 0, 1], 2)
    assert not conflicts
    assert not nullspace
    assert solution == [0, 1]
    assert ((0b11 & sum(bit << i for i, bit in enumerate(solution))).bit_count() & 1) == 1
    assert ((0b01 & sum(bit << i for i, bit in enumerate(solution))).bit_count() & 1) == 0
    assert ((0b10 & sum(bit << i for i, bit in enumerate(solution))).bit_count() & 1) == 1

    _, _, conflicts = solve_gf2([1, 1], [0, 1], 1)
    assert conflicts == [1]


def test_multi_rhs_solver_matches_individual_solves():
    rows = [0b11, 0b01, 0b10, 0b11]
    rhs_columns = [[1, 0, 1, 0], [0, 1, 1, 0]]
    solutions, nullspace, conflicts = solve_gf2_multi(rows, rhs_columns, 2)
    for column, rhs in enumerate(rhs_columns):
        single, single_nullspace, single_conflicts = solve_gf2(rows, rhs, 2)
        assert solutions[column] == single
        assert nullspace == single_nullspace
        assert conflicts[column] == single_conflicts


def test_multi_rhs_solver_honors_expired_deadline():
    with pytest.raises(TimeoutError):
        solve_gf2_multi([0b11], [[1]], 2, deadline=monotonic() - 1)


def test_priority_solver_never_trades_outside_rows_for_inside_targets():
    # x0=0 is the outside-light constraint; the first inside target asks for x0=1
    # and must be discarded, while the independent x1=1 target remains usable.
    solutions, high_conflicts, low_conflicts, free_count = solve_gf2_priority_multi(
        high_rows=[0b01], high_rhs_columns=[[0]],
        low_rows=[0b01, 0b10], low_rhs_columns=[[1, 1]],
        variable_count=2, seed=123,
    )
    solution = solutions[0]
    assert solution == [0, 1]
    assert high_conflicts == [[]]
    assert low_conflicts == [[1]]
    assert free_count == 0


def test_priority_solver_respects_pivot_rows_with_seeded_residual_values():
    solutions, high_conflicts, low_conflicts, free_count = solve_gf2_priority_multi(
        high_rows=[0b001, 0b110], high_rhs_columns=[[1, 0]],
        low_rows=[], low_rhs_columns=[[]], variable_count=3, seed=0,
    )
    bits = solutions[0]
    value = sum(bit << index for index, bit in enumerate(bits))
    assert not high_conflicts[0]
    assert not low_conflicts[0]
    assert free_count == 1
    assert (0b001 & value).bit_count() % 2 == 1
    assert (0b110 & value).bit_count() % 2 == 0


def test_priority_solver_honors_expired_deadline():
    with pytest.raises(TimeoutError):
        solve_gf2_priority_multi([1], [[0]], [], [[]], 1, deadline=monotonic() - 1)


def test_overconstrained_outside_rows_are_sacrificed_by_whole_codeword():
    constrained = [(0, 0), (1, 1), (8, 2)]
    solution, sacrificed, low_conflicts = _solve_with_codeword_sacrifices(
        constrained, [1, 1, 2], [0, 1, 0], [], [], 2,
        seed=12, deadline=monotonic() + 1,
    )
    assert sacrificed == {0}
    assert low_conflicts == []
    assert solution[1] == 0


def test_timing_anchor_template_excludes_finder_zones():
    timing = _timing_pattern_template(65)
    assert timing[6, 8] and timing[6, 56]
    assert timing[8, 6] and timing[56, 6]
    assert not timing[6, 7] and not timing[6, 57]
    assert not timing[7, 6] and not timing[57, 6]


def test_mask_selection_prefers_fewest_conflicts_then_feasibility_and_darkness():
    assert mask_candidate_rank(False, 0, 10, 7) < mask_candidate_rank(True, 1, 100, 0)
    assert mask_candidate_rank(True, 1, 5, 7) < mask_candidate_rank(False, 1, 100, 0)
    assert mask_candidate_rank(True, 1, 10, 2) < mask_candidate_rank(True, 1, 9, 0)
    assert mask_candidate_rank(True, 1, 10, 1) < mask_candidate_rank(True, 1, 10, 2)
    assert mask_candidate_rank(True, 1, 10, 1, 0.0) < mask_candidate_rank(True, 1, 10, 2, 1.0)


def test_texture_metrics_expose_periodic_stripes():
    grid = np.indices((32, 32)).sum(axis=0) % 2 == 0
    metrics = texture_metrics(grid, np.ones_like(grid), np.zeros_like(grid))
    assert metrics["left_right_diff_pp"] < 1
    assert metrics["longest_run"] == 1
    assert metrics["max_autocorrelation"] > .15
    assert texture_penalty(metrics) > 0


def test_blue_noise_target_is_deterministic_balanced_and_run_bounded():
    target = blue_noise_target_grid(65, seed=82)
    assert np.array_equal(target, blue_noise_target_grid(65, seed=82))
    metrics = texture_metrics(target, np.ones_like(target), np.zeros_like(target))
    assert metrics["tile_dark_density_std_pp"] < 8
    assert metrics["longest_run"] <= 8
    assert metrics["max_autocorrelation"] <= .15


def test_blue_noise_target_keeps_a_z_silhouette_visible_after_otsu():
    size = 65
    allowed = np.zeros((size, size), dtype=np.uint8)
    points = np.array([[8, 8], [56, 8], [56, 18], [20, 46], [56, 46],
                       [56, 56], [8, 56], [8, 46], [44, 18], [8, 18]], dtype=np.int32)
    cv2.fillPoly(allowed, [points], 1)
    allowed = allowed.astype(bool)
    reserved = np.zeros_like(allowed)
    target = blue_noise_target_grid(size, 20261023, allowed, reserved)
    image = render_high_res_qr(target & allowed, quiet_zone=4, min_resolution=600)
    metrics = calculate_squint_metrics(image, allowed, 4, reserved, exclude_reserved_from_iou=True)
    assert metrics["iou"] >= .75


def test_minimal_eye_exceptions_cover_only_three_eyes_and_separators():
    exceptions = _minimal_eye_exceptions(65)
    assert int(exceptions.sum()) == 3 * 8 * 8
    assert exceptions[0, 0] and exceptions[7, 7] and exceptions[0, 57]
    assert not exceptions[57, 57]


def test_alignment_pattern_positions_cover_versions_2_and_40():
    version_2 = _alignment_pattern_template(2)
    assert version_2.shape == (25, 25)
    assert version_2[16:21, 16:21].all()  # Version 2 center is (18, 18).
    assert not version_2[20:25, 20:25].all()
    version_40 = _alignment_pattern_template(40)
    assert version_40.shape == (177, 177)
    assert version_40[168:173, 168:173].all()  # Last version-40 center is (170, 170).


def test_finder_placement_fits_all_required_zones_after_rotation():
    n, version = 65, 12
    placement = _place_logo_around_finders(np.ones((n, n), dtype=bool), n, .5,
                                           version=version, return_rotation=True)
    assert placement is not None
    physical, rotation = placement
    required = _finder_pattern_mask(n)
    logical = np.rot90(physical, rotation)
    assert np.all(logical[required])


def test_outside_clean_check_counts_only_dark_modules_outside_allowed_mask():
    matrix = np.array([[1, 1], [0, 1]], dtype=bool)
    allowed = np.array([[1, 0], [0, 1]], dtype=bool)
    assert outside_clean_check(matrix, allowed) == (False, 1)
    exceptions = np.array([[0, 1], [0, 0]], dtype=bool)
    assert outside_clean_check(matrix, allowed, exceptions) == (True, 0)
    matrix[1, 0] = 1
    assert outside_clean_check(matrix, allowed, exceptions) == (False, 1)


def test_rendered_outside_pixel_check_with_quiet_zone():
    allowed = np.array([[1, 0], [0, 1]], dtype=bool)
    # A 2x2 module image with one quiet-zone module on each edge.
    pixels = np.full((4, 4, 3), 255, dtype=np.uint8)
    pixels[1, 1] = 0
    pixels[2, 2] = 0
    image = Image.fromarray(pixels)
    assert outside_pixels_clean_check(image, allowed, quiet_zone=1) == (True, 0)
    pixels[1, 2] = 0
    assert outside_pixels_clean_check(Image.fromarray(pixels), allowed, quiet_zone=1) == (False, 1)


def test_art_matrix_erases_conflicts_and_keeps_every_outside_module_light():
    allowed = np.zeros((65, 65), dtype=bool)
    allowed[8:57, 8:57] = True
    result = solve_art_matrix("https://example.com/c/abc123", allowed, 12, "L",
                              "inside_logo", time_budget_seconds=8.0, seed=19,
                              anchor_policy="timing")
    clean, count = outside_clean_check(result.qr.matrix, result.allowed_mask,
                                       result.reserved_exceptions)
    assert clean
    assert count == 0
    assert result.alignment_pattern_mask is not None
    assert result.alignment_pattern_mask.any()
    assert np.all(~result.alignment_pattern_mask | result.allowed_mask)
    assert result.anchor_exemption_mask is not None
    assert result.anchor_exemption_mask.any()
    assert not np.any(result.anchor_exemption_mask & result.allowed_mask)
    assert result.constraints_satisfied + result.erased_modules == result.constraints_total


def test_error_budget_applies_thirty_percent_margin_to_half_ec_words():
    budgets, ec_words = calculate_error_budgets(1, "L")
    assert list(ec_words.values()) == [7]
    assert list(budgets.values()) == [2]
