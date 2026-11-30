import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  VisitingCardData,
  VisitingCardDocumentV2,
  CardTemplateConfig,
  CardElementId,
  ElementStyleOverride,
  CustomHtmlTemplate,
} from '../../types/visitingCard';
import {
  DEFAULT_CARD_DATA,
} from '../../utils/cardPresets';
import {
  loadCustomHtmlTemplates,
  saveCustomHtmlTemplates,
  upsertCustomHtmlTemplate,
  deleteCustomHtmlTemplate,
} from '../../utils/htmlCardTemplate';
import {
  STORAGE_KEY_V1,
  STORAGE_KEY_V2,
  createCardHistory,
  loadVisitingCardFromStorage,
  migrateCardV1ToV2,
  pushCardHistory,
  redoCardHistory,
  saveVisitingCardToStorage,
  undoCardHistory,
} from '../../utils/cardMigration';
import {
  generateCardQRDataUrl,
  syncCardWithDynamicBridge,
} from '../../utils/qrCardSync';
import { CardCanvasPreview } from './CardCanvasPreview';
import { ElementInspector } from './ElementInspector';
import { TemplateSelector } from './TemplateSelector';
import { CardFormEditor } from './CardFormEditor';
import { ExportModal } from './ExportModal';
import { HtmlTemplateModal } from './HtmlTemplateModal';
import { CardTextIssue, findCardTextIssues } from '../../utils/cardPreflight';
import {
  Printer,
  RotateCcw,
  Undo2,
  Redo2,
  Layers,
  Sparkles,
  Download,
  Zap,
} from 'lucide-react';

interface VisitingCardStudioProps {
  initialCardData?: Partial<VisitingCardData>;
  onNavigateToStudio?: () => void;
}

