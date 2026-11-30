import React from 'react';

interface DeviceMockupProps {
  children: React.ReactNode;
  deviceType?: 'phone' | 'minimal';
  badgeTitle?: string;
  className?: string;
}

export const DeviceMockup: React.FC<DeviceMockupProps> = ({
  children,
  deviceType = 'phone',
  badgeTitle,
  className = '',
}) => {
  if (deviceType === 'minimal') {
    return (
      <div className={`relative mx-auto rounded-2xl border border-[#E4E2D9] bg-white p-4 shadow-sm ${className}`}>
        {children}
      </div>
    );
  }

  return (
    <div className={`relative mx-auto max-w-[340px] select-none ${className}`}>
      {/* Outer Phone Bezel */}
      <div className="relative rounded-[44px] border-[6px] border-[#2A312B] bg-[#16211B] p-2 shadow-2xl">
        {/* Dynamic Island / Camera Notch */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex h-4 w-20 items-center justify-between rounded-full bg-black px-2">
          <div className="h-2 w-2 rounded-full bg-[#1F2937]" />
          <div className="h-2 w-2 rounded-full bg-blue-900/60 ring-1 ring-blue-500/20" />
        </div>

        {/* Screen Glass Area */}
        <div className="relative overflow-hidden rounded-[36px] bg-[#F5F4EF] pt-8 pb-4 px-3 flex flex-col items-center justify-center min-h-[440px]">
          {/* Header Status Bar simulation */}
          <div className="w-full flex items-center justify-between px-3 text-[10px] font-bold text-[#6B7468] mb-4">
            <span>9:41</span>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-1.5 rounded-2xs border border-current" />
              <span className="w-2 h-2 rounded-full bg-[#1F4D3A]" />
            </div>
          </div>

          {/* Render Target Content */}
          <div className="w-full flex-1 flex flex-col items-center justify-center">
            {children}
          </div>

          {badgeTitle && (
            <div className="mt-3 text-center">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#E6EFE8] text-[#1F4D3A]">
                {badgeTitle}
              </span>
            </div>
          )}

          {/* Bottom Home Indicator Bar */}
          <div className="w-28 h-1 rounded-full bg-[#16211B]/20 mt-4 mx-auto" />
        </div>
      </div>
    </div>
  );
};
