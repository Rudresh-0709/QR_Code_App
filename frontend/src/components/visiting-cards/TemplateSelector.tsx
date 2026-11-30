import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  CardTemplateConfig,
  CardTemplateCategory,
  CustomHtmlTemplate,
  VisitingCardData,
  CardSide,
} from '../../types/visitingCard';
import {
  CARD_TEMPLATES,
  DEFAULT_CARD_DATA,
  CARD_DIMENSIONS,
} from '../../utils/cardPresets';
import { VisitingCardRenderer } from './VisitingCardRenderer';
import { Check, Code2, Pencil, Trash2 } from 'lucide-react';

export interface TemplateSelectorProps {
  currentTemplateId: string;
  currentCard?: VisitingCardData;
  qrDataUrl?: string;
  onSelectTemplate: (template: CardTemplateConfig) => void;
  customTemplates?: CustomHtmlTemplate[];
  onOpenHtmlBuilder?: (template?: CustomHtmlTemplate | null) => void;
  onDeleteCustomTemplate?: (templateId: string) => void;
}

const CATEGORIES: CardTemplateCategory[] = [
  'All',
  'Popular',
  'Corporate',
  'Minimal',
  'Tech',
  'Creative',
  'Luxury',
  'Custom',
];

function customTemplateToConfig(tpl: CustomHtmlTemplate): CardTemplateConfig {
  return {
    id: tpl.id,
    name: tpl.name,
    category: 'Custom',
    badge: 'HTML',
    description: tpl.description || 'Custom HTML & CSS card template',
    defaultOrientation: tpl.defaultOrientation,
    defaultDimension: tpl.defaultDimension,
    defaultFontHeading: tpl.defaultFontHeading,
    defaultFontBody: tpl.defaultFontBody,
    defaultBgColor: tpl.defaultBgColor,
    defaultTextPrimary: tpl.defaultTextPrimary,
    defaultTextSecondary: tpl.defaultTextSecondary,
    defaultAccent: tpl.defaultAccent,
    defaultQrPlacement: 'back_hero',
  };
}

/**
 * Helper to construct preview card data with the template's default style values
 * applied on top of the base card information (name, role, company, contacts).
 */
function buildTemplatePreviewCard(
  template: CardTemplateConfig,
  baseData: VisitingCardData
): VisitingCardData {
  return {
    ...baseData,
    templateId: template.id,
    orientation: template.defaultOrientation || baseData.orientation || 'landscape',
    dimensionStandard: template.defaultDimension || baseData.dimensionStandard || 'us_standard',
    fontFamilyHeading: template.defaultFontHeading || baseData.fontFamilyHeading,
    fontFamilyBody: template.defaultFontBody || baseData.fontFamilyBody,
    backgroundColor: template.defaultBgColor || baseData.backgroundColor,
    isGradient: template.defaultIsGradient ?? false,
    gradientAngle: template.defaultGradientAngle ?? 135,
    gradientEndColor: template.defaultGradientEnd || '#1E293B',
    textColorPrimary: template.defaultTextPrimary || baseData.textColorPrimary,
    textColorSecondary: template.defaultTextSecondary || baseData.textColorSecondary,
    accentColor: template.defaultAccent || baseData.accentColor,
    qrPlacement: template.defaultQrPlacement || baseData.qrPlacement,
    patternOverlay: template.defaultPattern || 'none',
    backBackgroundColor: template.defaultBackBgColor || template.defaultBgColor || baseData.backBackgroundColor,
    backAccentColor: template.defaultBackAccent || template.defaultAccent || baseData.backAccentColor,
    backIsGradient: template.defaultBackIsGradient ?? false,
    backGradientAngle: template.defaultBackGradientAngle ?? 135,
    backGradientEndColor: template.defaultBackGradientEnd || '#1E293B',
    backPatternOverlay: template.defaultBackPattern || 'none',
  };
}

/**
 * Thumbnail renderer using dynamic ResizeObserver to compute CSS transform: scale(...)
 * so VisitingCardRenderer fits the fixed aspect ratio thumbnail box crisply.
 */
interface TemplateThumbnailProps {
  cardData: VisitingCardData;
  side: CardSide;
  qrDataUrl?: string;
  customTemplate?: CustomHtmlTemplate | null;
}

