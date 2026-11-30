import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  CustomHtmlTemplate,
  VisitingCardData,
  VisitingCardDocumentV2,
  CardOrientation,
  CardSide,
} from '../../types/visitingCard';
import { CARD_DIMENSIONS } from '../../utils/cardPresets';
import {
  HTML_STARTER_PRESETS,
  HTML_TEMPLATE_TOKENS,
} from '../../utils/htmlCardTemplate';
import { VisitingCardRenderer } from './VisitingCardRenderer';
import {
  X,
  Code2,
  Sparkles,
  Eye,
  Save,
  AlertCircle,
  RectangleHorizontal,
  RectangleVertical,
  Wand2,
} from 'lucide-react';

export interface HtmlTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTemplate?: CustomHtmlTemplate | null;
  currentCard: VisitingCardData | VisitingCardDocumentV2;
  qrDataUrl?: string;
  onSaveTemplate: (template: CustomHtmlTemplate) => void;
}

type EditorTab = 'front' | 'back' | 'css';

interface NormalizedStarterPreset {
  id: string;
  name: string;
  description?: string;
  frontHtml: string;
  backHtml: string;
  customCss?: string;
  defaultOrientation?: CardOrientation;
}

interface NormalizedToken {
  token: string;
  label: string;
  description?: string;
}

type RawTokenEntry =
  | string
  | {
      token?: string;
      key?: string;
      value?: string;
      label?: string;
      description?: string;
    };

function normalizeToken(entry: RawTokenEntry): NormalizedToken {
  if (typeof entry === 'string') {
    return {
      token: entry,
      label: entry.replace(/^\{\{|\}\}$/g, ''),
    };
  }
  const token = entry.token ?? entry.key ?? entry.value ?? '';
  const label = entry.label ?? token.replace(/^\{\{|\}\}$/g, '');
  return {
    token,
    label,
    description: entry.description,
  };
}

function generateCustomTemplateId(): string {
  return `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

interface ScaledCardPreviewProps {
  card: VisitingCardData | VisitingCardDocumentV2;
  side: CardSide;
  qrDataUrl?: string;
  customTemplate: CustomHtmlTemplate;
}

const ScaledCardPreview: React.FC<ScaledCardPreviewProps> = ({
  card,
  side,
  qrDataUrl,
  customTemplate,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number>(0.8);

  const dim = CARD_DIMENSIONS[card.dimensionStandard] || CARD_DIMENSIONS.us_standard;
  const isPortrait = card.orientation === 'portrait';
  const widthMm = isPortrait ? dim.heightMm : dim.widthMm;
  const heightMm = isPortrait ? dim.widthMm : dim.heightMm;
  const cardWidthPx = widthMm * 3.7795;
  const cardHeightPx = heightMm * 3.7795;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const calculateScale = () => {
      const containerWidth = el.clientWidth;
      const containerHeight = el.clientHeight;
      if (containerWidth > 0 && containerHeight > 0) {
        const scaleX = containerWidth / cardWidthPx;
        const scaleY = containerHeight / cardHeightPx;
        setScale(Math.min(scaleX, scaleY, 1.35));
      }
    };

    calculateScale();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(calculateScale);
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [cardWidthPx, cardHeightPx]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center overflow-hidden"
    >
      <div
        style={{
          width: `${cardWidthPx}px`,
          height: `${cardHeightPx}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          flexShrink: 0,
        }}
        className="rounded-xl overflow-hidden shadow-2xl border border-black/10 transition-transform duration-150 ease-out"
      >
        <VisitingCardRenderer
          card={card}
          side={side}
          qrDataUrl={qrDataUrl}
          scale={1}
          isProofMode={false}
          customTemplate={customTemplate}
        />
      </div>
    </div>
  );
};

