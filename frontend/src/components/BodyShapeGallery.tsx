import React from 'react';
import { BodyShapeStyle } from '../types/qrLogo';
import { Check, Sparkles } from 'lucide-react';

interface BodyShapeOption {
  id: BodyShapeStyle;
  name: string;
  description: string;
  renderPreview: () => React.ReactNode;
}

const BODY_SHAPE_OPTIONS: BodyShapeOption[] = [
  {
    id: 'square',
    name: 'Classic Square',
    description: 'Sharp crisp corners, standard QR precision',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <rect x="4" y="4" width="8" height="8" fill="currentColor" />
        <rect x="16" y="4" width="8" height="8" fill="currentColor" />
        <rect x="28" y="4" width="8" height="8" fill="currentColor" />
        <rect x="4" y="16" width="8" height="8" fill="currentColor" />
        <rect x="28" y="16" width="8" height="8" fill="currentColor" />
        <rect x="4" y="28" width="8" height="8" fill="currentColor" />
        <rect x="16" y="28" width="8" height="8" fill="currentColor" />
        <rect x="28" y="28" width="8" height="8" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'rounded',
    name: 'Rounded Square',
    description: 'Smooth balanced radius on every module',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <rect x="4" y="4" width="8" height="8" rx="2" fill="currentColor" />
        <rect x="16" y="4" width="8" height="8" rx="2" fill="currentColor" />
        <rect x="28" y="4" width="8" height="8" rx="2" fill="currentColor" />
        <rect x="4" y="16" width="8" height="8" rx="2" fill="currentColor" />
        <rect x="28" y="16" width="8" height="8" rx="2" fill="currentColor" />
        <rect x="4" y="28" width="8" height="8" rx="2" fill="currentColor" />
        <rect x="16" y="28" width="8" height="8" rx="2" fill="currentColor" />
        <rect x="28" y="28" width="8" height="8" rx="2" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'dots',
    name: 'Circular Dots',
    description: 'Perfect circles for high artistic appeal',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <circle cx="8" cy="8" r="4" fill="currentColor" />
        <circle cx="20" cy="8" r="4" fill="currentColor" />
        <circle cx="32" cy="8" r="4" fill="currentColor" />
        <circle cx="8" cy="20" r="4" fill="currentColor" />
        <circle cx="32" cy="20" r="4" fill="currentColor" />
        <circle cx="8" cy="32" r="4" fill="currentColor" />
        <circle cx="20" cy="32" r="4" fill="currentColor" />
        <circle cx="32" cy="32" r="4" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'soft_dots',
    name: 'Soft Dots',
    description: 'Gentle squircle dots with soft curves',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <rect x="4" y="4" width="8" height="8" rx="3.5" fill="currentColor" />
        <rect x="16" y="4" width="8" height="8" rx="3.5" fill="currentColor" />
        <rect x="28" y="4" width="8" height="8" rx="3.5" fill="currentColor" />
        <rect x="4" y="16" width="8" height="8" rx="3.5" fill="currentColor" />
        <rect x="28" y="16" width="8" height="8" rx="3.5" fill="currentColor" />
        <rect x="4" y="28" width="8" height="8" rx="3.5" fill="currentColor" />
        <rect x="16" y="28" width="8" height="8" rx="3.5" fill="currentColor" />
        <rect x="28" y="28" width="8" height="8" rx="3.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'connected',
    name: 'Connected Rounded',
    description: 'Modules bridge fluidly into contiguous neighbors',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <rect x="4" y="4" width="32" height="8" rx="3" fill="currentColor" />
        <rect x="4" y="4" width="8" height="32" rx="3" fill="currentColor" />
        <rect x="28" y="4" width="8" height="32" rx="3" fill="currentColor" />
        <rect x="4" y="28" width="32" height="8" rx="3" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'vertical_bars',
    name: 'Vertical Bars',
    description: 'Rounded upright bar columns',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <rect x="5" y="4" width="6" height="32" rx="3" fill="currentColor" />
        <rect x="17" y="4" width="6" height="12" rx="3" fill="currentColor" />
        <rect x="17" y="24" width="6" height="12" rx="3" fill="currentColor" />
        <rect x="29" y="4" width="6" height="32" rx="3" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'horizontal_bars',
    name: 'Horizontal Bars',
    description: 'Streamlined lateral rounded bars',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <rect x="4" y="5" width="32" height="6" rx="3" fill="currentColor" />
        <rect x="4" y="17" width="12" height="6" rx="3" fill="currentColor" />
        <rect x="24" y="17" width="12" height="6" rx="3" fill="currentColor" />
        <rect x="4" y="29" width="32" height="6" rx="3" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'diamond',
    name: 'Diamond',
    description: '45-degree diamond lozenges',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <polygon points="8,4 12,8 8,12 4,8" fill="currentColor" />
        <polygon points="20,4 24,8 20,12 16,8" fill="currentColor" />
        <polygon points="32,4 36,8 32,12 28,8" fill="currentColor" />
        <polygon points="8,16 12,20 8,24 4,20" fill="currentColor" />
        <polygon points="32,16 36,20 32,24 28,20" fill="currentColor" />
        <polygon points="8,28 12,32 8,36 4,32" fill="currentColor" />
        <polygon points="20,28 24,32 20,36 16,32" fill="currentColor" />
        <polygon points="32,28 36,32 32,36 28,32" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'classy',
    name: 'Classy',
    description: 'Chiseled angular cut corners',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <polygon points="6,4 12,4 12,10 10,12 4,12 4,6" fill="currentColor" />
        <polygon points="18,4 24,4 24,10 22,12 16,12 16,6" fill="currentColor" />
        <polygon points="30,4 36,4 36,10 34,12 28,12 28,6" fill="currentColor" />
        <polygon points="6,16 12,16 12,22 10,24 4,24 4,18" fill="currentColor" />
        <polygon points="30,16 36,16 36,22 34,24 28,24 28,18" fill="currentColor" />
        <polygon points="6,28 12,28 12,34 10,36 4,36 4,30" fill="currentColor" />
        <polygon points="18,28 24,28 24,34 22,36 16,36 16,30" fill="currentColor" />
        <polygon points="30,28 36,28 36,34 34,36 28,36 28,30" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'classy_rounded',
    name: 'Classy Rounded',
    description: 'Smooth chiseled geometric contours',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <polygon points="7,4 12,4 12,9 9,12 4,12 4,7" rx="1" fill="currentColor" />
        <polygon points="19,4 24,4 24,9 21,12 16,12 16,7" rx="1" fill="currentColor" />
        <polygon points="31,4 36,4 36,9 33,12 28,12 28,7" rx="1" fill="currentColor" />
        <polygon points="7,16 12,16 12,21 9,24 4,24 4,19" rx="1" fill="currentColor" />
        <polygon points="31,16 36,16 36,21 33,24 28,24 28,19" rx="1" fill="currentColor" />
        <polygon points="7,28 12,28 12,33 9,36 4,36 4,31" rx="1" fill="currentColor" />
        <polygon points="19,28 24,28 24,33 21,36 16,36 16,31" rx="1" fill="currentColor" />
        <polygon points="31,28 36,28 36,33 33,36 28,36 28,31" rx="1" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'organic',
    name: 'Organic Flowing',
    description: 'Fluid flowing teardrop shapes',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <path d="M4,8 C4,4 8,4 8,8 C8,12 4,12 4,8 Z" fill="currentColor" />
        <path d="M16,8 C16,4 20,4 20,8 C20,12 16,12 16,8 Z" fill="currentColor" />
        <path d="M28,8 C28,4 32,4 32,8 C32,12 28,12 28,8 Z" fill="currentColor" />
        <path d="M4,20 C4,16 8,16 8,20 C8,24 4,24 4,20 Z" fill="currentColor" />
        <path d="M28,20 C28,16 32,16 32,20 C32,24 28,24 28,20 Z" fill="currentColor" />
        <path d="M4,32 C4,28 8,28 8,32 C8,36 4,36 4,32 Z" fill="currentColor" />
        <path d="M16,32 C16,28 20,28 20,32 C20,36 16,36 16,32 Z" fill="currentColor" />
        <path d="M28,32 C28,28 32,28 32,32 C32,36 28,36 28,32 Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'mosaic',
    name: 'Pixel Mosaic',
    description: 'Sub-pixel checkering creating optical micro-texture',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="shape-preview-svg">
        <rect x="4" y="4" width="4" height="4" fill="currentColor" />
        <rect x="8" y="8" width="4" height="4" fill="currentColor" />
        <rect x="16" y="4" width="4" height="4" fill="currentColor" />
        <rect x="20" y="8" width="4" height="4" fill="currentColor" />
        <rect x="28" y="4" width="4" height="4" fill="currentColor" />
        <rect x="32" y="8" width="4" height="4" fill="currentColor" />
        <rect x="4" y="28" width="4" height="4" fill="currentColor" />
        <rect x="8" y="32" width="4" height="4" fill="currentColor" />
        <rect x="28" y="28" width="4" height="4" fill="currentColor" />
        <rect x="32" y="32" width="4" height="4" fill="currentColor" />
      </svg>
    ),
  },
];

