import React from 'react';
import { EyeBallStyle } from '../types/qrLogo';
import { Check } from 'lucide-react';

interface EyeBallOption {
  id: EyeBallStyle;
  name: string;
  description: string;
  renderPreview: () => React.ReactNode;
}

const EYE_BALL_OPTIONS: EyeBallOption[] = [
  {
    id: 'square',
    name: 'Standard Square',
    description: 'Crisp classic 3x3 solid center square',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="eyeball-preview-svg">
        <rect x="4" y="4" width="32" height="32" rx="2" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.3" />
        <rect x="13" y="13" width="14" height="14" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'rounded',
    name: 'Rounded Square',
    description: 'Smooth radius corners on center block',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="eyeball-preview-svg">
        <rect x="4" y="4" width="32" height="32" rx="6" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.3" />
        <rect x="13" y="13" width="14" height="14" rx="4" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'circle',
    name: 'Circle',
    description: 'Crisp solid center circular pupil',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="eyeball-preview-svg">
        <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.3" />
        <circle cx="20" cy="20" r="7.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'diamond',
    name: 'Diamond',
    description: '45-degree diamond facet center marker',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="eyeball-preview-svg">
        <rect x="4" y="4" width="32" height="32" rx="4" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.3" />
        <polygon points="20,11 29,20 20,29 11,20" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'soft_circle',
    name: 'Soft Circle',
    description: 'Squircle circular pupil with softened curve',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="eyeball-preview-svg">
        <rect x="4" y="4" width="32" height="32" rx="6" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.3" />
        <rect x="13" y="13" width="14" height="14" rx="6" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'rounded_diamond',
    name: 'Rounded Diamond',
    description: 'Soft rounded diamond lozenge marker',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="eyeball-preview-svg">
        <rect x="4" y="4" width="32" height="32" rx="6" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.3" />
        <path d="M20,12 C23,17 23,17 28,20 C23,23 23,23 20,28 C17,23 17,23 12,20 C17,17 17,17 20,12 Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'hexagon',
    name: 'Hexagon',
    description: '6-sided geometric center pupil',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="eyeball-preview-svg">
        <rect x="4" y="4" width="32" height="32" rx="4" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.3" />
        <polygon points="20,12 27,16 27,24 20,28 13,24 13,16" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'organic',
    name: 'Organic Shape',
    description: 'Curved liquid pebble center shape',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="eyeball-preview-svg">
        <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.3" />
        <path d="M14,15 C13,21 16,27 21,26 C26,25 28,19 25,15 C22,12 15,12 14,15 Z" fill="currentColor" />
      </svg>
    ),
  },
];

interface EyeBallGalleryProps {
  selectedStyle: EyeBallStyle;
  onSelect: (style: EyeBallStyle) => void;
}

export const EyeBallGallery: React.FC<EyeBallGalleryProps> = ({
  selectedStyle,
  onSelect,
}) => {
  return (
    <div className="eyeball-gallery space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-[#16211B] uppercase tracking-wider">
          Eye Ball (Inner Marker)
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
        {EYE_BALL_OPTIONS.map((opt) => {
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
              onClick={() => onSelect(opt.id)}
              title={opt.description}
            >
              <div className="w-8 h-8 flex items-center justify-center mb-1.5 text-current">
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
