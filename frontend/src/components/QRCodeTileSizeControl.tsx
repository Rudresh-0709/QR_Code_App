import React, { ChangeEvent } from 'react';
import { Sliders, ShieldCheck, AlertTriangle, Sparkles } from 'lucide-react';
import { TileSizeLimits } from '../types/qrLogo';
import { getScannabilityRating } from '../utils/qrLimits';

interface Props {
  tileSize: number;
  limits: TileSizeLimits;
  onChange: (newSize: number) => void;
  disabled?: boolean;
}

export const QRCodeTileSizeControl: React.FC<Props> = ({
  tileSize,
  limits,
  onChange,
  disabled,
}) => {
  const rating = getScannabilityRating(tileSize, limits);

  const handleSliderChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(Number(e.target.value));
  };

  const handleNumberChange = (e: ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (!isNaN(val)) {
      onChange(val);
    }
  };

  const handleBlur = () => {
    // Clamp to safe limits on blur if user entered out-of-range value
    if (tileSize < limits.minTileSize) {
      onChange(limits.minTileSize);
    } else if (tileSize > limits.maxTileSize) {
      onChange(limits.maxTileSize);
    }
  };

  const setPresetSize = (size: number) => {
    onChange(Math.max(limits.minTileSize, Math.min(limits.maxTileSize, size)));
  };

  const isOutOfRange = tileSize < limits.minTileSize || tileSize > limits.maxTileSize;

  return (
    <div className="tile-size-control-box">
      {/* Label and Value Row */}
      <div className="tile-size-header-row">
        <div className="header-label-group">
          <Sliders size={16} className="text-indigo-600 inline mr-1.5" />
          <label htmlFor="tile-size-input" className="control-main-label">
            QR Tile Size:
          </label>
          <div className="active-bounds-badge" title="Computed from current output resolution, logo dimensions, and QR module minimums">
            <span>Range: {limits.minTileSize}px – {limits.maxTileSize}px</span>
          </div>
        </div>

        {/* Dual Input: Number field */}
        <div className="number-input-wrapper">
          <input
            id="tile-size-input"
            type="number"
            min={limits.minTileSize}
            max={limits.maxTileSize}
            step="1"
            value={tileSize}
            disabled={disabled}
            onChange={handleNumberChange}
            onBlur={handleBlur}
            className={`tile-number-input ${isOutOfRange ? 'out-of-bounds' : ''}`}
          />
          <span className="unit-label">px</span>
        </div>
      </div>

      {/* Slider Control */}
      <div className="slider-wrapper">
        <input
          type="range"
          min={limits.minTileSize}
          max={limits.maxTileSize}
          step="1"
          value={Math.min(limits.maxTileSize, Math.max(limits.minTileSize, tileSize))}
          disabled={disabled}
          onChange={handleSliderChange}
          className="slider-input"
        />
        <div className="slider-bounds-legend">
          <span className="bound-label" title={limits.minExplanation}>
            Min: {limits.minTileSize}px (Mobile scan floor)
          </span>
          <span className="bound-recommended" title="Calculated balanced sweet spot">
            Recommended: ~{limits.recommendedTileSize}px
          </span>
          <span className="bound-label" title={limits.maxExplanation}>
            Max: {limits.maxTileSize}px (Silhouette cap)
          </span>
        </div>
      </div>

      {/* Scannability Rating & Feedback */}
      <div className={`rating-status-bar ${rating.badgeClass}`}>
        <div className="rating-left">
          {rating.rating === 'optimal' ? (
            <ShieldCheck size={15} className="mr-1" />
          ) : rating.rating === 'warning_min' || rating.rating === 'warning_max' ? (
            <AlertTriangle size={15} className="mr-1" />
          ) : (
            <Sparkles size={15} className="mr-1" />
          )}
          <span className="rating-text">{rating.label}</span>
        </div>
        <span className="rating-modules-info">
          ~{(tileSize / limits.symbolModules).toFixed(1)} px/module
        </span>
      </div>

      {/* Explanatory Warning if Out of Bounds */}
      {tileSize < limits.minTileSize && (
        <div className="limit-warning-alert danger">
          <AlertTriangle size={14} className="alert-icon" />
          <p>{limits.minExplanation}</p>
        </div>
      )}
      {tileSize > limits.maxTileSize && (
        <div className="limit-warning-alert warning">
          <AlertTriangle size={14} className="alert-icon" />
          <p>{limits.maxExplanation}</p>
        </div>
      )}

      {/* Quick Jump Buttons */}
      <div className="quick-size-shortcuts">
        <span className="shortcut-label">Quick sizes:</span>
        <button
          type="button"
          className={`btn-shortcut ${tileSize === limits.minTileSize ? 'active' : ''}`}
          onClick={() => setPresetSize(limits.minTileSize)}
          disabled={disabled}
          title="Dense repeats filling fine logo contours"
        >
          Dense ({limits.minTileSize}px)
        </button>
        <button
          type="button"
          className={`btn-shortcut ${tileSize === limits.recommendedTileSize ? 'active' : ''}`}
          onClick={() => setPresetSize(limits.recommendedTileSize)}
          disabled={disabled}
          title="Optimal balance of clarity and scannability"
        >
          Recommended ({limits.recommendedTileSize}px)
        </button>
        <button
          type="button"
          className={`btn-shortcut ${tileSize === limits.maxTileSize - 20 ? 'active' : ''}`}
          onClick={() => setPresetSize(limits.maxTileSize - 20)}
          disabled={disabled}
          title="Fewer, larger tiles for high visibility"
        >
          Large ({limits.maxTileSize - 20}px)
        </button>
      </div>
    </div>
  );
};
