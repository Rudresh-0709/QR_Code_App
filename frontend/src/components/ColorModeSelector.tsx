import React from 'react';
import { ColorMode, CustomColorType, GradientStop, GradientType } from '../types/qrLogo';
import { ColorWheelPicker } from './ColorWheelPicker';
import { HexColorInput } from './HexColorInput';
import { GradientEditor } from './GradientEditor';
import { Palette, Image as ImageIcon, Sliders, ShieldCheck, RefreshCw } from 'lucide-react';

interface ColorModeSelectorProps {
  colorMode: ColorMode;
  customColorType: CustomColorType;
  solidColor: string;
  gradientType: GradientType;
  gradientAngle: number;
  gradientStops: GradientStop[];
  originalColorSaturation: number;
  originalColorBrightness: number;
  originalColorContrast: number;
  originalColorSmoothing: number;
  hasLogo: boolean;
  eyeFrameColor?: string;
  eyeBallColor?: string;
  onColorModeChange: (mode: ColorMode) => void;
  onCustomColorTypeChange: (type: CustomColorType) => void;
  onSolidColorChange: (color: string) => void;
  onGradientTypeChange: (type: GradientType) => void;
  onGradientAngleChange: (angle: number) => void;
  onGradientStopsChange: (stops: GradientStop[]) => void;
  onEyeFrameColorChange?: (color: string) => void;
  onEyeBallColorChange?: (color: string) => void;
  onOriginalColorParamsChange: (params: {
    saturation?: number;
    brightness?: number;
    contrast?: number;
    smoothing?: number;
  }) => void;
}

