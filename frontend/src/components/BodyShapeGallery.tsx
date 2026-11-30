import React from 'react';
import { BodyShapeStyle } from '../types/qrLogo';
import { Check } from 'lucide-react';

interface BodyShapeOption {
  id: BodyShapeStyle;
  name: string;
  description: string;
  defaultRounding: number;
  renderPreview: () => React.ReactNode;
}

const BODY_SHAPE_OPTIONS: BodyShapeOption[] = [
  {
    id: 'square',
    name: 'Classic Square',
    description: 'Sharp crisp corners, standard QR precision',
    defaultRounding: 0,
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-6 h-6">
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
    defaultRounding: 0.28,
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-6 h-6">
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
    defaultRounding: 0.5,
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-6 h-6">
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
    defaultRounding: 0.38,
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-6 h-6">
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
    defaultRounding: 0.35,
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-6 h-6">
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
    defaultRounding: 0.35,
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-6 h-6">
        <rect x="5" y="4" width="6" height="32" rx="3" fill="currentColor" />
        <rect x="17" y="4" width="6" height="32" rx="3" fill="currentColor" />
        <rect x="29" y="4" width="6" height="32" rx="3" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'horizontal_bars',
    name: 'Horizontal Bars',
    description: 'Rounded horizon bar stripes',
    defaultRounding: 0.35,
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-6 h-6">
        <rect x="4" y="5" width="32" height="6" rx="3" fill="currentColor" />
        <rect x="4" y="17" width="32" height="6" rx="3" fill="currentColor" />
        <rect x="4" y="29" width="32" height="6" rx="3" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'diamond',
    name: 'Diamond Mosaic',
    description: 'Faceted 45-degree diamond pattern',
    defaultRounding: 0,
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-6 h-6">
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
    id: 'star',
    name: 'Star Points',
    description: 'Faceted sparkle pinwheel modules',
    defaultRounding: 0,
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-6 h-6">
        <polygon points="8,3 10,7 14,8 10,9 8,13 6,9 2,8 6,7" fill="currentColor" />
        <polygon points="20,3 22,7 26,8 22,9 20,13 18,9 14,8 18,7" fill="currentColor" />
        <polygon points="32,3 34,7 38,8 34,9 32,13 30,9 26,8 30,7" fill="currentColor" />
        <polygon points="8,15 10,19 14,20 10,21 8,25 6,21 2,20 6,19" fill="currentColor" />
        <polygon points="32,15 34,19 38,20 34,21 32,25 30,21 26,20 30,19" fill="currentColor" />
        <polygon points="8,27 10,31 14,32 10,33 8,37 6,33 2,32 6,31" fill="currentColor" />
        <polygon points="20,27 22,31 26,32 22,33 20,37 18,33 14,32 18,31" fill="currentColor" />
        <polygon points="32,27 34,31 38,32 34,33 32,37 30,33 26,32 30,31" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'fluid_organic',
    name: 'Fluid Organic',
    description: 'Blob-curved organic data modules',
    defaultRounding: 0.45,
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-6 h-6">
        <path d="M8 4 C11 4, 12 7, 12 8 C12 11, 9 12, 8 12 C5 12, 4 9, 4 8 C4 5, 7 4, 8 4 Z" fill="currentColor" />
        <path d="M20 4 C23 4, 24 7, 24 8 C24 11, 21 12, 20 12 C17 12, 16 9, 16 8 C16 5, 19 4, 20 4 Z" fill="currentColor" />
        <path d="M32 4 C35 4, 36 7, 36 8 C36 11, 33 12, 32 12 C29 12, 28 9, 28 8 C28 5, 31 4, 32 4 Z" fill="currentColor" />
        <path d="M8 16 C11 16, 12 19, 12 20 C12 23, 9 24, 8 24 C5 24, 4 21, 4 20 C4 17, 7 16, 8 16 Z" fill="currentColor" />
        <path d="M32 16 C35 16, 36 19, 36 20 C36 23, 33 24, 32 24 C29 24, 28 21, 28 20 C28 17, 31 16, 32 16 Z" fill="currentColor" />
        <path d="M8 28 C11 28, 12 31, 12 32 C12 35, 9 36, 8 36 C5 36, 4 33, 4 32 C4 29, 7 28, 8 28 Z" fill="currentColor" />
        <path d="M20 28 C23 28, 24 31, 24 32 C24 35, 21 36, 20 36 C17 36, 16 33, 16 32 C16 29, 19 28, 20 28 Z" fill="currentColor" />
        <path d="M32 28 C35 28, 36 31, 36 32 C36 35, 33 36, 32 36 C29 36, 28 33, 28 32 C28 29, 31 28, 32 28 Z" fill="currentColor" />
      </svg>
    ),
  },
];

interface BodyShapeGalleryProps {
  selectedStyle: BodyShapeStyle;
  rounding?: number;
  smoothing?: boolean;
  onStyleSelect: (style: BodyShapeStyle) => void;
  onRoundingChange?: (rounding: number) => void;
  onSmoothingChange?: (smoothing: boolean) => void;
}

export const BodyShapeGallery: React.FC<BodyShapeGalleryProps> = ({
  selectedStyle,
  onStyleSelect,
  onRoundingChange,
  onSmoothingChange,
}) => {
  const handleSelect = (opt: BodyShapeOption) => {
    onStyleSelect(opt.id);
    onRoundingChange?.(opt.defaultRounding);
    onSmoothingChange?.(true);
  };

  return (
    <div className="body-shape-gallery space-y-2.5">
      <div className="flex items-center justify-between mb-1">
        <label className="text-xs font-bold text-[#16211B] uppercase tracking-wider">
          Body Module Shape
        </label>
        <span className="text-[11px] text-[#6B7468]">
          Smooth antialiasing always active
        </span>
      </div>

      {/* Responsive Shape Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
        {BODY_SHAPE_OPTIONS.map((opt) => {
          const isSelected = selectedStyle === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              className={`relative p-3 rounded-xl border flex flex-col items-center justify-center text-center transition-all cursor-pointer select-none ${
                isSelected
                  ? 'bg-[#E6EFE8] border-[#1F4D3A] text-[#1F4D3A] ring-1 ring-[#1F4D3A] shadow-2xs font-bold'
                  : 'bg-white border-[#E4E2D9] hover:border-[#1F4D3A]/40 text-[#16211B] hover:bg-[#FAFAF8]'
              }`}
              onClick={() => handleSelect(opt)}
              title={opt.description}
            >
              <div className="w-8 h-8 flex items-center justify-center mb-1 text-current">
                {opt.renderPreview()}
              </div>

              <span className="text-xs font-semibold leading-tight line-clamp-1 w-full">
                {opt.name}
              </span>

              {isSelected && (
                <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center shadow-2xs">
                  <Check size={10} strokeWidth={3} />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
