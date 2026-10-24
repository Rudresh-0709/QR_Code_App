import React from 'react';
import { Sparkles, SlidersHorizontal } from 'lucide-react';
import { COLOR_PRESETS, QRLogoConfig, RegionColorMode } from '../types/qrLogo';

interface Props {
  config: QRLogoConfig;
  onChange: (partial: Partial<QRLogoConfig>) => void;
  disabled?: boolean;
}

export const QRColorSettings: React.FC<Props> = ({ config, onChange, disabled }) => {
  const applyColorPreset = (presetName: string) => {
    const preset = COLOR_PRESETS.find((p) => p.name === presetName);
    if (!preset) return;
    onChange({
      gradientEnabled: true,
      gradientColorStart: preset.gradientColorStart,
      gradientColorEnd: preset.gradientColorEnd,
      gradientBgStart: preset.gradientBgStart,
      gradientBgEnd: preset.gradientBgEnd,
    });
  };

  return (
    <div className="color-settings-box">
      {/* Gradient On/Off Switch */}
      <div className="switches-row">
        <label className="switch-label font-medium">
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.gradientEnabled}
            onChange={(e) => onChange({ gradientEnabled: e.target.checked })}
          />
          <span className="switch-text font-semibold">Enable Two-Color Gradient Fill</span>
        </label>
      </div>

      {config.gradientEnabled ? (
        <>
          {/* Quick Color Presets */}
          <div className="presets-wrapper">
            <div className="presets-label">
              <Sparkles size={14} className="text-amber-500 inline mr-1" />
              <span>Color Harmony Palettes:</span>
            </div>
            <div className="preset-buttons">
              {COLOR_PRESETS.map((p) => {
                const isActive =
                  config.gradientColorStart.toLowerCase() === p.gradientColorStart.toLowerCase() &&
                  config.gradientColorEnd.toLowerCase() === p.gradientColorEnd.toLowerCase();
                return (
                  <button
                    key={p.name}
                    type="button"
                    className={`preset-pill ${isActive ? 'active' : ''}`}
                    onClick={() => applyColorPreset(p.name)}
                    disabled={disabled}
                    title={p.description}
                  >
                    <span
                      className="color-dot"
                      style={{
                        background: `linear-gradient(135deg, ${p.gradientColorStart}, ${p.gradientColorEnd})`,
                      }}
                    />
                    <span>{p.name.split(' (')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Pickers Grid */}
          <div className="colors-grid mt-2">
            <div className="color-field">
              <label>Gradient Start (Top)</label>
              <div className="color-input-group">
                <input
                  type="color"
                  disabled={disabled}
                  value={config.gradientColorStart}
                  onChange={(e) => onChange({ gradientColorStart: e.target.value })}
                  className="color-swatch"
                />
                <input
                  type="text"
                  disabled={disabled}
                  value={config.gradientColorStart}
                  onChange={(e) => onChange({ gradientColorStart: e.target.value })}
                  className="text-input-hex"
                />
              </div>
            </div>

            <div className="color-field">
              <label>Gradient End (Bottom)</label>
              <div className="color-input-group">
                <input
                  type="color"
                  disabled={disabled}
                  value={config.gradientColorEnd}
                  onChange={(e) => onChange({ gradientColorEnd: e.target.value })}
                  className="color-swatch"
                />
                <input
                  type="text"
                  disabled={disabled}
                  value={config.gradientColorEnd}
                  onChange={(e) => onChange({ gradientColorEnd: e.target.value })}
                  className="text-input-hex"
                />
              </div>
            </div>
          </div>

          {/* Region / Direction Mode */}
          <div className="form-group mt-3">
            <label htmlFor="region-mode-select">
              <SlidersHorizontal size={14} className="inline mr-1 text-slate-600" />
              Gradient Interpolation Direction
            </label>
            <select
              id="region-mode-select"
              disabled={disabled}
              value={config.regionColorMode}
              onChange={(e) => onChange({ regionColorMode: e.target.value as RegionColorMode })}
              className="select-input"
            >
              <option value="vertical_gradient">Smooth Vertical Gradient (Top to Bottom)</option>
              <option value="upper_lower">Upper / Lower Distinct Region Split</option>
            </select>
          </div>
        </>
      ) : (
        <div className="colors-grid mt-2">
          <div className="color-field">
            <label>Foreground Color (Dark Modules)</label>
            <div className="color-input-group">
              <input
                type="color"
                disabled={disabled}
                value={config.foregroundColor}
                onChange={(e) => onChange({ foregroundColor: e.target.value })}
                className="color-swatch"
              />
              <input
                type="text"
                disabled={disabled}
                value={config.foregroundColor}
                onChange={(e) => onChange({ foregroundColor: e.target.value })}
                className="text-input-hex"
              />
            </div>
          </div>

          <div className="color-field">
            <label>Background Color (Light Modules)</label>
            <div className="color-input-group">
              <input
                type="color"
                disabled={disabled}
                value={config.backgroundColor}
                onChange={(e) => onChange({ backgroundColor: e.target.value })}
                className="color-swatch"
              />
              <input
                type="text"
                disabled={disabled}
                value={config.backgroundColor}
                onChange={(e) => onChange({ backgroundColor: e.target.value })}
                className="text-input-hex"
              />
            </div>
          </div>
        </div>
      )}

      {/* Transparent Background switch */}
      <div className="switches-grid mt-3">
        <label className="switch-label">
          <input
            type="checkbox"
            disabled={disabled}
            checked={config.transparentBackground}
            onChange={(e) => onChange({ transparentBackground: e.target.checked })}
          />
          <span className="switch-text">Transparent Background (Leaves exterior canvas clear)</span>
        </label>
      </div>
    </div>
  );
};