const TemplateThumbnail: React.FC<TemplateThumbnailProps> = ({
  cardData,
  side,
  qrDataUrl,
  customTemplate,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number>(0.5);

  const dim = CARD_DIMENSIONS[cardData.dimensionStandard] || CARD_DIMENSIONS.us_standard;
  const isPortrait = cardData.orientation === 'portrait';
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
        setScale(Math.min(scaleX, scaleY));
      }
    };

    calculateScale();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => {
        calculateScale();
      });
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [cardWidthPx, cardHeightPx]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center overflow-hidden pointer-events-none select-none"
    >
      <div
        style={{
          width: `${cardWidthPx}px`,
          height: `${cardHeightPx}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          flexShrink: 0,
        }}
        className="pointer-events-none select-none transition-transform duration-150 ease-out shadow-xs"
      >
        <VisitingCardRenderer
          card={cardData}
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

export const TemplateSelector: React.FC<TemplateSelectorProps> = ({
  currentTemplateId,
  currentCard,
  qrDataUrl,
  onSelectTemplate,
  customTemplates = [],
  onOpenHtmlBuilder,
  onDeleteCustomTemplate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<CardTemplateCategory>('All');
  const [previewSide, setPreviewSide] = useState<CardSide>('front');
  const [useCustomData, setUseCustomData] = useState<boolean>(() => Boolean(currentCard));

  const hasCustomCard = Boolean(currentCard);
  const prevHasCustomCardRef = useRef(hasCustomCard);

  // When custom card data becomes available, default to previewing with custom data
  useEffect(() => {
    if (!prevHasCustomCardRef.current && hasCustomCard) {
      setUseCustomData(true);
    }
    prevHasCustomCardRef.current = hasCustomCard;
  }, [hasCustomCard]);

  // Determine active base data: user's custom details or starter defaults
  const activeBaseData: VisitingCardData =
    useCustomData && currentCard ? currentCard : DEFAULT_CARD_DATA;

  // Memoize preview cards for all built-in and custom templates
  const previewCards = useMemo(() => {
    const map = new Map<string, VisitingCardData>();
    for (const tpl of CARD_TEMPLATES) {
      map.set(tpl.id, buildTemplatePreviewCard(tpl, activeBaseData));
    }
    for (const customTpl of customTemplates) {
      map.set(
        customTpl.id,
        buildTemplatePreviewCard(customTemplateToConfig(customTpl), activeBaseData)
      );
    }
    return map;
  }, [activeBaseData, customTemplates]);

  const showCustomTemplates =
    selectedCategory === 'All' || selectedCategory === 'Custom';

  const visibleCustomTemplates = showCustomTemplates ? customTemplates : [];

  const filteredTemplates =
    selectedCategory === 'Custom'
      ? []
      : CARD_TEMPLATES.filter((tpl) => {
          if (selectedCategory === 'All') return true;
          if (selectedCategory === 'Popular') {
            return (
              tpl.category === 'Popular' ||
              tpl.badge === 'Popular' ||
              tpl.badge === 'Networking'
            );
          }
          return tpl.category === selectedCategory;
        });

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Category Pills & Gallery Controls Header */}
      <div className="flex flex-col gap-2">
        {/* Category Pills + Create HTML Template CTA */}
        <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar min-w-0">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? 'bg-[#1F4D3A] text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {cat}
                {cat === 'Custom' && customTemplates.length > 0
                  ? ` (${customTemplates.length})`
                  : ''}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onOpenHtmlBuilder?.(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1F4D3A] hover:bg-[#16382A] text-white text-xs font-semibold shadow-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Create HTML Template</span>
          </button>
        </div>

        {/* Gallery Controls Bar: Front/Back toggle & Preview with my details */}
        <div className="flex items-center justify-between gap-3 px-3 py-2 bg-stone-50 border border-stone-200/80 rounded-xl text-xs flex-wrap">
          {/* Front / Back Mini-preview Toggle */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-stone-500">Preview:</span>
            <div className="inline-flex items-center p-0.5 bg-stone-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setPreviewSide('front')}
                className={`px-2.5 py-0.5 text-xs font-medium rounded-md transition-all ${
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
                className={`px-2.5 py-0.5 text-xs font-medium rounded-md transition-all ${
                  previewSide === 'back'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Back
              </button>
            </div>
          </div>

          {/* "Preview with my details" Toggle */}
          <label
            className={`inline-flex items-center gap-2 select-none ${
              currentCard ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
            }`}
            title={
              currentCard
                ? 'Toggle preview between your entered details and sample data'
                : 'Card details not provided - using sample data'
            }
          >
            <span className="text-xs font-medium text-stone-700">
              Preview with my details
            </span>
            <div className="relative inline-flex items-center">
              <input
                type="checkbox"
                checked={useCustomData && !!currentCard}
                disabled={!currentCard}
                onChange={(e) => setUseCustomData(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-8 h-4 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-4 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#1F4D3A]" />
            </div>
          </label>
        </div>
      </div>

      {/* Template Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {visibleCustomTemplates.map((tpl) => {
          const isSelected = tpl.id === currentTemplateId;
          const tplConfig = customTemplateToConfig(tpl);
          const previewCardData =
            previewCards.get(tpl.id) ||
            buildTemplatePreviewCard(tplConfig, activeBaseData);

          return (
            <div
              key={tpl.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectTemplate(tplConfig)}
              onKeyDown={(e) => {
                if (
                  e.target === e.currentTarget &&
                  (e.key === 'Enter' || e.key === ' ')
                ) {
                  e.preventDefault();
                  onSelectTemplate(tplConfig);
                }
              }}
              aria-pressed={isSelected}
              aria-label={`Select ${tpl.name} custom template`}
              className={`relative flex flex-col p-2.5 sm:p-3 rounded-2xl cursor-pointer border text-left group transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] focus-visible:ring-offset-2 ${
                isSelected
                  ? 'border-[#1F4D3A] ring-2 ring-[#1F4D3A]/20 bg-[#F4F9F6] shadow-sm'
                  : 'border-stone-200 bg-white hover:border-stone-300 hover:shadow-md'
              }`}
            >
              {/* Scaled Live Thumbnail Preview Box */}
              <div className="relative w-full aspect-[7/4] overflow-hidden rounded-xl bg-stone-100 border border-stone-200/70 mb-2.5 flex items-center justify-center group-hover:border-stone-300 transition-colors">
                <TemplateThumbnail
                  cardData={previewCardData}
                  side={previewSide}
                  qrDataUrl={qrDataUrl}
                  customTemplate={tpl}
                />

                {/* Custom HTML Badge */}
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-semibold tracking-wider uppercase bg-white/90 text-[#1F4D3A] shadow-2xs backdrop-blur-xs border border-emerald-200/60 pointer-events-none">
                  HTML
                </span>

                {/* Edit & Delete Icon Buttons */}
                <div className="absolute top-1.5 right-1.5 flex items-center gap-1 z-10">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenHtmlBuilder?.(tpl);
                    }}
                    aria-label={`Edit ${tpl.name}`}
                    title="Edit HTML template"
                    className="p-1.5 rounded-lg bg-white/95 hover:bg-white text-stone-700 hover:text-[#1F4D3A] border border-stone-200/80 shadow-xs transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCustomTemplate?.(tpl.id);
                    }}
                    aria-label={`Delete ${tpl.name}`}
                    title="Delete custom template"
                    className="p-1.5 rounded-lg bg-white/95 hover:bg-rose-50 text-stone-700 hover:text-rose-600 border border-stone-200/80 hover:border-rose-200 shadow-xs transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Template Name & Selection Status */}
              <div className="flex items-center justify-between gap-1 w-full">
                <h4 className="font-semibold text-xs text-stone-900 group-hover:text-[#1F4D3A] transition-colors truncate">
                  {tpl.name}
                </h4>
                {isSelected && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#1F4D3A]/10 text-[#1F4D3A] text-[10px] font-medium flex-shrink-0">
                    <Check className="w-3 h-3 stroke-[2.5]" />
                    Active
                  </span>
                )}
              </div>

              {/* Mini Color Swatch Bar & Category Tag */}
              <div className="flex items-center gap-1.5 my-1.5 w-full">
                <span
                  className="w-3 h-3 rounded-full border border-black/10 shadow-2xs flex-shrink-0"
                  style={{ backgroundColor: tpl.defaultBgColor }}
                  title={`Background: ${tpl.defaultBgColor}`}
                />
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/10 shadow-2xs flex-shrink-0"
                  style={{ backgroundColor: tpl.defaultAccent }}
                  title={`Accent: ${tpl.defaultAccent}`}
                />
                <span
                  className="w-2 h-2 rounded-full border border-black/10 shadow-2xs flex-shrink-0"
                  style={{ backgroundColor: tpl.defaultTextPrimary }}
                  title={`Text: ${tpl.defaultTextPrimary}`}
                />
                <span className="text-[10px] text-stone-400 font-medium ml-auto truncate">
                  Custom
                </span>
              </div>

              {/* Description */}
              <p className="text-[10px] text-stone-500 line-clamp-2 leading-snug">
                {tpl.description || 'Custom HTML & CSS card template'}
              </p>
            </div>
          );
        })}

        {filteredTemplates.map((template) => {
          const isSelected = template.id === currentTemplateId;
          const previewCardData =
            previewCards.get(template.id) ||
            buildTemplatePreviewCard(template, activeBaseData);

          return (
            <button
              key={template.id}
              type="button"
              onClick={() => onSelectTemplate(template)}
              aria-pressed={isSelected}
              aria-label={`Select ${template.name} template`}
              className={`relative flex flex-col p-2.5 sm:p-3 rounded-2xl cursor-pointer border text-left group transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] focus-visible:ring-offset-2 ${
                isSelected
                  ? 'border-[#1F4D3A] ring-2 ring-[#1F4D3A]/20 bg-[#F4F9F6] shadow-sm'
                  : 'border-stone-200 bg-white hover:border-stone-300 hover:shadow-md'
              }`}
            >
              {/* Scaled Live Thumbnail Preview Box */}
              <div className="relative w-full aspect-[7/4] overflow-hidden rounded-xl bg-stone-100 border border-stone-200/70 mb-2.5 flex items-center justify-center pointer-events-none group-hover:border-stone-300 transition-colors">
                <TemplateThumbnail
                  cardData={previewCardData}
                  side={previewSide}
                  qrDataUrl={qrDataUrl}
                />

                {/* Badge if available */}
                {template.badge && (
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-semibold tracking-wider uppercase bg-white/90 text-emerald-800 shadow-2xs backdrop-blur-xs border border-emerald-200/60 pointer-events-none">
                    {template.badge}
                  </span>
                )}
              </div>

              {/* Template Name & Selection Status */}
              <div className="flex items-center justify-between gap-1 w-full">
                <h4 className="font-semibold text-xs text-stone-900 group-hover:text-[#1F4D3A] transition-colors truncate">
                  {template.name}
                </h4>
                {isSelected && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#1F4D3A]/10 text-[#1F4D3A] text-[10px] font-medium flex-shrink-0">
                    <Check className="w-3 h-3 stroke-[2.5]" />
                    Active
                  </span>
                )}
              </div>

              {/* Mini Color Swatch Bar & Category Tag */}
              <div className="flex items-center gap-1.5 my-1.5 w-full">
                <span
                  className="w-3 h-3 rounded-full border border-black/10 shadow-2xs flex-shrink-0"
                  style={{ backgroundColor: template.defaultBgColor }}
                  title={`Background: ${template.defaultBgColor}`}
                />
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/10 shadow-2xs flex-shrink-0"
                  style={{ backgroundColor: template.defaultAccent }}
                  title={`Accent: ${template.defaultAccent}`}
                />
                <span
                  className="w-2 h-2 rounded-full border border-black/10 shadow-2xs flex-shrink-0"
                  style={{ backgroundColor: template.defaultTextPrimary }}
                  title={`Text: ${template.defaultTextPrimary}`}
                />
                <span className="text-[10px] text-stone-400 font-medium ml-auto truncate">
                  {template.category}
                </span>
              </div>

              {/* Description */}
              <p className="text-[10px] text-stone-500 line-clamp-2 leading-snug">
                {template.description}
              </p>
            </button>
          );
        })}
      </div>

      {visibleCustomTemplates.length === 0 && filteredTemplates.length === 0 && (
        <div className="text-center py-8 px-4 text-xs text-stone-500 bg-stone-50 rounded-xl border border-dashed border-stone-200 flex flex-col items-center gap-2.5">
          <p>
            {selectedCategory === 'Custom'
              ? 'No custom HTML templates created yet.'
              : 'No templates found in this category.'}
          </p>
          {selectedCategory === 'Custom' && (
            <button
              type="button"
              onClick={() => onOpenHtmlBuilder?.(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1F4D3A] hover:bg-[#16382A] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Create HTML Template</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
