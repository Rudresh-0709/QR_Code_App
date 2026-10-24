"""Continuous QR tiling clipped to a logo silhouette."""

from __future__ import annotations

import numpy as np

from .models import QRPlacement
from .qr import MiniQR


class QRPatternTiler:
    """Repeat a single QR matrix across the full canvas before silhouette clipping."""

    def tile(
        self,
        silhouette_mask: np.ndarray,
        qr: MiniQR,
        *,
        module_px: int,
        horizontal_spacing_px: int = 0,
        vertical_spacing_px: int = 0,
        row_offset_px: int = 0,
        stagger_rows: bool = False,
        overlap_px: int = 0,
    ) -> tuple[list[QRPlacement], np.ndarray]:
        if module_px < 1:
            raise ValueError("module_px must be at least one pixel.")
        if min(horizontal_spacing_px, vertical_spacing_px, overlap_px) < 0:
            raise ValueError("Tile gaps and overlap cannot be negative.")

        tile_size = qr.symbol_modules * module_px
        pitch_x = tile_size + horizontal_spacing_px - overlap_px
        pitch_y = tile_size + vertical_spacing_px - overlap_px
        if pitch_x < 1 or pitch_y < 1:
            raise ValueError("Tile overlap must be smaller than the repeated QR tile size.")

        height, width = silhouette_mask.shape
        coverage = np.zeros((height, width), dtype=bool)
        placements: list[QRPlacement] = []
        phase_x = row_offset_px % pitch_x
        y = -pitch_y
        row = 0
        while y < height:
            shift = phase_x
            if stagger_rows and row % 2:
                shift = (shift + pitch_x // 2) % pitch_x
            x = -pitch_x + shift
            while x < width:
                x0 = max(0, x)
                y0 = max(0, y)
                x1 = min(width, x + tile_size)
                y1 = min(height, y + tile_size)
                if x0 < x1 and y0 < y1 and np.any(silhouette_mask[y0:y1, x0:x1]):
                    placements.append(
                        QRPlacement(
                            x=x,
                            y=y,
                            size_px=tile_size,
                            module_px=module_px,
                            version=qr.version,
                            error_correction=qr.error_correction,
                        )
                    )
                    coverage[y0:y1, x0:x1] = True
                x += pitch_x
            y += pitch_y
            row += 1
        return placements, coverage


def count_placement_overlaps(placements: list[QRPlacement]) -> int:
    """Count overlapping pairs; overlaps are intentional when explicitly requested."""
    ordered = sorted(placements, key=lambda item: (item.y, item.x))
    previous: list[QRPlacement] = []
    count = 0
    for item in ordered:
        previous = [other for other in previous if other.bottom > item.y]
        count += sum(item.x < other.right and other.x < item.right for other in previous)
        previous.append(item)
    return count