export const ColorModeSelector: React.FC<ColorModeSelectorProps> = ({
  colorMode,
  customColorType,
  solidColor,
  gradientType,
  gradientAngle,
  gradientStops,
  originalColorSaturation,
  originalColorBrightness,
  originalColorContrast,
  originalColorSmoothing,
  hasLogo,
  eyeFrameColor,
  eyeBallColor,
  onColorModeChange,
  onCustomColorTypeChange,
  onSolidColorChange,
  onGradientTypeChange,
  onGradientAngleChange,
  onGradientStopsChange,
  onEyeFrameColorChange,
  onEyeBallColorChange,
  onOriginalColorParamsChange,
}) => {
  return (
    <div className="color-mode-selector space-y-3">
      {/* Primary Mode Tabs: Mode 1 vs Mode 2 */}
      <div className="color-mode-tabs">
        <button
          type="button"
          className={`btn-mode-tab ${colorMode === 'original_image' ? 'active' : ''}`}
          onClick={() => onColorModeChange('original_image')}
        >
          <ImageIcon size={15} />
          <span>Original Image Colors</span>
        </button>

        <button
          type="button"
          className={`btn-mode-tab ${colorMode === 'custom' ? 'active' : ''}`}
          onClick={() => onColorModeChange('custom')}
        >
          <Palette size={15} />
          <span>Custom Colors</span>
        </button>
      </div>

      {/* MODE 1: ORIGINAL IMAGE COLORS */}
      {colorMode === 'original_image' && (
        <div className="mode-content-panel">
          <div className="mode-info-callout">
            <ShieldCheck size={18} className="text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-slate-800">Spatial Color Sampling</strong>
              <span className="text-slate-600">
                Modules sample colors directly from your uploaded logo (e.g. pink petals & green leaves) with automatic luminance modulation for camera scannability.
              </span>
            </div>
          </div>

          {!hasLogo && (
            <div className="limit-warning-alert warning">
              <span>⚠️ Upload a colored logo PNG above to see regional color sampling in action.</span>
            </div>
          )}

          {/* Adjustment Sliders */}
          <div className="sliders-stack pt-1">
            <div className="flex items-center justify-between pb-1 border-b border-slate-200">
              <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Sliders size={13} />
                Image Color Fine-Tuning
              </span>
              <button
                type="button"
                className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors"
                onClick={() => {
                  onOriginalColorParamsChange({
                    saturation: 1.0,
                    brightness: 1.0,
                    contrast: 1.0,
                    smoothing: 0.0,
                  });
                }}
                title="Reset sliders to default"
              >
                <RefreshCw size={11} />
                Reset
              </button>
            </div>

            {/* Saturation Slider */}
            <div className="form-group">
              <div className="label-row">
                <label>Saturation</label>
                <span className="highlight-val">{Math.round(originalColorSaturation * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={Math.round(originalColorSaturation * 100)}
                onChange={(e) =>
                  onOriginalColorParamsChange({ saturation: parseInt(e.target.value) / 100 })
                }
                className="slider-input"
              />
            </div>

            {/* Brightness Slider */}
            <div className="form-group">
              <div className="label-row">
                <label>Brightness</label>
                <span className="highlight-val">{Math.round(originalColorBrightness * 100)}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={150}
                step={5}
                value={Math.round(originalColorBrightness * 100)}
                onChange={(e) =>
                  onOriginalColorParamsChange({ brightness: parseInt(e.target.value) / 100 })
                }
                className="slider-input"
              />
            </div>

            {/* Contrast Slider */}
            <div className="form-group">
              <div className="label-row">
                <label>Contrast</label>
                <span className="highlight-val">{Math.round(originalColorContrast * 100)}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={150}
                step={5}
                value={Math.round(originalColorContrast * 100)}
                onChange={(e) =>
                  onOriginalColorParamsChange({ contrast: parseInt(e.target.value) / 100 })
                }
                className="slider-input"
              />
            </div>

            {/* Color Smoothing Slider */}
            <div className="form-group">
              <div className="label-row">
                <label>Color Smoothing</label>
                <span className="highlight-val">{Math.round(originalColorSmoothing * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(originalColorSmoothing * 100)}
                onChange={(e) =>
                  onOriginalColorParamsChange({ smoothing: parseInt(e.target.value) / 100 })
                }
                className="slider-input"
              />
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: CUSTOM COLORS */}
      {colorMode === 'custom' && (
        <div className="custom-colors-mode-panel space-y-3">
          {/* Sub-tabs: Solid vs Gradient */}
          <div className="custom-sub-tabs">
            <button
              type="button"
              className={`btn-sub-tab ${customColorType === 'gradient' ? 'active' : ''}`}
              onClick={() => onCustomColorTypeChange('gradient')}
            >
              Multi-Stop Gradient
            </button>
            <button
              type="button"
              className={`btn-sub-tab ${customColorType === 'solid' ? 'active' : ''}`}
              onClick={() => onCustomColorTypeChange('solid')}
            >
              Solid Color
            </button>
          </div>

          {customColorType === 'solid' ? (
            <div className="mode-content-panel">
              <ColorWheelPicker
                color={solidColor}
                onChange={onSolidColorChange}
                label="Module Foreground Color"
              />
            </div>
          ) : (
            <GradientEditor
              stops={gradientStops}
              gradientType={gradientType}
              gradientAngle={gradientAngle}
              onStopsChange={onGradientStopsChange}
              onTypeChange={onGradientTypeChange}
              onAngleChange={onGradientAngleChange}
            />
          )}

          {/* Unified Eye Color Section (Single bar, no presets, sets both frame & ball) */}
          <div className="p-4 bg-white rounded-2xl border border-[#E4E2D9] shadow-xs space-y-3 mt-3">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-[#6B7468] uppercase tracking-wider">
                Eye Color (Corners)
              </label>
              <button
                type="button"
                onClick={() => {
                  onEyeFrameColorChange?.('');
                  onEyeBallColorChange?.('');
                }}
                className="text-xs text-[#1F4D3A] hover:underline font-semibold cursor-pointer"
                title="Clear override to match module foreground"
              >
                Link to Palette
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#16211B] mb-1.5">
                Corner Eyes Color
              </label>
              <div className="flex items-center gap-2 p-1.5 bg-[#FAFAF8] border border-[#E4E2D9] rounded-xl shadow-2xs">
                <label className="relative w-8 h-8 rounded-lg overflow-hidden shrink-0 cursor-pointer border border-[#E4E2D9] shadow-2xs">
                  <input
                    type="color"
                    value={eyeFrameColor || eyeBallColor || solidColor || '#1F3D25'}
                    onChange={(e) => {
                      onEyeFrameColorChange?.(e.target.value);
                      onEyeBallColorChange?.(e.target.value);
                    }}
                    className="absolute -top-4 -left-4 w-16 h-16 cursor-pointer"
                  />
                  <span
                    className="absolute inset-0 rounded-lg pointer-events-none"
                    style={{ backgroundColor: eyeFrameColor || eyeBallColor || solidColor || '#1F3D25' }}
                  />
                </label>
                <HexColorInput
                  aria-label="Corner eyes hex color"
                  value={eyeFrameColor || eyeBallColor || ''}
                  placeholder="Matches modules"
                  onColorChange={(val) => {
                    onEyeFrameColorChange?.(val);
                    onEyeBallColorChange?.(val);
                  }}
                  className="w-full bg-transparent text-xs text-[#16211B] font-mono font-medium uppercase focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
