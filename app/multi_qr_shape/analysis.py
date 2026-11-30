"""Universal geometric and topological shape analysis for arbitrary logo silhouettes."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any

import cv2
import numpy as np


@dataclass(frozen=True)
class CandidateRegion:
    """A viable rectangular or square area inside the silhouette for QR placement."""
    center_x: int
    center_y: int
    size_px: int
    clearance_px: int
    component_id: int
    score: float
    box: tuple[int, int, int, int]  # (x, y, width, height)

    @property
    def x(self) -> int:
        return self.box[0]

    @property
    def y(self) -> int:
        return self.box[1]

    @property
    def width(self) -> int:
        return self.box[2]

    @property
    def height(self) -> int:
        return self.box[3]

    @property
    def right(self) -> int:
        return self.x + self.width

    @property
    def bottom(self) -> int:
        return self.y + self.height


@dataclass
class ShapeAnalysisResult:
    """Quantitative geometric measurements of an arbitrary silhouette mask."""
    canvas_size: tuple[int, int]  # (width, height)
    visible_pixels: int
    silhouette_coverage_percent: float
    num_connected_components: int
    num_holes: int
    aspect_ratio: float
    shape_category: str
    max_inscribed_square_size: int
    max_inscribed_square_center: tuple[int, int]  # (x, y)
    max_thickness_px: int
    mean_thickness_px: float
    median_thickness_px: float
    candidate_regions: list[CandidateRegion] = field(default_factory=list)
    component_stats: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        # Ensure candidate regions boxes are serializable
        return data


class ShapeAnalyzer:
    """Analyze arbitrary 2D binary silhouettes without assumptions about geometry or identity."""

    @staticmethod
    def analyze(mask: np.ndarray) -> ShapeAnalysisResult:
        """Extract topological, dimensional, and thickness characteristics from a binary mask."""
        if mask.ndim != 2 or not mask.size:
            raise ValueError("Silhouette mask must be a non-empty 2D array.")

        binary = (mask > 0).astype(np.uint8)
        height, width = binary.shape
        visible_pixels = int(np.count_nonzero(binary))
        total_pixels = height * width
        coverage_pct = round(100.0 * visible_pixels / max(1, total_pixels), 2)

        if visible_pixels == 0:
            return ShapeAnalysisResult(
                canvas_size=(width, height),
                visible_pixels=0,
                silhouette_coverage_percent=0.0,
                num_connected_components=0,
                num_holes=0,
                aspect_ratio=round(width / max(1, height), 2),
                shape_category="empty",
                max_inscribed_square_size=0,
                max_inscribed_square_center=(0, 0),
                max_thickness_px=0,
                mean_thickness_px=0.0,
                median_thickness_px=0.0,
            )

        # 1. Connected components analysis
        num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(
            binary, connectivity=8
        )
        # Label 0 is background; actual components are 1 to num_labels - 1
        num_components = max(0, num_labels - 1)
        component_details: list[dict[str, Any]] = []
        for i in range(1, num_labels):
            x, y, w, h, area = stats[i]
            cx, cy = centroids[i]
            component_details.append({
                "id": i,
                "area": int(area),
                "box": (int(x), int(y), int(w), int(h)),
                "centroid": (round(float(cx), 1), round(float(cy), 1)),
                "aspect_ratio": round(w / max(1, h), 2),
            })
        component_details.sort(key=lambda c: c["area"], reverse=True)

        # 2. Transparent holes detection
        # Connected components of inverted mask that do not touch the image border
        inverted = (1 - binary).astype(np.uint8)
        num_inv, inv_labels, inv_stats, _ = cv2.connectedComponentsWithStats(
            inverted, connectivity=4
        )
        # Find which inverted labels touch the canvas boundary
        border_labels = set()
        border_labels.update(inv_labels[0, :].tolist())
        border_labels.update(inv_labels[-1, :].tolist())
        border_labels.update(inv_labels[:, 0].tolist())
        border_labels.update(inv_labels[:, -1].tolist())

        hole_count = 0
        total_hole_area = 0
        for i in range(num_inv):
            if i not in border_labels:
                hole_count += 1
                total_hole_area += int(inv_stats[i, cv2.CC_STAT_AREA])

        # 3. Distance transform for inscribed squares and thickness
        # Chebyshev distance (cv2.DIST_C): dist_c[y, x] = r means a square of side (2r - 1) fits inside
        dist_c = cv2.distanceTransform(np.pad(binary, 1, constant_values=0), cv2.DIST_C, 3)[1:-1, 1:-1]
        # Euclidean distance for boundary clearance and smooth curvature
        dist_l2 = cv2.distanceTransform(np.pad(binary, 1, constant_values=0), cv2.DIST_L2, 5)[1:-1, 1:-1]

        max_c = float(np.max(dist_c))
        max_idx = np.unravel_index(np.argmax(dist_c), dist_c.shape)
        max_center_y, max_center_x = int(max_idx[0]), int(max_idx[1])
        # Maximum square size that fits strictly inside the mask
        max_inscribed_square = max(0, int(2 * max_c - 1))

        # Thickness distribution across visible pixels
        visible_thickness = dist_l2[binary > 0]
        max_thickness = int(round(2 * np.max(visible_thickness))) if visible_thickness.size else 0
        mean_thickness = round(float(2 * np.mean(visible_thickness)), 1) if visible_thickness.size else 0.0
        median_thickness = round(float(2 * np.median(visible_thickness)), 1) if visible_thickness.size else 0.0

        # Bounding box of all visible pixels
        ys, xs = np.where(binary > 0)
        min_x, max_x = int(np.min(xs)), int(np.max(xs))
        min_y, max_y = int(np.min(ys)), int(np.max(ys))
        bbox_w = max_x - min_x + 1
        bbox_h = max_y - min_y + 1
        shape_aspect = round(bbox_w / max(1, bbox_h), 2)

        # 4. Infer shape category dynamically
        if num_components > 1:
            shape_category = "multi_component"
        elif hole_count > 0 and (total_hole_area / max(1, visible_pixels)) > 0.15:
            shape_category = "hollow_ring"
        elif shape_aspect > 2.2:
            shape_category = "elongated_horizontal"
        elif shape_aspect < 0.45:
            shape_category = "elongated_vertical"
        elif mean_thickness < 20:
            shape_category = "thin_geometry"
        else:
            shape_category = "compact_silhouette"

        # 5. Extract and rank candidate placement regions using local maxima of distance transform
        candidates = ShapeAnalyzer._extract_candidates(
            dist_c, dist_l2, labels, width, height, max_inscribed_square
        )

        return ShapeAnalysisResult(
            canvas_size=(width, height),
            visible_pixels=visible_pixels,
            silhouette_coverage_percent=coverage_pct,
            num_connected_components=num_components,
            num_holes=hole_count,
            aspect_ratio=shape_aspect,
            shape_category=shape_category,
            max_inscribed_square_size=max_inscribed_square,
            max_inscribed_square_center=(max_center_x, max_center_y),
            max_thickness_px=max_thickness,
            mean_thickness_px=mean_thickness,
            median_thickness_px=median_thickness,
            candidate_regions=candidates,
            component_stats=component_details,
        )

    @staticmethod
    def _extract_candidates(
        dist_c: np.ndarray,
        dist_l2: np.ndarray,
        labels: np.ndarray,
        width: int,
        height: int,
        max_possible_square: int,
    ) -> list[CandidateRegion]:
        """Find local maxima peaks in the distance transform representing natural interior chambers."""
        if max_possible_square < 16:
            return []

        # Morphological dilation peak detection
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (11, 11))
        dilated = cv2.dilate(dist_c, kernel)
        peaks = (dist_c == dilated) & (dist_c >= 12)

        peak_ys, peak_xs = np.where(peaks)
        raw_candidates: list[tuple[int, int, int, float]] = []
        for py, px in zip(peak_ys, peak_xs):
            radius = int(dist_c[py, px])
            sq_size = 2 * radius - 1
            if sq_size >= 24:
                raw_candidates.append((int(px), int(py), sq_size, float(dist_l2[py, px])))

        # Sort by square size descending
        raw_candidates.sort(key=lambda item: item[2], reverse=True)

        # Deduplicate candidates that overlap closely
        deduped: list[CandidateRegion] = []
        for cx, cy, sq_size, l2_clearance in raw_candidates:
            # Check if too close to an existing candidate
            too_close = any(
                abs(cx - prev.center_x) < (sq_size // 3) and abs(cy - prev.center_y) < (sq_size // 3)
                for prev in deduped
            )
            if not too_close:
                half = sq_size // 2
                x0 = cx - half
                y0 = cy - half
                comp_id = int(labels[cy, cx]) if 0 <= cy < height and 0 <= cx < width else 0

                # Score candidate: size fit (50%), boundary clearance (30%), visual balance (20%)
                size_ratio = min(1.0, sq_size / max(1.0, float(max_possible_square)))
                centrality = 1.0 - (abs(cx - width / 2) / width + abs(cy - height / 2) / height)
                score = round(0.50 * size_ratio + 0.30 * min(1.0, l2_clearance / 50.0) + 0.20 * centrality, 3)

                deduped.append(CandidateRegion(
                    center_x=cx,
                    center_y=cy,
                    size_px=sq_size,
                    clearance_px=int(round(l2_clearance)),
                    component_id=comp_id,
                    score=score,
                    box=(x0, y0, sq_size, sq_size),
                ))
            if len(deduped) >= 8:
                break

        # Re-sort deduped by score descending
        deduped.sort(key=lambda c: c.score, reverse=True)
        return deduped
