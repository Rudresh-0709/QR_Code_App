import React from 'react';
import { StudioMode } from '../types/qrLogo';

interface ModeSelectorProps {
  currentMode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  disabled?: boolean;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({
  currentMode,
  onModeChange,
  disabled,
}) => {
  const modes: Array<{
    id: StudioMode;
    label: string;
    shortLabel: string;
  }> = [
    {
      id: 'center_logo',
      label: 'Center logo',
      shortLabel: 'Center',
    },
    {
      id: 'shape_silhouette',
      label: 'Logo silhouette',
      shortLabel: 'Silhouette',
    },
    {
      id: 'classic_styled',
      label: 'Classic styled',
      shortLabel: 'Classic',
    },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="QR Code Mode Selection"
      className="inline-flex items-center p-1 bg-[#EBE8DF] border border-[#DFDCD3] rounded-full gap-1 max-w-full overflow-x-auto shadow-xs"
    >
      {modes.map((m) => {
        const isActive = currentMode === m.id;
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={isActive}
            disabled={disabled}
            onClick={() => onModeChange(m.id)}
            className={`py-1.5 px-3 sm:px-4 rounded-full text-xs sm:text-sm font-medium transition-all duration-150 select-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] ${
              isActive
                ? 'bg-[#1F4D3A] text-white shadow-xs'
                : 'text-[#4B5563] hover:text-[#16211B]'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <span className="sm:hidden">{m.shortLabel}</span>
            <span className="hidden sm:inline">{m.label}</span>
          </button>
        );
      })}
    </div>
  );
};
