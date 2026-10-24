import React from 'react';
import {
  Layers,
  Grid,
  Download,
} from 'lucide-react';
import { DownloadFormat, FillMode, QRLogoConfig } from '../types/qrLogo';

interface Props {
  config: QRLogoConfig;
  onChange: (partial: Partial<QRLogoConfig>) => void;
  disabled?: boolean;
}

export const QRAdvancedSettings: React.FC<Props> = ({ config, onChange, disabled }) => {
  return (
    <div className="advanced-settings-box">
      {/* 1. Canvas Output Resolution */}
      <div className="form-group">
        <div className="label-row">
          <label htmlFor="res-slider">
            Output Canvas Width: <span className="highlight-val">{config.outputResolution}px</span>
          </label>
          <span className="tip-badge">Canvas scale</span>
        </div>
        <input
          id="res-slider"
          type="range"
          min="600"
          max="1600"
          step="100"
          value={config.outputResolution}
          disabled={disabled}
          onChange={(e) => onChange({ outputResolution: Number(e.target.value) })}
          className="slider-input"
        />
        <div className="slider-hints">
          <span>600px (Fast)</span>
          <span>1000px (Standard)</span>
          <span>1600px (Ultra-HD)</span>
        </div>
      </div>

      {/* 2. Tiling Layout Mode */}
      <div className="form-group mt-3">
        <label htmlFor="adv-fill-mode">
          <Grid size={14} className="inline mr-1 text-slate-600" />
          Pattern Tiling Algorithm
        </label>
        <select
          id="adv-fill-mode"
          disabled={disabled}
          value={config.mode}
          onChange={(e) => onChange({ mode: e.target.value as FillMode })}
          className="select-input"
        >
          <option value="seamless_tiled_fill">Seamless Tiled Fill (Default edge-to-edge)</option>
          <option value="seamless_staggered_fill">Seamless Staggered Fill (Half-pitch offset)</option>
          <option value="scaled_density_variants">Scaled Density Fill</option>
        </select>
      </div>

      {/* 3. Row Stagger & Row Offset */}
      <div className="switches-grid mt-2">
        <label className="switch-label">
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.staggerRows}
            onChange={(e) => onChange({ staggerRows: e.target.checked })}
          />
          <span className="switch-text">Stagger Alternating Tile Rows</span>
        </label>
      </div>

      {config.staggerRows && (
        <div className="form-group mt-2">
          <div className="label-row">
            <label htmlFor="row-offset-slider">
              Horizontal Row Shift: <span className="highlight-val">{config.rowOffset}px</span>
            </label>
          </div>
          <input
            id="row-offset-slider"
            type="range"
            min="0"
            max="60"
            step="2"
            value={config.rowOffset}
            disabled={disabled}
            onChange={(e) => onChange({ rowOffset: Number(e.target.value) })}
            className="slider-input"
          />
        </div>
      )}

      {/* 4. Rendering Smoothing & Supersampling */}
      <div className="switches-grid mt-3">
        <label className="switch-label">
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.smoothing}
            onChange={(e) => onChange({ smoothing: e.target.checked })}
          />
          <span className="switch-text">Anti-Aliasing & Module Smoothing</span>
        </label>

        <label className="switch-label">
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.edgeSmoothing}
            onChange={(e) => onChange({ edgeSmoothing: e.target.checked })}
          />
          <span className="switch-text">Logo Mask Edge Smoothing</span>
        </label>
      </div>

      {/* 5. Mask Smoothing Strength (Supersampling) */}
      <div className="form-group mt-3">
        <div className="label-row">
          <label htmlFor="supersample-slider">
            <Layers size={14} className="inline mr-1 text-slate-600" />
            Mask Supersampling Factor: <span className="highlight-val">{config.maskSmoothingStrength}x</span>
          </label>
          <span className="tip-badge">Quality</span>
        </div>
        <input
          id="supersample-slider"
          type="range"
          min="1"
          max="8"
          step="1"
          value={config.maskSmoothingStrength}
          disabled={disabled}
          onChange={(e) => onChange({ maskSmoothingStrength: Number(e.target.value) })}
          className="slider-input"
        />
        <div className="slider-hints">
          <span>1x (Crisp pixel edges)</span>
          <span>4x (Balanced quality)</span>
          <span>8x (Ultra-fine curves)</span>
        </div>
      </div>

      {/* 6. Alpha Threshold */}
      <div className="form-group mt-2">
        <div className="label-row">
          <label htmlFor="alpha-thresh">
            Silhouette Alpha Threshold: <span className="highlight-val">{config.alphaThreshold}</span>
          </label>
          <span className="tip-badge">Cutoff 0-254</span>
        </div>
        <input
          id="alpha-thresh"
          type="range"
          min="1"
          max="128"
          step="1"
          value={config.alphaThreshold}
          disabled={disabled}
          onChange={(e) => onChange({ alphaThreshold: Number(e.target.value) })}
          className="slider-input"
        />
      </div>

      {/* 7. Default Export Format */}
      <div className="form-group mt-3">
        <label htmlFor="adv-format">
          <Download size={14} className="inline mr-1 text-slate-600" />
          Default Download Format
        </label>
        <select
          id="adv-format"
          disabled={disabled}
          value={config.downloadFormat}
          onChange={(e) => onChange({ downloadFormat: e.target.value as DownloadFormat })}
          className="select-input"
        >
          <option value="png">PNG (Lossless, Transparent Canvas)</option>
          <option value="webp">WEBP (Compact, Modern Web)</option>
          <option value="jpeg">JPEG (Solid White Canvas)</option>
        </select>
      </div>
    </div>
  );
};
