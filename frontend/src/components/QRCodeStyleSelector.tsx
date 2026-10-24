import React from 'react';
import {
  Square,
  Sparkles,
  CircleDot,
  Crown,
  Eye,
  Sliders,
} from 'lucide-react';
import { ArtisticModuleStyle, FinderPatternStyle, ModuleStyle } from '../types/qrLogo';

interface Props {
  artisticStyle: ArtisticModuleStyle;
  finderStyle: FinderPatternStyle;
  qrRounding: number;
  roundFinderPatterns: boolean;
  onStyleChange: (style: ArtisticModuleStyle, baseStyle: ModuleStyle, rounding: number) => void;
  onFinderChange: (finder: FinderPatternStyle, roundFinders: boolean) => void;
  onRoundingChange: (rounding: number) => void;
  disabled?: boolean;
}

interface StyleCard {
  id: ArtisticModuleStyle;
  baseStyle: ModuleStyle;
  name: string;
  desc: string;
  defaultRounding: number;
  icon: React.ReactNode;
}

export const QRCodeStyleSelector: React.FC<Props> = ({
  artisticStyle,
  finderStyle,
  qrRounding,
  onStyleChange,
  onFinderChange,
  onRoundingChange,
  disabled,
}) => {
  const moduleStyles: StyleCard[] = [
    {
      id: 'square',
      baseStyle: 'square',
      name: 'Square Crisp',
      desc: 'Sharp classic QR geometry',
      defaultRounding: 0.0,
      icon: <Square size={20} className="text-slate-700" />,
    },
    {
      id: 'soft_rounded',
      baseStyle: 'rounded',
      name: 'Soft Rounded',
      desc: 'Subtle corner softening (14%)',
      defaultRounding: 0.14,
      icon: <Sparkles size={20} className="text-indigo-500" />,
    },
    {
      id: 'rounded',
      baseStyle: 'rounded',
      name: 'Organic Rounded',
      desc: 'Natural balanced curves (24%)',
      defaultRounding: 0.24,
      icon: <Sparkles size={20} className="text-emerald-500" />,
    },
    {
      id: 'extra_rounded',
      baseStyle: 'rounded',
      name: 'Extra Rounded',
      desc: 'Smooth fluid contours (38%)',
      defaultRounding: 0.38,
      icon: <Sparkles size={20} className="text-pink-500" />,
    },
    {
      id: 'dots',
      baseStyle: 'rounded',
      name: 'Circular Dots',
      desc: 'Modern circular module dots',
      defaultRounding: 0.50,
      icon: <CircleDot size={20} className="text-purple-500" />,
    },
    {
      id: 'classy',
      baseStyle: 'rounded',
      name: 'Classy Smooth',
      desc: 'Sleek luxury brand look',
      defaultRounding: 0.20,
      icon: <Crown size={20} className="text-amber-500" />,
    },
  ];

  const finderStyles: { id: FinderPatternStyle; name: string; desc: string; round: boolean }[] = [
    {
      id: 'square',
      name: 'Square Eyes',
      desc: 'Traditional high-contrast finder squares',
      round: false,
    },
    {
      id: 'rounded',
      name: 'Rounded Eyes',
      desc: 'Matching organic corner finders',
      round: true,
    },
    {
      id: 'circular',
      name: 'Circular Eyes',
      desc: 'Curved circular eye contours',
      round: true,
    },
  ];

  return (
    <div className="artistic-style-section">
      {/* 1. Module Shapes Grid */}
      <div className="style-group">
        <label className="group-label">
          <span>Module Pattern Shape</span>
          <span className="badge-pill-subtle">{artisticStyle}</span>
        </label>
        <div className="style-cards-grid">
          {moduleStyles.map((item) => {
            const isSelected = artisticStyle === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`style-card ${isSelected ? 'selected' : ''}`}
                onClick={() => onStyleChange(item.id, item.baseStyle, item.defaultRounding)}
                disabled={disabled}
              >
                <div className="card-top">
                  <div className="card-icon">{item.icon}</div>
                  {isSelected && <span className="selection-dot" />}
                </div>
                <span className="card-title">{item.name}</span>
                <span className="card-desc">{item.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Rounding Fine-Tuning Slider */}
      {artisticStyle !== 'square' && (
        <div className="form-group fine-tuning-box">
          <div className="label-row">
            <label htmlFor="rounding-slider">
              <Sliders size={14} className="inline mr-1 text-indigo-500" />
              Corner Curvature: <span className="highlight-val">{Math.round(qrRounding * 100)}%</span>
            </label>
            <span className="tip-badge">0% = square, 50% = circular</span>
          </div>
          <input
            id="rounding-slider"
            type="range"
            min="0.05"
            max="0.50"
            step="0.02"
            value={qrRounding}
            disabled={disabled}
            onChange={(e) => onRoundingChange(Number(e.target.value))}
            className="slider-input"
          />
        </div>
      )}

      {/* 3. Finder Pattern Style */}
      <div className="style-group mt-3">
        <label className="group-label">
          <Eye size={15} className="inline mr-1 text-indigo-600" />
          <span>Corner Finder Pattern (Eyes)</span>
        </label>
        <div className="finder-button-row">
          {finderStyles.map((item) => {
            const isSelected = finderStyle === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`btn-finder-choice ${isSelected ? 'active' : ''}`}
                onClick={() => onFinderChange(item.id, item.round)}
                disabled={disabled}
              >
                <span className="finder-title">{item.name}</span>
                <span className="finder-desc">{item.desc}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