export const VisitingCardStudio: React.FC<VisitingCardStudioProps> = ({
  initialCardData,
  onNavigateToStudio,
}) => {
  // Load saved card data (migrating v1 -> v2 non-destructively)
  const [history, setHistory] = useState(() =>
    createCardHistory<VisitingCardDocumentV2>(
      loadVisitingCardFromStorage(
        typeof window !== 'undefined' ? window.localStorage : undefined,
        DEFAULT_CARD_DATA,
        initialCardData
      )
    )
  );
  const card = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isGeneratingBridge, setIsGeneratingBridge] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string>('Saved');
  const [textIssues, setTextIssues] = useState<CardTextIssue[]>([]);
  const [selectedElementId, setSelectedElementId] = useState<CardElementId | null>(null);
  const [customTemplates, setCustomTemplates] = useState<CustomHtmlTemplate[]>(() =>
    loadCustomHtmlTemplates(typeof window !== 'undefined' ? window.localStorage : undefined)
  );
  const [isHtmlModalOpen, setIsHtmlModalOpen] = useState(false);
  const [editingHtmlTemplate, setEditingHtmlTemplate] = useState<CustomHtmlTemplate | null>(null);

  const activeCustomTemplate =
    customTemplates.find((tpl) => tpl.id === card.templateId) ?? null;

  const applyCardUpdate = useCallback(
    (updater: (prev: VisitingCardDocumentV2) => VisitingCardDocumentV2) => {
      setHistory((prevHistory) => pushCardHistory(prevHistory, updater(prevHistory.present)));
    },
    []
  );

  const handleUpdateElement = useCallback(
    (id: CardElementId, patch: Partial<ElementStyleOverride>) => {
      applyCardUpdate((prev) => {
        const current = prev.elements?.[id] || {};
        if (current.locked && patch.locked === undefined) {
          return prev;
        }
        const sanitizedPatch: Partial<ElementStyleOverride> = { ...patch };
        if (typeof sanitizedPatch.fontSizePt === 'number') {
          sanitizedPatch.fontSizePt = Math.max(7, Math.min(28, sanitizedPatch.fontSizePt));
        }
        delete sanitizedPatch.offsetXMm;
        delete sanitizedPatch.offsetYMm;

        return {
          ...prev,
          elements: {
            ...prev.elements,
            [id]: {
              ...current,
              ...sanitizedPatch,
            },
          },
        };
      });
    },
    [applyCardUpdate]
  );

  const handleResetElement = useCallback(
    (id: CardElementId) => {
      applyCardUpdate((prev) => {
        if (!prev.elements || !(id in prev.elements)) {
          return prev;
        }
        const nextElements = { ...prev.elements };
        delete nextElements[id];
        return {
          ...prev,
          elements: nextElements,
        };
      });
    },
    [applyCardUpdate]
  );

  const handleOpenHtmlBuilder = useCallback((template?: CustomHtmlTemplate | null) => {
    setEditingHtmlTemplate(template ?? null);
    setIsHtmlModalOpen(true);
  }, []);

  const handleSaveCustomTemplate = useCallback(
    (saved: CustomHtmlTemplate) => {
      setCustomTemplates((prev) => {
        const next = upsertCustomHtmlTemplate(prev, saved);
        saveCustomHtmlTemplates(
          next,
          typeof window !== 'undefined' ? window.localStorage : undefined
        );
        return next;
      });
      applyCardUpdate((prev) => ({
        ...prev,
        templateId: saved.id,
        orientation: saved.defaultOrientation || prev.orientation,
        dimensionStandard: saved.defaultDimension || prev.dimensionStandard,
        elements: {},
      }));
      setSelectedElementId(null);
    },
    [applyCardUpdate]
  );

  const handleDeleteCustomTemplate = useCallback(
    (templateId: string) => {
      setCustomTemplates((prev) => {
        const next = deleteCustomHtmlTemplate(prev, templateId);
        saveCustomHtmlTemplates(
          next,
          typeof window !== 'undefined' ? window.localStorage : undefined
        );
        return next;
      });
      if (card.templateId === templateId) {
        applyCardUpdate((prev) => ({
          ...prev,
          templateId: DEFAULT_CARD_DATA.templateId,
          elements: {},
        }));
      }
    },
    [applyCardUpdate, card.templateId]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => undoCardHistory(prev));
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoCardHistory(prev));
  }, []);

  // DOM references for high-res PDF generation
  const frontCaptureRef = useRef<HTMLDivElement>(null);
  const backCaptureRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let frame = 0;
    const check = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!active || !frontCaptureRef.current || !backCaptureRef.current) return;
        setTextIssues([
          ...findCardTextIssues(frontCaptureRef.current, card, 'front'),
          ...findCardTextIssues(backCaptureRef.current, card, 'back'),
        ]);
      });
    };
    void document.fonts.ready.then(check);
    const observer = new ResizeObserver(check);
    if (frontCaptureRef.current) observer.observe(frontCaptureRef.current);
    if (backCaptureRef.current) observer.observe(backCaptureRef.current);
    check();
    return () => { active = false; cancelAnimationFrame(frame); observer.disconnect(); };
  }, [card, qrDataUrl]);

  // Keyboard shortcuts for Undo / Redo (outside text inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  // Autosave to localStorage (v2)
  useEffect(() => {
    if (saveVisitingCardToStorage(typeof window !== 'undefined' ? window.localStorage : undefined, card)) {
      setSaveStatus('Autosaved');
      const timer = setTimeout(() => setSaveStatus(''), 2000);
      return () => clearTimeout(timer);
    }
  }, [card]);

  // Re-generate QR Code whenever relevant fields change
  useEffect(() => {
    let isCurrent = true;
    const updateQR = async () => {
      const url = await generateCardQRDataUrl(card);
      if (isCurrent) {
        setQrDataUrl(url);
      }
    };
    updateQR();
    return () => {
      isCurrent = false;
    };
  }, [
    card.qrMode,
    card.dynamicBridgeId,
    card.fullName,
    card.phone,
    card.email,
    card.website,
    card.companyName,
    card.jobTitle,
    card.address,
    card.qrCustomDataUrl,
  ]);

  // Handle template selection
  const handleSelectTemplate = (template: CardTemplateConfig) => {
    applyCardUpdate((prev) => ({
      ...prev,
      templateId: template.id,
      orientation: template.defaultOrientation || 'landscape',
      dimensionStandard: template.defaultDimension || 'us_standard',
      fontFamilyHeading: template.defaultFontHeading,
      fontFamilyBody: template.defaultFontBody,
      backgroundColor: template.defaultBgColor,
      isGradient: !!template.defaultIsGradient,
      gradientAngle: template.defaultGradientAngle ?? 135,
      gradientEndColor: template.defaultGradientEnd || '#1E293B',
      textColorPrimary: template.defaultTextPrimary,
      textColorSecondary: template.defaultTextSecondary,
      accentColor: template.defaultAccent,
      qrPlacement: template.defaultQrPlacement,
      patternOverlay: template.defaultPattern || 'none',
      backBackgroundColor: template.defaultBackBgColor || template.defaultBgColor,
      backAccentColor: template.defaultBackAccent || template.defaultAccent,
      backIsGradient: !!template.defaultBackIsGradient,
      backGradientAngle: template.defaultBackGradientAngle ?? 135,
      backGradientEndColor: template.defaultBackGradientEnd || '#1E293B',
      backPatternOverlay: template.defaultBackPattern || 'none',
      elements: {},
    }));
    setSelectedElementId(null);
  };

  // Update card fields
  const handleCardChange = useCallback(
    (updated: Partial<VisitingCardData> | Partial<VisitingCardDocumentV2>) => {
      applyCardUpdate((prev) => ({ ...prev, ...updated }));
    },
    [applyCardUpdate]
  );

  // Create / Sync Dynamic vCard Bridge
  const handleSyncDynamicBridge = async () => {
    setIsGeneratingBridge(true);
    try {
      const res = await syncCardWithDynamicBridge(card);
      applyCardUpdate((prev) => ({
        ...prev,
        dynamicBridgeId: res.id,
      }));
    } catch (err) {
      console.error('Failed to sync dynamic bridge', err);
      alert('Could not sync dynamic bridge. Please check your internet connection and try again.');
    } finally {
      setIsGeneratingBridge(false);
    }
  };

  // Reset to demo defaults (confirmed via inline popover)
  const handleConfirmResetDefaults = () => {
    const resetDoc = migrateCardV1ToV2(DEFAULT_CARD_DATA, DEFAULT_CARD_DATA);
    applyCardUpdate(() => resetDoc);
    setSelectedElementId(null);
    try {
      localStorage.removeItem(STORAGE_KEY_V2);
      localStorage.removeItem(STORAGE_KEY_V1);
    } catch {
      // ignore
    }
    setIsResetConfirmOpen(false);
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
      {/* Top Banner & Action Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-stone-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#16211B] tracking-tight">
              Visiting Card Maker
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
              Print Ready
            </span>
            {saveStatus && (
              <span className="text-[11px] text-stone-400 font-medium">
                • {saveStatus}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Design professional business cards with fixed-slot templates, 3D preview, dynamic QR sync, and 300+ DPI PDF export.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
          {onNavigateToStudio && (
            <button
              type="button"
              onClick={onNavigateToStudio}
              className="px-3 py-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-600 text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>QR Studio</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            className="px-2.5 py-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-600 text-xs font-semibold transition-all flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            className="px-2.5 py-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-600 text-xs font-semibold transition-all flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsResetConfirmOpen((prev) => !prev)}
              className="px-3 py-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-600 text-xs font-semibold transition-all flex items-center gap-1.5"
              title="Reset to default sample"
              aria-expanded={isResetConfirmOpen}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
            {isResetConfirmOpen && (
              <div
                role="dialog"
                aria-label="Confirm reset"
                className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-stone-200 shadow-xl p-3 z-40 text-xs text-stone-700"
              >
                <p className="font-semibold text-stone-900 mb-1">Reset card to defaults?</p>
                <p className="text-[11px] text-stone-500 mb-3">
                  Restores sample text and template. You can still undo with Ctrl+Z.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsResetConfirmOpen(false)}
                    className="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmResetDefaults}
                    className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
                  >
                    Reset Card
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-[#1F4D3A] hover:bg-[#16382A] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>Export PDF & Print</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Grid: Controls on Left, 3D Preview on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Templates & Form Controls (7 cols on large screens) */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Section 1: Template Selection Gallery */}
          <div className="bg-white/80 backdrop-blur-sm p-4 sm:p-5 rounded-3xl border border-stone-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#1F4D3A]" />
                <h3 className="font-bold text-sm text-stone-900">
                  Select Template
                </h3>
              </div>
              <span className="text-[11px] text-stone-500">
                Data stays saved across templates
              </span>
            </div>

            <TemplateSelector
              currentTemplateId={card.templateId}
              onSelectTemplate={handleSelectTemplate}
              currentCard={card}
              qrDataUrl={qrDataUrl}
              customTemplates={customTemplates}
              onOpenHtmlBuilder={handleOpenHtmlBuilder}
              onDeleteCustomTemplate={handleDeleteCustomTemplate}
            />
          </div>

          {/* Section 2: Form & Design Editor Tabs */}
          <CardFormEditor
            card={card}
            onChange={handleCardChange}
            onGenerateDynamicBridge={handleSyncDynamicBridge}
            isGeneratingBridge={isGeneratingBridge}
          />
        </div>

        {/* Right Column: Sticky Live 3D Preview (5 cols on large screens) */}
        <div className="lg:col-span-5 flex flex-col gap-4 lg:sticky lg:top-24">
          <div className="bg-white/80 backdrop-blur-sm p-4 sm:p-5 rounded-3xl border border-stone-200/80 shadow-xs flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3 px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#1F4D3A]" />
                Live Card Preview
              </span>
              <span className="text-[11px] text-stone-400 font-mono">
                {card.dimensionStandard === 'us_standard' ? '3.5" × 2.0"' : '85 × 55 mm'}
              </span>
            </div>

            {/* The 3D Flippable Canvas Preview */}
            <CardCanvasPreview
              card={card}
              qrDataUrl={qrDataUrl}
              frontRef={frontCaptureRef}
              backRef={backCaptureRef}
              selectedElementId={selectedElementId}
              onSelectElement={setSelectedElementId}
              customTemplate={activeCustomTemplate ?? undefined}
            />

            {/* Quick Export CTA Bar below preview */}
            {textIssues.length > 0 && (
              <div role="status" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                Text is clipped, overlapping or outside the safe area: {textIssues.map(issue => `${issue.field} (${issue.side})`).join(', ')}. Shorten it or choose a roomier template before exporting.
              </div>
            )}
            <div className="w-full mt-4 pt-3 border-t border-stone-200/80 flex items-center justify-between">
              <div className="text-[11px] text-stone-500">
                Export a high-resolution PDF with crop marks.
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Element Inspector */}
          <ElementInspector
            card={card}
            selectedElementId={selectedElementId}
            onSelectElement={setSelectedElementId}
            onUpdateElement={handleUpdateElement}
            onResetElement={handleResetElement}
            onUpdateCard={handleCardChange}
          />

          {/* QR Integration Notification Box */}
          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 text-xs text-emerald-950 flex flex-col gap-2">
            <div className="flex items-center gap-2 font-bold text-emerald-900">
              <Zap className="w-4 h-4 text-emerald-600" />
              <span>Connected QR Engine</span>
            </div>
            <p className="text-[11px] text-emerald-800/90 leading-relaxed">
              {card.qrMode === 'dynamic_vcard' && card.dynamicBridgeId ? (
                <>Your card is linked to dynamic bridge <strong>/c/{card.dynamicBridgeId}</strong>. Scans are tracked and contacts get an instant mobile landing page.</>
              ) : card.qrMode === 'dynamic_vcard' ? (
                <>Click <strong>Activate Live Bridge</strong> in the QR Code tab to enable scan analytics and mobile landing page delivery.</>
              ) : card.qrMode === 'offline_mecard' ? (
                <>Offline MECARD mode active. Any smartphone camera can save your contact details with zero internet access.</>
              ) : (
                <>Direct website URL mode active. Scans open your website.</>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Export Modal */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        card={card}
        frontRef={frontCaptureRef}
        backRef={backCaptureRef}
      />

      {/* Custom HTML Template Builder Modal */}
      <HtmlTemplateModal
        isOpen={isHtmlModalOpen}
        onClose={() => setIsHtmlModalOpen(false)}
        initialTemplate={editingHtmlTemplate}
        currentCard={card}
        qrDataUrl={qrDataUrl}
        onSaveTemplate={handleSaveCustomTemplate}
      />
    </div>
  );
};