interface BodyShapeGalleryProps {
  selectedStyle: BodyShapeStyle;
  rounding: number; // 0.0 to 1.0
  smoothing: boolean;
  onStyleSelect: (style: BodyShapeStyle) => void;
  onRoundingChange: (rounding: number) => void;
  onSmoothingChange: (smoothing: boolean) => void;
}

export const BodyShapeGallery: React.FC<BodyShapeGalleryProps> = ({
  selectedStyle,
  rounding,
  smoothing,
  onStyleSelect,
  onRoundingChange,
  onSmoothingChange,
}) => {
  return (
    <div className="body-shape-gallery space-y-3.5">
      {/* 12-Shape Grid */}
      <div className="shape-thumbnail-grid">
        {BODY_SHAPE_OPTIONS.map((opt) => {
          const isSelected = selectedStyle === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              className={`shape-card ${isSelected ? 'active' : ''}`}
              onClick={() => onStyleSelect(opt.id)}
              title={opt.description}
            >
              <div className="preview-svg-wrapper">
                {opt.renderPreview()}
              </div>

              <span className="shape-card-title">
                {opt.name}
              </span>

              {isSelected && (
                <div className="shape-card-badge">
                  <Check size={10} strokeWidth={3} />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Rounding Slider (0% to 100%) */}
      <div className="rounding-slider-box p-3.5 bg-white rounded-2xl border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b]">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-[#18181b] font-bold">Body Corner Rounding</span>
          <span className="font-mono text-[#18181b] font-extrabold">
            {Math.round(rounding * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={2}
          value={Math.round(rounding * 100)}
          onChange={(e) => onRoundingChange(parseInt(e.target.value) / 100)}
          className="slider-input w-full"
        />
        <div className="flex justify-between text-[10px] text-slate-500 font-medium mt-1">
          <span>0% (Sharp)</span>
          <span>50% (Pill)</span>
          <span>100% (Full)</span>
        </div>
      </div>

      {/* Smooth Rendering Toggle */}
      <div className="smooth-toggle-row flex items-center justify-between p-3.5 bg-white rounded-2xl border-2 border-[#18181b] shadow-[2px_2px_0px_#18181b]">
        <div className="flex items-center gap-2">
          <Sparkles size={16} aria-hidden="true" className="text-[#18181b]" />
          <div>
            <span className="text-xs font-bold text-[#18181b] block">Smooth Antialiasing</span>
            <span className="text-[11px] text-slate-600 block">
              High-resolution supersampled edges
            </span>
          </div>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            className="sr-only peer"
            checked={smoothing}
            onChange={(e) => onSmoothingChange(e.target.checked)}
          />
          <div className="w-10 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-[#18181b] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:border-2 after:border-[#18181b] after:rounded-full after:h-4.5 after:w-4.5 after:transition-all border-2 border-[#18181b] peer-checked:bg-[#fed766]"></div>
        </label>
      </div>
    </div>
  );
};
