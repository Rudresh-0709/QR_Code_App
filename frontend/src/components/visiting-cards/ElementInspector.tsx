import React, { useState, useEffect } from 'react';
import {
  VisitingCardDocumentV2,
  CardElementId,
  ElementStyleOverride,
} from '../../types/visitingCard';
import {
  Lock,
  Unlock,
  Eye,
  EyeOff,
  RotateCcw,
  AlignLeft,
  AlignCenter,
  AlignRight,
  MousePointerClick,
  AlertTriangle,
  X,
  Minus,
  Plus,
} from 'lucide-react';

export interface ElementInspectorProps {
  card: VisitingCardDocumentV2;
  selectedElementId: CardElementId | null;
  onSelectElement: (id: CardElementId | null) => void;
  onUpdateElement: (id: CardElementId, patch: Partial<ElementStyleOverride>) => void;
  onResetElement: (id: CardElementId) => void;
  onUpdateCard?: (patch: Partial<VisitingCardDocumentV2>) => void;
}

interface ElementMeta {
  id: CardElementId;
  label: string;
  title: string;
}

const ELEMENT_ITEMS: ElementMeta[] = [
  { id: 'fullName', label: 'Name', title: 'Full Name' },
  { id: 'jobTitle', label: 'Title', title: 'Job Title' },
  { id: 'department', label: 'Dept', title: 'Department' },
  { id: 'company', label: 'Company', title: 'Company Name' },
  { id: 'tagline', label: 'Tagline', title: 'Tagline' },
  { id: 'logo', label: 'Logo', title: 'Logo' },
  { id: 'contacts', label: 'Contacts', title: 'Contact Details' },
  { id: 'qr', label: 'QR', title: 'QR Code' },
  { id: 'backBrand', label: 'Back Brand', title: 'Back Brand' },
  { id: 'backTagline', label: 'Back Tagline', title: 'Back Tagline' },
  { id: 'backContact', label: 'Back Contact', title: 'Back Contact' },
];

const normalizeHex = (hex?: string): string => {
  if (hex && /^#[0-9a-fA-F]{6}$/.test(hex)) {
    return hex;
  }
  return '#1e293b';
};

