import React from 'react';
import { EyeFrameStyle } from '../types/qrLogo';
import { Check } from 'lucide-react';

interface EyeFrameOption {
  id: EyeFrameStyle;
  name: string;
  description: string;
  renderPreview: () => React.ReactNode;
}

const EYE_FRAME_OPTIONS: EyeFrameOption[] = [
  {
    id: 'square',
    name: 'Standard Square',
    description: 'Classic high-contrast 7x7 outer square ring',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-7 h-7">
        <rect x="4" y="4" width="32" height="32" fill="currentColor" />
        <rect x="9" y="9" width="22" height="22" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'rounded',
    name: 'Rounded Square',
    description: 'Smooth outer and inner corners for sleek aesthetics',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-7 h-7">
        <rect x="4" y="4" width="32" height="32" rx="7" fill="currentColor" />
        <rect x="9" y="9" width="22" height="22" rx="4" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'circle',
    name: 'Circle Ring',
    description: 'Outer circular ring with concentric inner boundary',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-7 h-7">
        <circle cx="20" cy="20" r="16" fill="currentColor" />
        <circle cx="20" cy="20" r="11" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'soft_square',
    name: 'Soft Square',
    description: 'Gentle subtle corner radius on the outer perimeter',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-7 h-7">
        <rect x="4" y="4" width="32" height="32" rx="4" fill="currentColor" />
        <rect x="9" y="9" width="22" height="22" rx="2" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'thick_circular',
    name: 'Thick Ring',
    description: 'Heavy bold circular ring for high focal presence',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-7 h-7">
        <circle cx="20" cy="20" r="16" fill="currentColor" />
        <circle cx="20" cy="20" r="9.5" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'rounded_octagon',
    name: 'Rounded Octagon',
    description: '8-sided faceted outer polygon ring',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-7 h-7">
        <polygon points="11,4 29,4 36,11 36,29 29,36 11,36 4,29 4,11" fill="currentColor" />
        <polygon points="13,9 27,9 31,13 31,27 27,31 13,31 9,27 9,13" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'dotted_square',
    name: 'Dotted Square',
    description: 'Modular dotted corners outlining the frame',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-7 h-7">
        <rect x="4" y="4" width="32" height="32" rx="3" fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray="6 3" />
      </svg>
    ),
  },
  {
    id: 'smooth_organic',
    name: 'Smooth Organic',
    description: 'Super-curved fluid squircle perimeter',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-7 h-7">
        <rect x="4" y="4" width="32" height="32" rx="12" fill="currentColor" />
        <rect x="9" y="9" width="22" height="22" rx="7" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'decorative_geometric',
    name: 'Decorative Geometric',
    description: 'Faceted diamond-cut geometric corners',
    renderPreview: () => (
      <svg viewBox="0 0 40 40" className="w-7 h-7">
        <polygon points="20,4 36,20 20,36 4,20" fill="currentColor" />
        <polygon points="20,10 30,20 20,30 10,20" fill="#ffffff" />
      </svg>
    ),
  },
];

interface EyeFrameGalleryProps {
  selectedStyle: EyeFrameStyle;
  onSelect: (style: EyeFrameStyle) => void;
}

export const EyeFrameGallery: React.FC<EyeFrameGalleryProps> = ({
  selectedStyle,
  onSelect,
}) => {
  return (
    <div className="eye-frame-gallery space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-[#16211B] uppercase tracking-wider">
          Eye Frame (Outer Shape)
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
        {EYE_FRAME_OPTIONS.map((opt) => {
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
