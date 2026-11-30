import React, { useState, useRef, useCallback, useEffect } from 'react';
import { MoveHorizontal, Sparkles, Image as ImageIcon } from 'lucide-react';

interface ImageCompareSliderProps {
  originalImage: string;
  processedImage: string;
  originalLabel?: string;
  processedLabel?: string;
  aspectRatio?: string;
  className?: string;
}

export const ImageCompareSlider: React.FC<ImageCompareSliderProps> = ({
  originalImage,
  processedImage,
  originalLabel = 'Original Logo',
  processedLabel = 'Mask Cutout',
  aspectRatio = 'aspect-square',
  className = '',
}) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const position = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(position);
  }, []);

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!isDragging) return;
      handleMove(e.touches[0].clientX);
    },
    [isDragging, handleMove]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;
      handleMove(e.clientX);
    },
    [isDragging, handleMove]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp, handleTouchMove]);

  return (
    <div
      ref={containerRef}
      className={`relative select-none overflow-hidden rounded-2xl border border-[#E4E2D9] bg-white shadow-xs ${aspectRatio} ${className}`}
      onMouseDown={() => setIsDragging(true)}
      onTouchStart={() => setIsDragging(true)}
    >
      {/* Background layer: Processed / Mask image with transparency grid */}
      <div
        className="absolute inset-0 w-full h-full flex items-center justify-center p-3"
        style={{
          backgroundImage:
            'linear-gradient(45deg, #f0f0ee 25%, transparent 25%), linear-gradient(-45deg, #f0f0ee 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f0f0ee 75%), linear-gradient(-45deg, transparent 75%, #f0f0ee 75%)',
          backgroundSize: '12px 12px',
          backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
        }}
      >
        <img
          src={processedImage}
          alt={processedLabel}
          className="w-full h-full object-contain pointer-events-none"
        />
        <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider bg-[#1F4D3A] text-white shadow-xs flex items-center gap-1 z-10">
          <Sparkles size={10} />
          {processedLabel}
        </div>
      </div>

      {/* Foreground layer: Original image, clipped to sliderPosition */}
      <div
        className="absolute inset-0 w-full h-full overflow-hidden flex items-center justify-center p-3 bg-[#FAF9F5]"
        style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
      >
        <img
          src={originalImage}
          alt={originalLabel}
          className="w-full h-full object-contain pointer-events-none"
        />
        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider bg-white/95 text-[#16211B] border border-[#E4E2D9] shadow-xs flex items-center gap-1 z-10">
          <ImageIcon size={10} />
          {originalLabel}
        </div>
      </div>

      {/* Draggable Divider Line */}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-[#1F4D3A] cursor-ew-resize z-20 transition-shadow duration-150"
        style={{
          left: `${sliderPosition}%`,
          boxShadow: '0 0 10px rgba(31, 77, 58, 0.4)',
        }}
      >
        {/* Central Circular Drag Handle */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#1F4D3A] text-white flex items-center justify-center shadow-md border-2 border-white cursor-ew-resize hover:scale-110 active:scale-95 transition-transform">
          <MoveHorizontal size={14} />
        </div>
      </div>
    </div>
  );
};