export const HtmlTemplateModal: React.FC<HtmlTemplateModalProps> = ({
  isOpen,
  onClose,
  initialTemplate = null,
  currentCard,
  qrDataUrl,
  onSaveTemplate,
}) => {
  const starterPresets = useMemo(
    () =>
      Array.isArray(HTML_STARTER_PRESETS)
        ? (HTML_STARTER_PRESETS as NormalizedStarterPreset[])
        : [],
    []
  );

  const tokens = useMemo(
    () =>
      Array.isArray(HTML_TEMPLATE_TOKENS)
        ? (HTML_TEMPLATE_TOKENS as readonly RawTokenEntry[])
            .map(normalizeToken)
            .filter((t) => Boolean(t.token))
        : [],
    []
  );

  const [draftId, setDraftId] = useState<string>(generateCustomTemplateId);
  const [name, setName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [defaultOrientation, setDefaultOrientation] = useState<CardOrientation>('landscape');
  const [frontHtml, setFrontHtml] = useState<string>('');
  const [backHtml, setBackHtml] = useState<string>('');
  const [customCss, setCustomCss] = useState<string>('');
  const [activeTab, setActiveTab] = useState<EditorTab>('front');
  const [lastHtmlTab, setLastHtmlTab] = useState<'front' | 'back'>('front');
  const [previewSide, setPreviewSide] = useState<CardSide>('front');
  const [activeStarterId, setActiveStarterId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const frontTextareaRef = useRef<HTMLTextAreaElement>(null);
  const backTextareaRef = useRef<HTMLTextAreaElement>(null);
  const cssTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (initialTemplate) {
      setDraftId(initialTemplate.id);
      setName(initialTemplate.name || '');
      setDescription(initialTemplate.description || '');
      setDefaultOrientation(initialTemplate.defaultOrientation || 'landscape');
      setFrontHtml(initialTemplate.frontHtml || '');
      setBackHtml(initialTemplate.backHtml || '');
      setCustomCss(initialTemplate.customCss || '');
      setActiveStarterId(null);
    } else {
      const firstPreset = starterPresets[0];
      setDraftId(generateCustomTemplateId());
      setName('');
      setDescription('');
      setDefaultOrientation(
        firstPreset?.defaultOrientation || currentCard.orientation || 'landscape'
      );
      setFrontHtml(firstPreset?.frontHtml || '');
      setBackHtml(firstPreset?.backHtml || '');
      setCustomCss(firstPreset?.customCss || '');
      setActiveStarterId(firstPreset?.id ?? null);
    }

    setActiveTab('front');
    setLastHtmlTab('front');
    setPreviewSide('front');
    setValidationError(null);
  }, [isOpen, initialTemplate, starterPresets, currentCard.orientation]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const draftTemplate: CustomHtmlTemplate = useMemo(() => {
    const now = new Date().toISOString();
    return {
      id: draftId,
      name: name.trim() || 'Untitled HTML Template',
      description: description.trim() || undefined,
      category: 'Custom',
      frontHtml,
      backHtml,
      customCss,
      defaultOrientation,
      defaultDimension:
        initialTemplate?.defaultDimension || currentCard.dimensionStandard || 'us_standard',
      defaultFontHeading:
        initialTemplate?.defaultFontHeading || currentCard.fontFamilyHeading,
      defaultFontBody:
        initialTemplate?.defaultFontBody || currentCard.fontFamilyBody,
      defaultBgColor:
        initialTemplate?.defaultBgColor || currentCard.backgroundColor,
      defaultTextPrimary:
        initialTemplate?.defaultTextPrimary || currentCard.textColorPrimary,
      defaultTextSecondary:
        initialTemplate?.defaultTextSecondary || currentCard.textColorSecondary,
      defaultAccent:
        initialTemplate?.defaultAccent || currentCard.accentColor,
      createdAt: initialTemplate?.createdAt || now,
      updatedAt: now,
    };
  }, [
    draftId,
    name,
    description,
    frontHtml,
    backHtml,
    customCss,
    defaultOrientation,
    initialTemplate,
    currentCard,
  ]);

  const previewCard: VisitingCardData | VisitingCardDocumentV2 = useMemo(
    () => ({
      ...currentCard,
      templateId: draftTemplate.id,
      orientation: defaultOrientation,
    }),
    [currentCard, draftTemplate.id, defaultOrientation]
  );

  if (!isOpen) return null;

  const handleSelectStarter = (preset: NormalizedStarterPreset) => {
    setFrontHtml(preset.frontHtml || '');
    setBackHtml(preset.backHtml || '');
    setCustomCss(preset.customCss || '');
    if (preset.defaultOrientation) {
      setDefaultOrientation(preset.defaultOrientation);
    }
    setActiveStarterId(preset.id);
    setValidationError(null);
  };

  const handleTabChange = (tab: EditorTab) => {
    setActiveTab(tab);
    if (tab === 'front' || tab === 'back') {
      setLastHtmlTab(tab);
      setPreviewSide(tab);
    }
  };

  const handleInsertToken = (token: string) => {
    const targetSide: 'front' | 'back' =
      activeTab === 'back'
        ? 'back'
        : activeTab === 'front'
        ? 'front'
        : lastHtmlTab;

    if (activeTab === 'css') {
      setActiveTab(targetSide);
      setPreviewSide(targetSide);
    }

    const textarea =
      targetSide === 'front' ? frontTextareaRef.current : backTextareaRef.current;
    const currentValue = targetSide === 'front' ? frontHtml : backHtml;
    const setValue = targetSide === 'front' ? setFrontHtml : setBackHtml;

    if (
      textarea &&
      typeof textarea.selectionStart === 'number' &&
      typeof textarea.selectionEnd === 'number'
    ) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const nextValue =
        currentValue.slice(0, start) + token + currentValue.slice(end);
      setValue(nextValue);

      requestAnimationFrame(() => {
        const el =
          targetSide === 'front'
            ? frontTextareaRef.current
            : backTextareaRef.current;
        if (el) {
          el.focus();
          const cursorPos = start + token.length;
          el.setSelectionRange(cursorPos, cursorPos);
        }
      });
    } else {
      setValue(currentValue + token);
    }
  };

  const handleSave = () => {
    if (!name.trim()) {
      setValidationError('Please enter a template name before saving.');
      return;
    }
    if (!frontHtml.trim()) {
      setValidationError('Front HTML cannot be empty.');
      setActiveTab('front');
      setLastHtmlTab('front');
      setPreviewSide('front');
      return;
    }

    const now = new Date().toISOString();
    const savedTemplate: CustomHtmlTemplate = {
      ...draftTemplate,
      name: name.trim(),
      description: description.trim() || undefined,
      category: 'Custom',
      createdAt: initialTemplate?.createdAt || now,
      updatedAt: now,
    };

    onSaveTemplate(savedTemplate);
    onClose();
  };

  const dim =
    CARD_DIMENSIONS[previewCard.dimensionStandard] || CARD_DIMENSIONS.us_standard;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="html-template-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-6xl max-h-[92vh] bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col text-stone-800">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-stone-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-[#E6EFE8] border border-emerald-200/70 flex items-center justify-center text-[#1F4D3A]">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="html-template-modal-title"
                className="font-bold text-base text-stone-900"
              >
                {initialTemplate
                  ? 'Edit Custom HTML Template'
                  : 'Create Custom HTML Template'}
              </h3>
              <p className="text-xs text-stone-500">
                Build a reusable front &amp; back HTML/CSS layout with live card data tokens.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close HTML template builder"
            className="p-1.5 rounded-full hover:bg-stone-200 text-stone-500 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {validationError && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-xs text-rose-900"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="font-medium flex-1">{validationError}</span>
              <button
                type="button"
                onClick={() => setValidationError(null)}
                aria-label="Dismiss error"
                className="text-rose-500 hover:text-rose-800 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Metadata & Starter Presets Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-5">
            <div className="lg:col-span-4">
              <label
                htmlFor="html-tpl-name"
                className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1"
              >
                Template Name *
              </label>
              <input
                id="html-tpl-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="e.g. Minimal Studio Dark"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A]"
              />
            </div>

            <div className="lg:col-span-5">
              <label
                htmlFor="html-tpl-desc"
                className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1"
              >
                Description
              </label>
              <input
                id="html-tpl-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of this layout style"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/20 focus:border-[#1F4D3A]"
              />
            </div>

            <div className="lg:col-span-3">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                Default Orientation
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-100 rounded-xl border border-stone-200/80">
                <button
                  type="button"
                  onClick={() => setDefaultOrientation('landscape')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
                    defaultOrientation === 'landscape'
                      ? 'bg-white text-[#1F4D3A] shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <RectangleHorizontal className="w-3.5 h-3.5" />
                  <span>Landscape</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDefaultOrientation('portrait')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
                    defaultOrientation === 'portrait'
                      ? 'bg-white text-[#1F4D3A] shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <RectangleVertical className="w-3.5 h-3.5" />
                  <span>Portrait</span>
                </button>
              </div>
            </div>
          </div>

          {/* Starter HTML Generator */}
          {starterPresets.length > 0 && (
            <div className="mb-5 p-3.5 rounded-2xl bg-stone-50 border border-stone-200/80">
              <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs font-bold text-stone-700">
                  <Wand2 className="w-3.5 h-3.5 text-[#1F4D3A]" />
                  <span>Starter HTML Generators</span>
                </div>
                <span className="text-[11px] text-stone-500">
                  Click a starter to populate Front HTML, Back HTML &amp; Custom CSS
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {starterPresets.map((preset) => {
                  const isActiveStarter = activeStarterId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectStarter(preset)}
                      title={preset.description || `Load ${preset.name} starter`}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                        isActiveStarter
                          ? 'bg-[#1F4D3A] text-white border-[#1F4D3A] shadow-xs'
                          : 'bg-white text-stone-700 border-stone-200 hover:border-[#1F4D3A]/50 hover:bg-emerald-50/40'
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{preset.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Split Workspace: Code Editor (Left) + Live Preview (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Code Editor & Token Chips */}
            <div className="lg:col-span-7 flex flex-col gap-3 min-w-0">
              {/* Editor Tabs */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center p-1 bg-stone-100 rounded-xl border border-stone-200/80">
                  <button
                    type="button"
                    onClick={() => handleTabChange('front')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === 'front'
                        ? 'bg-white text-[#1F4D3A] shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    Front HTML
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTabChange('back')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === 'back'
                        ? 'bg-white text-[#1F4D3A] shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    Back HTML
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTabChange('css')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === 'css'
                        ? 'bg-white text-[#1F4D3A] shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    Custom CSS
                  </button>
                </div>

                <span className="text-[11px] text-stone-400 font-mono">
                  {activeTab === 'css'
                    ? 'Scoped card styles'
                    : `Editing ${activeTab} markup`}
                </span>
              </div>

              {/* Token Chips */}
              {tokens.length > 0 && (
                <div className="p-2.5 rounded-2xl bg-stone-50 border border-stone-200/80">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                      Insert Placeholder Token
                    </span>
                    <span className="text-[10px] text-stone-400">
                      Inserts into{' '}
                      <strong className="text-stone-600">
                        {activeTab === 'back'
                          ? 'Back HTML'
                          : activeTab === 'front'
                          ? 'Front HTML'
                          : lastHtmlTab === 'back'
                          ? 'Back HTML'
                          : 'Front HTML'}
                      </strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {tokens.map((item) => (
                      <button
                        key={item.token}
                        type="button"
                        onClick={() => handleInsertToken(item.token)}
                        title={
                          item.description
                            ? `${item.label} — ${item.description}`
                            : `Insert ${item.token}`
                        }
                        className="px-2 py-1 rounded-lg bg-white border border-stone-200 hover:border-[#1F4D3A] hover:bg-emerald-50/50 text-[11px] font-mono text-stone-700 hover:text-[#1F4D3A] transition-colors cursor-pointer"
                      >
                        {item.token}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Code Textareas */}
              <div className="flex-1 flex flex-col">
                {activeTab === 'front' && (
                  <textarea
                    ref={frontTextareaRef}
                    aria-label="Front HTML editor"
                    value={frontHtml}
                    onChange={(e) => {
                      setFrontHtml(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    spellCheck={false}
                    placeholder="<div>{{fullName}}</div>"
                    className="w-full h-72 sm:h-80 p-3.5 rounded-2xl border border-stone-200 bg-stone-950 text-emerald-100 font-mono text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/30 focus:border-[#1F4D3A]"
                  />
                )}

                {activeTab === 'back' && (
                  <textarea
                    ref={backTextareaRef}
                    aria-label="Back HTML editor"
                    value={backHtml}
                    onChange={(e) => setBackHtml(e.target.value)}
                    spellCheck={false}
                    placeholder="<div>{{qr}}</div>"
                    className="w-full h-72 sm:h-80 p-3.5 rounded-2xl border border-stone-200 bg-stone-950 text-emerald-100 font-mono text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/30 focus:border-[#1F4D3A]"
                  />
                )}

                {activeTab === 'css' && (
                  <textarea
                    ref={cssTextareaRef}
                    aria-label="Custom CSS editor"
                    value={customCss}
                    onChange={(e) => setCustomCss(e.target.value)}
                    spellCheck={false}
                    placeholder=".card-shell { padding: 16px; }"
                    className="w-full h-72 sm:h-80 p-3.5 rounded-2xl border border-stone-200 bg-stone-950 text-sky-100 font-mono text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/30 focus:border-[#1F4D3A]"
                  />
                )}
              </div>
            </div>

            {/* Right: Live Card Preview */}
            <div className="lg:col-span-5 flex flex-col bg-stone-50 rounded-2xl border border-stone-200/80 p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-stone-700">
                  <Eye className="w-4 h-4 text-[#1F4D3A]" />
                  <span>Live Preview</span>
                </div>

                <div className="inline-flex items-center p-0.5 bg-stone-200/80 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPreviewSide('front')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                      previewSide === 'front'
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    Front
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewSide('back')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                      previewSide === 'back'
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    Back
                  </button>
                </div>
              </div>

              <div className="relative flex-1 min-h-[260px] rounded-xl bg-gradient-to-b from-stone-100 to-stone-200/60 border border-stone-200/80 p-4 flex items-center justify-center overflow-hidden">
                <div
                  className="absolute inset-0 pointer-events-none opacity-30"
                  style={{
                    backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
                    backgroundSize: '18px 18px',
                  }}
                />
                <div className="relative z-10 w-full h-full min-h-[220px]">
                  <ScaledCardPreview
                    card={previewCard}
                    side={previewSide}
                    qrDataUrl={qrDataUrl}
                    customTemplate={draftTemplate}
                  />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-[11px] text-stone-500">
                <span>
                  Using current card colors, fonts &amp; data
                </span>
                <span className="font-mono text-stone-400">
                  {dim.name.split('(')[0].trim()} • {defaultOrientation}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-stone-100 bg-stone-50/70 shrink-0">
          <div className="text-[11px] text-stone-500">
            Supports custom HTML tokens like{' '}
            <code className="font-mono text-stone-700">{'{{fullName}}'}</code> and{' '}
            <code className="font-mono text-stone-700">{'{{qr}}'}</code>.
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2.5 rounded-xl bg-[#1F4D3A] hover:bg-[#16382A] text-white text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{initialTemplate ? 'Update Template' : 'Save Template'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