export const ElementInspector: React.FC<ElementInspectorProps> = ({
  card,
  selectedElementId,
  onSelectElement,
  onUpdateElement,
  onResetElement,
  onUpdateCard,
}) => {
  const currentOverride = selectedElementId
    ? card.elements?.[selectedElementId] || {}
    : {};
  const isLocked = Boolean(currentOverride.locked);
  const isVisible = currentOverride.visible !== false;
  const isTextElement =
    selectedElementId !== null &&
    selectedElementId !== 'logo' &&
    selectedElementId !== 'qr';

  const selectedMeta = ELEMENT_ITEMS.find((item) => item.id === selectedElementId);

  // Sync color hex input state
  const [hexInput, setHexInput] = useState<string>('');
  useEffect(() => {
    setHexInput(currentOverride.color || '');
  }, [selectedElementId, currentOverride.color]);

  const handleHexChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.trim();
    setHexInput(val);
    const formatted = val.startsWith('#') ? val : `#${val}`;
    if (/^#[0-9a-fA-F]{6}$/i.test(formatted)) {
      if (selectedElementId) {
        onUpdateElement(selectedElementId, { color: formatted.toUpperCase() });
      }
    }
  };

  const handleColorPickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setHexInput(val);
    if (selectedElementId) {
      onUpdateElement(selectedElementId, { color: val });
    }
  };

  const handleClearColor = () => {
    setHexInput('');
    if (selectedElementId) {
      onUpdateElement(selectedElementId, { color: undefined });
    }
  };

  // Font Size helpers
  const currentFontSize = currentOverride.fontSizePt;
  const isAutoFont = currentFontSize === undefined;
  const displayFontVal = isAutoFont ? 12 : currentFontSize;

  const handleFontSizeChange = (val: number) => {
    if (!selectedElementId) return;
    const clamped = Math.max(7, Math.min(28, Number(val.toFixed(1))));
    onUpdateElement(selectedElementId, { fontSizePt: clamped });
  };

  const handleAutoFontSize = () => {
    if (!selectedElementId) return;
    onUpdateElement(selectedElementId, { fontSizePt: undefined });
  };

  // Logo & QR size helpers
  const logoSize = card.logoSizeMm ?? 12;
  const handleLogoSizeChange = (val: number) => {
    const clamped = Math.max(6, Math.min(28, val));
    onUpdateCard?.({ logoSizeMm: clamped });
  };

  const qrSize = card.qrSizeMm ?? 24;
  const handleQrSizeChange = (val: number) => {
    const clamped = Math.max(18, Math.min(34, val));
    onUpdateCard?.({ qrSizeMm: clamped });
  };

  return (
    <div
      data-testid="element-inspector-panel"
      className="w-full bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 shadow-sm text-stone-700"
    >
      {/* 1. Element Selector Strip */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            Select Card Element
          </label>
          {selectedElementId && (
            <button
              type="button"
              onClick={() => onSelectElement(null)}
              className="text-[11px] text-stone-500 hover:text-stone-800 underline underline-offset-2 min-h-[44px] sm:min-h-[32px] px-2 flex items-center"
              aria-label="Clear selection"
            >
              Clear selection
            </button>
          )}
        </div>
        <div
          data-testid="element-selector-strip"
          className="flex flex-wrap gap-1.5 items-center"
        >
          {ELEMENT_ITEMS.map((item) => {
            const isSelected = selectedElementId === item.id;
            const elemOverride = card.elements?.[item.id];
            const isItemLocked = Boolean(elemOverride?.locked);
            const isItemHidden = elemOverride?.visible === false;

            return (
              <button
                key={item.id}
                type="button"
                data-element-id={item.id}
                onClick={() => onSelectElement(item.id)}
                className={`min-h-[44px] sm:min-h-[32px] px-3 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/30 ${
                  isSelected
                    ? 'bg-[#1F4D3A] text-white shadow-sm ring-1 ring-[#1F4D3A]'
                    : 'bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-900 border border-stone-200/80'
                }`}
                title={item.title}
                aria-pressed={isSelected}
              >
                <span>{item.label}</span>
                {isItemLocked && (
                  <Lock className={`w-3 h-3 ${isSelected ? 'text-white/80' : 'text-stone-400'}`} />
                )}
                {isItemHidden && (
                  <EyeOff className={`w-3 h-3 ${isSelected ? 'text-white/80' : 'text-stone-400'}`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. When selectedElementId is null: Concise prompt */}
      {!selectedElementId && (
        <div className="p-4 sm:p-5 rounded-xl bg-stone-50 border border-dashed border-stone-200 text-center flex flex-col items-center justify-center">
          <MousePointerClick className="w-5 h-5 text-stone-400 mb-2" />
          <p className="text-xs sm:text-sm text-stone-600 max-w-md">
            Click any element on the card preview or pick one above to customize its size, color, alignment, and typography.
          </p>
        </div>
      )}

      {/* 3. When selectedElementId is selected: Inspector Controls */}
      {selectedElementId && (
        <div className="space-y-4 pt-3 border-t border-stone-200/80">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-50/80 p-3 rounded-xl border border-stone-200/80">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-stone-800">
                {selectedMeta?.title || selectedElementId}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-stone-200/70 text-stone-600 font-semibold uppercase">
                {selectedElementId}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Lock / Unlock button */}
              <button
                type="button"
                onClick={() =>
                  onUpdateElement(selectedElementId, { locked: !isLocked })
                }
                className={`min-h-[44px] sm:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/30 ${
                  isLocked
                    ? 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200'
                    : 'bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 shadow-xs'
                }`}
                title={isLocked ? 'Unlock element' : 'Lock element'}
                aria-label={isLocked ? 'Unlock element' : 'Lock element'}
              >
                {isLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5 text-amber-700" />
                    <span>Locked</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5 text-stone-500" />
                    <span>Lock</span>
                  </>
                )}
              </button>

              {/* Show / Hide toggle */}
              <button
                type="button"
                onClick={() =>
                  onUpdateElement(selectedElementId, { visible: !isVisible })
                }
                className={`min-h-[44px] sm:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/30 ${
                  !isVisible
                    ? 'bg-stone-200 text-stone-600'
                    : 'bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 shadow-xs'
                }`}
                title={isVisible ? 'Hide element' : 'Show element'}
                aria-label={isVisible ? 'Hide element' : 'Show element'}
              >
                {isVisible ? (
                  <>
                    <Eye className="w-3.5 h-3.5 text-stone-500" />
                    <span>Visible</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-stone-400" />
                    <span>Hidden</span>
                  </>
                )}
              </button>

              {/* Reset button */}
              <button
                type="button"
                onClick={() => onResetElement(selectedElementId)}
                className="min-h-[44px] sm:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 shadow-xs flex items-center gap-1.5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/30"
                title="Reset element to template defaults"
                aria-label="Reset element styles"
              >
                <RotateCcw className="w-3.5 h-3.5 text-stone-500" />
                <span>Reset</span>
              </button>

              {/* Deselect element button */}
              <button
                type="button"
                onClick={() => onSelectElement(null)}
                className="min-h-[44px] sm:min-h-[32px] w-11 sm:w-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 transition-colors focus:outline-none"
                title="Close inspector"
                aria-label="Deselect element"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Amber note for fullName when hidden */}
          {selectedElementId === 'fullName' && !isVisible && (
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Recommendation: Keeping the full name visible is recommended for business visiting cards so recipients know who the card belongs to.
              </span>
            </div>
          )}

          {/* Locked banner */}
          {isLocked && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-stone-100 border border-stone-300 text-stone-700 text-xs font-medium">
              <Lock className="w-4 h-4 text-stone-500 shrink-0" />
              <span>Element is locked. Unlock to edit.</span>
            </div>
          )}

          {/* Editing Controls */}
          <div
            className={`space-y-4 ${
              isLocked ? 'opacity-40 pointer-events-none select-none' : ''
            }`}
          >
            {/* Controls for Text Elements */}
            {isTextElement && (
              <div className="space-y-4">
                {/* Font Size slider/stepper + Auto button */}
                <div className="bg-stone-50 p-3 rounded-xl border border-stone-200/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-700">Font Size</span>
                    <span className="font-mono text-stone-600 bg-white border border-stone-200 px-2 py-0.5 rounded text-[11px]">
                      {isAutoFont ? 'Auto (Default)' : `${currentFontSize} pt`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isLocked || (!isAutoFont && currentFontSize <= 7)}
                      onClick={() => {
                        const base = isAutoFont ? 12 : currentFontSize;
                        handleFontSizeChange(base - 0.5);
                      }}
                      className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded-lg bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Decrease font size by 0.5 pt"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>

                    <input
                      type="range"
                      min="7"
                      max="28"
                      step="0.5"
                      value={displayFontVal}
                      disabled={isLocked}
                      onChange={(e) =>
                        handleFontSizeChange(parseFloat(e.target.value))
                      }
                      className="flex-1 accent-[#1F4D3A] h-2 bg-stone-200 rounded-lg cursor-pointer"
                      aria-label="Font size in points"
                    />

                    <button
                      type="button"
                      disabled={isLocked || (!isAutoFont && currentFontSize >= 28)}
                      onClick={() => {
                        const base = isAutoFont ? 12 : currentFontSize;
                        handleFontSizeChange(base + 0.5);
                      }}
                      className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded-lg bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Increase font size by 0.5 pt"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={handleAutoFontSize}
                      className={`min-h-[44px] sm:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        isAutoFont
                          ? 'bg-[#1F4D3A] text-white shadow-xs'
                          : 'bg-white hover:bg-stone-100 text-stone-700 border border-stone-200'
                      }`}
                      title="Reset font size to template default"
                    >
                      Auto
                    </button>
                  </div>
                </div>

                {/* Text Alignment segmented buttons */}
                <div className="bg-stone-50 p-3 rounded-xl border border-stone-200/60 space-y-2">
                  <div className="text-xs font-semibold text-stone-700">
                    Text Alignment
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'left', label: 'Left', icon: <AlignLeft className="w-4 h-4" /> },
                        { id: 'center', label: 'Center', icon: <AlignCenter className="w-4 h-4" /> },
                        { id: 'right', label: 'Right', icon: <AlignRight className="w-4 h-4" /> },
                      ] as const
                    ).map((align) => {
                      const isActive = (currentOverride.align || 'left') === align.id;
                      return (
                        <button
                          key={align.id}
                          type="button"
                          disabled={isLocked}
                          onClick={() =>
                            onUpdateElement(selectedElementId, { align: align.id })
                          }
                          className={`flex-1 min-h-[44px] sm:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                            isActive
                              ? 'bg-[#1F4D3A] text-white shadow-xs font-semibold'
                              : 'bg-white hover:bg-stone-100 text-stone-700 border border-stone-200'
                          }`}
                          aria-pressed={isActive}
                        >
                          {align.icon}
                          <span>{align.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Color Picker + Hex Input + Default Button */}
                <div className="bg-stone-50 p-3 rounded-xl border border-stone-200/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-700">Text Color</span>
                    <span className="font-mono text-stone-600 text-[11px]">
                      {currentOverride.color ? currentOverride.color : 'Default (Theme)'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex items-center">
                      <input
                        type="color"
                        disabled={isLocked}
                        value={normalizeHex(currentOverride.color || card.textColorPrimary)}
                        onChange={handleColorPickerChange}
                        className="w-11 h-11 sm:w-8 sm:h-8 rounded-lg border border-stone-300 p-0.5 cursor-pointer bg-white disabled:cursor-not-allowed"
                        aria-label="Pick color"
                      />
                    </div>

                    <div className="flex-1 relative">
                      <input
                        type="text"
                        disabled={isLocked}
                        value={hexInput}
                        placeholder={card.textColorPrimary || '#1E293B'}
                        onChange={handleHexChange}
                        maxLength={7}
                        className="w-full min-h-[44px] sm:min-h-[32px] px-3 py-1 text-xs font-mono bg-white border border-stone-200 rounded-lg text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/30 uppercase"
                        aria-label="Hex color code"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={handleClearColor}
                      className={`min-h-[44px] sm:min-h-[32px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        !currentOverride.color
                          ? 'bg-[#1F4D3A] text-white shadow-xs'
                          : 'bg-white hover:bg-stone-100 text-stone-700 border border-stone-200'
                      }`}
                      title="Reset text color to default theme color"
                    >
                      Default
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Controls for 'logo' */}
            {selectedElementId === 'logo' && (
              <div className="bg-stone-50 p-3 rounded-xl border border-stone-200/60 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-700">Logo Size</span>
                  <span className="font-mono text-stone-600 bg-white border border-stone-200 px-2 py-0.5 rounded text-[11px]">
                    {logoSize} mm
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isLocked || !onUpdateCard || logoSize <= 6}
                    onClick={() => handleLogoSizeChange(logoSize - 1)}
                    className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded-lg bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    aria-label="Decrease logo size by 1 mm"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <input
                    type="range"
                    min="6"
                    max="28"
                    step="1"
                    value={logoSize}
                    disabled={isLocked || !onUpdateCard}
                    onChange={(e) => handleLogoSizeChange(Number(e.target.value))}
                    className="flex-1 accent-[#1F4D3A] h-2 bg-stone-200 rounded-lg cursor-pointer"
                    aria-label="Logo size in millimeters"
                  />

                  <button
                    type="button"
                    disabled={isLocked || !onUpdateCard || logoSize >= 28}
                    onClick={() => handleLogoSizeChange(logoSize + 1)}
                    className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded-lg bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    aria-label="Increase logo size by 1 mm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Controls for 'qr' */}
            {selectedElementId === 'qr' && (
              <div className="bg-stone-50 p-3 rounded-xl border border-stone-200/60 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-700">QR Code Size</span>
                  <span className="font-mono text-stone-600 bg-white border border-stone-200 px-2 py-0.5 rounded text-[11px]">
                    {qrSize} mm
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isLocked || !onUpdateCard || qrSize <= 18}
                    onClick={() => handleQrSizeChange(qrSize - 1)}
                    className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded-lg bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    aria-label="Decrease QR code size by 1 mm"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <input
                    type="range"
                    min="18"
                    max="34"
                    step="1"
                    value={qrSize}
                    disabled={isLocked || !onUpdateCard}
                    onChange={(e) => handleQrSizeChange(Number(e.target.value))}
                    className="flex-1 accent-[#1F4D3A] h-2 bg-stone-200 rounded-lg cursor-pointer"
                    aria-label="QR size in millimeters"
                  />

                  <button
                    type="button"
                    disabled={isLocked || !onUpdateCard || qrSize >= 34}
                    onClick={() => handleQrSizeChange(qrSize + 1)}
                    className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] rounded-lg bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    aria-label="Increase QR code size by 1 mm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ElementInspector;
