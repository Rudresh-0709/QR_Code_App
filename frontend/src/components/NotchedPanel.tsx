import React from 'react';

interface NotchedPanelProps {
  modeSelector: React.ReactNode;
  children: React.ReactNode;
}

export const NotchedPanel: React.FC<NotchedPanelProps> = ({
  modeSelector,
  children,
}) => {
  return (
    <div
      className="w-full max-w-[1040px] mx-auto relative flex flex-col"
      style={{ filter: 'drop-shadow(4px 4px 0px #18181b)' }}
    >
      {/* Top Border with Signature Inward Recess Notch */}
      <div className="flex items-end w-full relative z-10 -mb-[2px] select-none">
        {/* Left Shoulder Wing */}
        <div className="flex-1 min-w-[8px] sm:min-w-[32px] h-[42px] sm:h-[46px] bg-white border-t-2 border-l-2 border-[#18181b] rounded-tl-2xl sm:rounded-tl-3xl" />

        {/* Left Smooth S-Curve Shoulder Fillet */}
        <svg
          className="w-5 sm:w-8 h-[42px] sm:h-[46px] shrink-0 text-[#18181b]"
          viewBox="0 0 32 46"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Solid white fill merging with panel surface */}
          <path d="M 0,2 C 16,2 16,44 32,44 L 32,46 L 0,46 Z" fill="#ffffff" />
          {/* Continuous top outline */}
          <path d="M 0,2 C 16,2 16,44 32,44" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>

        {/* Inward Recess Shelf holding the 3 Mode Selector Buttons */}
        <div className="shrink-0 px-1 sm:px-3 py-1 sm:py-1.5 bg-white border-b-2 border-[#18181b] flex items-center justify-center">
          {modeSelector}
        </div>

        {/* Right Smooth S-Curve Shoulder Fillet */}
        <svg
          className="w-5 sm:w-8 h-[42px] sm:h-[46px] shrink-0 text-[#18181b]"
          viewBox="0 0 32 46"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Solid white fill merging with panel surface */}
          <path d="M 0,44 C 16,44 16,2 32,2 L 32,46 L 0,46 Z" fill="#ffffff" />
          {/* Continuous top outline */}
          <path d="M 0,44 C 16,44 16,2 32,2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>

        {/* Right Shoulder Wing */}
        <div className="flex-1 min-w-[8px] sm:min-w-[32px] h-[42px] sm:h-[46px] bg-white border-t-2 border-r-2 border-[#18181b] rounded-tr-2xl sm:rounded-tr-3xl" />
      </div>

      {/* Main Panel Content Container */}
      <div className="w-full bg-white border-l-2 border-r-2 border-b-2 border-[#18181b] rounded-b-3xl p-5 sm:p-7 md:p-8 shadow-xs relative z-0">
        {children}
      </div>
    </div>
  );
};
