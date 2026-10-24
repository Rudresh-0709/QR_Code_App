import { TileSizeLimits } from '../types/qrLogo';

/**
 * Estimate the QR symbol size (modules per side) for a given payload at error correction 'H'.
 */
export function estimateSymbolModules(payload: string): { version: number; modules: number } {
  const len = payload.trim().length;
  if (len <= 14) return { version: 1, modules: 21 };
  if (len <= 26) return { version: 2, modules: 25 };
  if (len <= 42) return { version: 3, modules: 29 };
  if (len <= 62) return { version: 4, modules: 33 };
  if (len <= 84) return { version: 5, modules: 37 };
  if (len <= 106) return { version: 6, modules: 41 };
  if (len <= 122) return { version: 7, modules: 45 };
  if (len <= 152) return { version: 8, modules: 49 };
  if (len <= 180) return { version: 9, modules: 53 };
  if (len <= 213) return { version: 10, modules: 57 };
  if (len <= 251) return { version: 11, modules: 61 };
  if (len <= 287) return { version: 12, modules: 65 };
  if (len <= 331) return { version: 13, modules: 69 };
  if (len <= 362) return { version: 14, modules: 73 };
  if (len <= 412) return { version: 15, modules: 77 };
  return { version: 16, modules: 81 };
}

/**
 * Calculate smart minimum and maximum QR tile sizes based on:
 * 1. Mobile phone scanner optical limits (at least 2px per QR module)
 * 2. Silhouette fit (at least 1-2 complete QR tiles must fit in the logo canvas)
 * 3. Output resolution and logo aspect ratio
 */
export function calculateSmartTileLimits(
  payload: string,
  outputResolution: number,
  logoDimensions?: { width: number; height: number } | null,
  backendLimits?: Partial<TileSizeLimits> | null
): TileSizeLimits {
  // If backend provided verified limits, honor them as baseline
  if (backendLimits && backendLimits.minTileSize && backendLimits.maxTileSize) {
    return {
      minTileSize: backendLimits.minTileSize,
      maxTileSize: backendLimits.maxTileSize,
      recommendedTileSize: backendLimits.recommendedTileSize || 90,
      minExplanation: backendLimits.minExplanation || 'Minimum size ensures optical scannability on phones.',
      maxExplanation: backendLimits.maxExplanation || 'Maximum size ensures the QR pattern fits inside the logo.',
      symbolModules: backendLimits.symbolModules || 29,
      qrVersion: backendLimits.qrVersion || 3,
    };
  }

  const { version, modules } = estimateSymbolModules(payload);

  // Optical scan floor: Each QR module must be at least 2 pixels wide
  const opticalMin = modules * 2;
  const resolutionScaleMin = Math.round(outputResolution * 0.05);
  const minTileSize = Math.max(50, Math.max(opticalMin, resolutionScaleMin));

  // Determine effective canvas height based on logo proportions
  let minCanvasDimension = outputResolution;
  if (logoDimensions && logoDimensions.width > 0 && logoDimensions.height > 0) {
    const aspect = logoDimensions.height / logoDimensions.width;
    const canvasHeight = Math.round(outputResolution * aspect);
    minCanvasDimension = Math.min(outputResolution, canvasHeight);
  }

  // Maximum cap: Tile should not exceed ~35% of shortest canvas dimension
  // so at least 1-2 full QR symbols fit inside the logo shape
  const maxTileByCanvas = Math.round(minCanvasDimension * 0.35);
  const maxTileSize = Math.min(320, Math.max(minTileSize + 30, maxTileByCanvas));

  // Recommended sweet spot: ~3px per module, clamped to middle 40% of range
  const recommendedOpt = modules * 3;
  const recommendedTileSize = Math.min(
    maxTileSize - 15,
    Math.max(minTileSize + 10, recommendedOpt)
  );

  return {
    minTileSize,
    maxTileSize,
    recommendedTileSize,
    symbolModules: modules,
    qrVersion: version,
    minExplanation: `Too small (< ${minTileSize}px) creates sub-pixel modules that cannot be reliably decoded by mobile camera sensors.`,
    maxExplanation: `Too large (> ${maxTileSize}px) prevents complete QR codes from fitting within the logo silhouette and degrades brand contours.`,
  };
}

/**
 * Classify current tile size for real-time user feedback.
 */
export function getScannabilityRating(tileSize: number, limits: TileSizeLimits): {
  rating: 'optimal' | 'dense' | 'large' | 'warning_min' | 'warning_max';
  label: string;
  badgeClass: string;
} {
  if (tileSize < limits.minTileSize) {
    return {
      rating: 'warning_min',
      label: 'Too Small — Unreliable Scan',
      badgeClass: 'rating-danger',
    };
  }
  if (tileSize > limits.maxTileSize) {
    return {
      rating: 'warning_max',
      label: 'Too Large — Silhouette Loss',
      badgeClass: 'rating-danger',
    };
  }
  if (tileSize <= limits.minTileSize + 12) {
    return {
      rating: 'dense',
      label: 'Dense Micro-Tiles (Hold Camera Close)',
      badgeClass: 'rating-amber',
    };
  }
  if (tileSize >= limits.maxTileSize - 20) {
    return {
      rating: 'large',
      label: 'Large Tiles (Fewer Repeats)',
      badgeClass: 'rating-blue',
    };
  }
  return {
    rating: 'optimal',
    label: 'Optimal Scannability & Detail',
    badgeClass: 'rating-success',
  };
}
