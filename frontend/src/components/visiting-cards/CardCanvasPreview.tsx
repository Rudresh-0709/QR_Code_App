import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  VisitingCardData,
  CardSide,
  CardElementId,
  CustomHtmlTemplate,
} from '../../types/visitingCard';
import { VisitingCardRenderer } from './VisitingCardRenderer';
import {
  RotateCw,
  ShieldCheck,
  ZoomIn,
  ZoomOut,
  Layers,
} from 'lucide-react';

interface CardCanvasPreviewProps {
  card: VisitingCardData;
  qrDataUrl?: string;
  frontRef: React.RefObject<HTMLDivElement>;
  backRef: React.RefObject<HTMLDivElement>;
  selectedElementId?: CardElementId | null;
  onSelectElement?: (id: CardElementId | null) => void;
  customTemplate?: CustomHtmlTemplate;
}

export const CardCanvasPreview: React.FC<CardCanvasPreviewProps> = ({
  card,
  qrDataUrl,
  frontRef,
  backRef,
  selectedElementId,
  onSelectElement,
  customTemplate,
}) => {
  const [currentSide, setCurrentSide] = useState<CardSide>('front');
  const [isProofMode, setIsProofMode] = useState(false);
  const [isSplitView, setIsSplitView] = useState(false);
  const [zoomScale, setZoomScale] = useState(1.0);

  const flipCard = () => {
    setCurrentSide((prev) => (prev === 'front' ? 'back' : 'front'));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!selectedElementId) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      onSelectElement?.(null);
    }
  };

  return (
    <div className="flex flex-col items-center w-full">
      {/* Top Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between w-full max-w-xl px-4 py-2 mb-4 bg-white/70 backdrop-blur-md rounded-2xl border border-stone-200/80 shadow-sm text-xs text-stone-700">
        {/* Flip Side Buttons */}
        <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setIsSplitView(false);
              setCurrentSide('front');
            }}
            className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
              !isSplitView && currentSide === 'front'
                ? 'bg-white shadow-sm text-stone-900 font-semibold'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Front
          </button>
          <button
            type="button"
            onClick={() => {
              setIsSplitView(false);
              setCurrentSide('back');
            }}
            className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
              !isSplitView && currentSide === 'back'
                ? 'bg-white shadow-sm text-stone-900 font-semibold'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => setIsSplitView((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1 ${
              isSplitView
                ? 'bg-[#1F4D3A] text-white shadow-sm font-semibold'
                : 'text-stone-500 hover:text-stone-800'
            }`}
            title="View both front and back together"
          >
            <Layers className="w-3.5 h-3.5" />
            Both
          </button>
        </div>

        {/* View Mode Toggle: Mockup vs Print Proof */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsProofMode((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl transition-all border ${
              isProofMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold'
                : 'border-stone-200 hover:bg-stone-50 text-stone-600'
            }`}
            title="Toggle Print Proof Safe Margins & Trim Lines"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Proof Mode</span>
          </button>

          {/* Quick 3D Flip Trigger */}
          {!isSplitView && (
            <button
              type="button"
              onClick={flipCard}
              className="p-1.5 rounded-xl text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors"
              title="Flip Card (3D)"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          )}

          {/* Zoom controls */}
          <div className="flex items-center gap-1 border-l border-stone-200 pl-2">
            <button
              type="button"
              onClick={() => setZoomScale((prev) => Math.max(0.75, prev - 0.1))}
              className="p-1 text-stone-500 hover:text-stone-900"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono text-stone-400 w-7 text-center">
              {Math.round(zoomScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoomScale((prev) => Math.min(1.4, prev + 0.1))}
              className="p-1 text-stone-500 hover:text-stone-900"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Canvas Area */}
      <div
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="relative flex items-center justify-center min-h-[340px] w-full py-8 overflow-hidden rounded-3xl bg-gradient-to-b from-stone-100/90 to-stone-200/50 border border-stone-200/80 shadow-inner outline-none focus:ring-1 focus:ring-emerald-500/20"
      >
        {/* Subtle grid pattern behind canvas */}
        <div
          className="absolute inset-0 pointer-events-none opacity-30"
          style={{
            backgroundImage: `radial-gradient(#CBD5E1 1px, transparent 1px)`,
            backgroundSize: '20px 20px',
          }}
        />

        {/* Hidden high-res capture containers (always rendered flat at scale 1.0 for jsPDF) */}
        <div className="absolute -left-[9999px] top-0 pointer-events-none">
          <div ref={frontRef}>
            <VisitingCardRenderer
              card={card}
              side="front"
              qrDataUrl={qrDataUrl}
              isProofMode={false}
              scale={1}
              // @ts-ignore - interactive element inspection
              interactive={false}
              customTemplate={customTemplate}
            />
          </div>
          <div ref={backRef}>
            <VisitingCardRenderer
              card={card}
              side="back"
              qrDataUrl={qrDataUrl}
              isProofMode={false}
              scale={1}
              // @ts-ignore - interactive element inspection
              interactive={false}
              customTemplate={customTemplate}
            />
          </div>
        </div>

        {/* Visible Canvas: Split View or 3D Flip Card */}
        {isSplitView ? (
          <div className="flex flex-wrap items-center justify-center gap-6 z-10 p-4">
            {/* Front Card */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                Front Side
              </span>
              <div className="rounded-xl shadow-2xl overflow-hidden border border-black/10 transition-transform duration-200">
                <VisitingCardRenderer
                  card={card}
                  side="front"
                  qrDataUrl={qrDataUrl}
                  isProofMode={isProofMode}
                  scale={zoomScale * 0.9}
                  // @ts-ignore - interactive element inspection
                  interactive={!!onSelectElement}
                  selectedElementId={selectedElementId}
                  onSelectElement={onSelectElement}
                  customTemplate={customTemplate}
                />
              </div>
            </div>

            {/* Back Card */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                Back Side
              </span>
              <div className="rounded-xl shadow-2xl overflow-hidden border border-black/10 transition-transform duration-200">
                <VisitingCardRenderer
                  card={card}
                  side="back"
                  qrDataUrl={qrDataUrl}
                  isProofMode={isProofMode}
                  scale={zoomScale * 0.9}
                  // @ts-ignore - interactive element inspection
                  interactive={!!onSelectElement}
                  selectedElementId={selectedElementId}
                  onSelectElement={onSelectElement}
                  customTemplate={customTemplate}
                />
              </div>
            </div>
          </div>
        ) : (
          /* Single Interactive 3D Card with Flip Animation */
          <div
            className="perspective-1000 cursor-pointer z-10"
            onClick={() => {
              if (selectedElementId) {
                onSelectElement?.(null);
              } else {
                flipCard();
              }
            }}
            title={selectedElementId ? 'Click to deselect element' : 'Click to flip card'}
          >
            <motion.div
              animate={{
                rotateY: currentSide === 'front' ? 0 : 180,
              }}
              transition={{
                duration: 0.6,
                type: 'spring',
                stiffness: 260,
                damping: 24,
              }}
              style={{
                transformStyle: 'preserve-3d',
              }}
              className="relative rounded-2xl shadow-2xl border border-black/10"
            >
              {/* Front Face */}
              <div
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
                className="rounded-xl overflow-hidden"
              >
                <VisitingCardRenderer
                  card={card}
                  side="front"
                  qrDataUrl={qrDataUrl}
                  isProofMode={isProofMode}
                  scale={zoomScale}
                  // @ts-ignore - interactive element inspection
                  interactive={!!onSelectElement}
                  selectedElementId={selectedElementId}
                  onSelectElement={onSelectElement}
                  customTemplate={customTemplate}
                />
              </div>

              {/* Back Face */}
              <div
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                }}
                className="absolute inset-0 rounded-xl overflow-hidden"
              >
                <VisitingCardRenderer
                  card={card}
                  side="back"
                  qrDataUrl={qrDataUrl}
                  isProofMode={isProofMode}
                  scale={zoomScale}
                  // @ts-ignore - interactive element inspection
                  interactive={!!onSelectElement}
                  selectedElementId={selectedElementId}
                  onSelectElement={onSelectElement}
                  customTemplate={customTemplate}
                />
              </div>
            </motion.div>
          </div>
        )}
      </div>

      {/* Helpful Hint */}
      <div className="flex items-center gap-2 mt-3 text-stone-400 text-[11px]">
        <RotateCw className="w-3 h-3 text-stone-400" />
        <span>
          {selectedElementId
            ? 'Element selected. Customize styles in the inspector below, or press Esc to deselect.'
            : 'Click the card or use toolbar to flip between Front and Back'}
        </span>
      </div>
    </div>
  );
};
