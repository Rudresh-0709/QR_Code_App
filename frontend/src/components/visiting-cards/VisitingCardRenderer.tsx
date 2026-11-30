import React from 'react';
import {
  VisitingCardData,
  VisitingCardDocumentV2,
  CardSide,
  CardElementId,
  ContactFieldKey,
  CustomHtmlTemplate,
} from '../../types/visitingCard';
import { CARD_DIMENSIONS } from '../../utils/cardPresets';
import {
  buildCardCssVariables,
  renderHtmlCardSide,
  sanitizeCardCss,
} from '../../utils/htmlCardTemplate';
import {
  renderModernLuxuryBack,
  renderModernLuxuryFront,
} from './templates/modernLuxury';
import {
  Phone,
  Mail,
  Globe,
  MapPin,
  Github,
  QrCode,
  Linkedin,
  Twitter,
} from 'lucide-react';

export interface VisitingCardRendererProps {
  card: VisitingCardData | VisitingCardDocumentV2;
  side: CardSide;
  qrDataUrl?: string;
  isProofMode?: boolean; // When true, renders bleed & safe margins
  scale?: number;
  className?: string;
  interactive?: boolean;
  selectedElementId?: CardElementId | null;
  onSelectElement?: (id: CardElementId) => void;
  bleedMm?: number;
  customTemplate?: CustomHtmlTemplate | null;
}

const cleanWebsite = (url?: string) => (url ? url.replace(/^https?:\/\//, '').replace(/\/$/, '') : '');
const cleanLinkedin = (li?: string) =>
  li
    ? li
        .replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, '')
        .replace(/^linkedin\.com\/in\//, '')
        .replace(/\/$/, '')
    : '';
const cleanTwitter = (tw?: string) => (tw ? tw.replace(/^https?:\/\/(www\.)?(twitter|x)\.com\//, '') : '');
const cleanGithub = (gh?: string) =>
  gh
    ? gh
        .replace(/^https?:\/\/(www\.)?github\.com\//, '')
        .replace(/^github\.com\//, '')
        .replace(/\/$/, '')
    : '';

const WRAP_TEXT = 'min-w-0 break-words [overflow-wrap:anywhere]';

function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6 && clean.length !== 3) return '#FFFFFF';
  const r = parseInt(clean.length === 3 ? clean[0] + clean[0] : clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.length === 3 ? clean[1] + clean[1] : clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.length === 3 ? clean[2] + clean[2] : clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.45 ? '#0F172A' : '#FFFFFF';
}

function getInitials(name?: string, fallback: string = 'A'): string {
  const words = (name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return fallback;
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function BrandMonogram({
  variant,
  color,
  textColor,
  label,
  sizePx,
}: {
  variant: 'swiss' | 'minimal' | 'tech' | 'duotone' | 'serif' | 'qr' | 'editorial';
  color: string;
  textColor?: string;
  label?: string;
  sizePx: number;
}) {
  const initials = getInitials(label, 'A');
  const boxStyle: React.CSSProperties = {
    width: `${sizePx}px`,
    height: `${sizePx}px`,
  };

  if (variant === 'serif') {
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        style={{ ...boxStyle, color }}
        className="shrink-0"
      >
        <path d="M16 2.5 29.5 16 16 29.5 2.5 16Z" stroke="currentColor" strokeWidth="1.1" />
        <path d="M16 6.5 25.5 16 16 25.5 6.5 16Z" stroke="currentColor" strokeWidth="0.7" opacity="0.55" />
        <text
          x="16"
          y="19"
          textAnchor="middle"
          fill="currentColor"
          fontSize="9"
          fontWeight="600"
          letterSpacing="0.06em"
        >
          {initials[0]}
        </text>
      </svg>
    );
  }

  if (variant === 'minimal') {
    return (
      <svg
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        style={{ ...boxStyle, color }}
        className="shrink-0"
      >
        <rect x="1.5" y="1.5" width="25" height="25" rx="4" stroke="currentColor" strokeWidth="1.25" />
        <circle cx="14" cy="14" r="4.5" fill="currentColor" />
      </svg>
    );
  }

  if (variant === 'tech') {
    return (
      <span
        aria-hidden="true"
        className="inline-flex items-center justify-center rounded-full shrink-0"
        style={{
          width: `${Math.max(7, Math.round(sizePx * 0.45))}px`,
          height: `${Math.max(7, Math.round(sizePx * 0.45))}px`,
          backgroundColor: color,
          boxShadow: `0 0 0 3px ${color}28`,
        }}
      />
    );
  }

  if (variant === 'editorial') {
    return (
      <svg
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        style={{ ...boxStyle, color }}
        className="shrink-0"
      >
        <circle cx="14" cy="14" r="12" stroke="currentColor" strokeWidth="1.2" />
        <path d="M9 19 19 9" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="10.5" cy="10.5" r="1.7" fill="currentColor" />
      </svg>
    );
  }

  if (variant === 'duotone') {
    const fg = textColor || '#FFFFFF';
    return (
      <div
        aria-hidden="true"
        className="flex items-center justify-center rounded-md font-bold shrink-0"
        style={{
          ...boxStyle,
          border: `1px solid ${fg}55`,
          color: fg,
          fontSize: `${Math.max(9, Math.round(sizePx * 0.42))}px`,
          letterSpacing: '0.04em',
        }}
      >
        {initials}
      </div>
    );
  }

  if (variant === 'qr') {
    return (
      <div
        aria-hidden="true"
        className="flex items-center justify-center rounded font-bold shrink-0"
        style={{
          ...boxStyle,
          backgroundColor: `${color}1F`,
          border: `1px solid ${color}55`,
          color,
          fontSize: `${Math.max(9, Math.round(sizePx * 0.42))}px`,
        }}
      >
        {initials[0]}
      </div>
    );
  }

  // Swiss / Executive
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center font-bold shrink-0"
      style={{
        ...boxStyle,
        border: `1px solid ${color}`,
        color,
        fontSize: `${Math.max(9, Math.round(sizePx * 0.42))}px`,
        letterSpacing: '0.06em',
      }}
    >
      {initials}
    </div>
  );
}

export const VisitingCardRenderer: React.FC<VisitingCardRendererProps> = ({
  card,
  side,
  qrDataUrl,
  isProofMode = false,
  scale = 1,
  className = '',
  interactive = false,
  selectedElementId = null,
  onSelectElement,
  bleedMm = 0,
  customTemplate,
}) => {
  const dim = CARD_DIMENSIONS[card.dimensionStandard];
  const isPortrait = card.orientation === 'portrait';

  const elements = (card as Partial<VisitingCardDocumentV2>).elements;
  const visibleContactFields = (card as Partial<VisitingCardDocumentV2>).visibleContactFields;
  const showContact = (field: ContactFieldKey) =>
    !visibleContactFields || visibleContactFields.includes(field);

  const mmToPx = (mm: number) => mm * 3.7795 * scale;
  const ptToPx = (pt: number) => pt * (96 / 72) * scale;
  const safePadPx = mmToPx(4.5);
  const hairlinePx = `${Math.max(0.5, 0.5 * scale)}px`;

  const rawLogoSizeMm = (card as Partial<VisitingCardDocumentV2>).logoSizeMm;
  const logoSizePx =
    typeof rawLogoSizeMm === 'number' && Number.isFinite(rawLogoSizeMm) && rawLogoSizeMm > 0
      ? Math.round(mmToPx(rawLogoSizeMm))
      : undefined;

  // Aspect ratio styling
  const widthMm = isPortrait ? dim.heightMm : dim.widthMm;
  const heightMm = isPortrait ? dim.widthMm : dim.heightMm;

  // Bleed and safe margins
  const bleedPx = mmToPx(bleedMm);
  const safePx = mmToPx(dim.safeMarginMm);
  const outerWidthPx = mmToPx(widthMm + 2 * bleedMm);
  const outerHeightPx = mmToPx(heightMm + 2 * bleedMm);
  const trimWidthPx = mmToPx(widthMm);
  const trimHeightPx = mmToPx(heightMm);

  // Background style computation
  const isBack = side === 'back';
  const bgColor = isBack ? (card.backBackgroundColor || card.backgroundColor) : card.backgroundColor;
  const isGradient = isBack ? (card.backIsGradient ?? card.isGradient) : card.isGradient;
  const gradientAngle = isBack ? (card.backGradientAngle ?? card.gradientAngle) : card.gradientAngle;
  const gradientEnd = isBack ? (card.backGradientEndColor || card.gradientEndColor) : card.gradientEndColor;
  const accentColor = isBack ? (card.backAccentColor || card.accentColor) : card.accentColor;
  const pattern = isBack ? (card.backPatternOverlay || card.patternOverlay) : card.patternOverlay;

  const bgStyle: React.CSSProperties = {
    background: isGradient
      ? `linear-gradient(${gradientAngle}deg, ${bgColor} 0%, ${gradientEnd} 100%)`
      : bgColor,
    fontFamily: card.fontFamilyBody,
    color: card.textColorPrimary,
  };

  // Helper to wrap semantic slots with element overrides and optional interactive selection rings
  const wrapElement = (
    id: CardElementId,
    content: React.ReactNode,
    baseClassName: string = ''
  ): React.ReactNode => {
    if (content === null || content === undefined || content === false) {
      return null;
    }

    const override = elements?.[id];
    if (override?.visible === false) {
      return null;
    }

    const elementStyle: React.CSSProperties = {
      ...(override?.color ? { color: override.color } : {}),
      ...(override?.align ? { textAlign: override.align } : {}),
      ...(override?.fontSizePt
        ? { fontSize: `${override.fontSizePt * (96 / 72) * scale}px` }
        : {}),
      ...(override?.letterSpacing
        ? {
            letterSpacing:
              override.letterSpacing === 'expanded'
                ? '0.08em'
                : override.letterSpacing === 'wide'
                ? '0.04em'
                : 'normal',
          }
        : {}),
      ...(override?.textTransform
        ? { textTransform: override.textTransform }
        : {}),
    };

    if (!interactive) {
      return (
        <div
          className={baseClassName || undefined}
          style={Object.keys(elementStyle).length > 0 ? elementStyle : undefined}
        >
          {content}
        </div>
      );
    }

    const isSelected = selectedElementId === id;
    const ringClasses = isSelected
      ? 'ring-2 ring-emerald-500 ring-offset-1 rounded'
      : 'hover:ring-1 hover:ring-emerald-400/60 rounded cursor-pointer';

    return (
      <div
        role="button"
        tabIndex={0}
        data-element-id={id}
        aria-pressed={isSelected}
        onClick={(e) => {
          e.stopPropagation();
          onSelectElement?.(id);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onSelectElement?.(id);
          }
        }}
        className={`${baseClassName} ${ringClasses} transition-shadow outline-none`.trim()}
        style={Object.keys(elementStyle).length > 0 ? elementStyle : undefined}
      >
        {content}
      </div>
    );
  };

  // Pattern overlay style
  const renderPatternOverlay = () => {
    if (pattern === 'none') return null;
    if (pattern === 'dots') {
      return (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(${accentColor} 1px, transparent 1px)`,
            backgroundSize: '12px 12px',
            opacity: card.patternOpacity || 0.1,
          }}
        />
      );
    }
    if (pattern === 'grid') {
      return (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(to right, ${accentColor} 1px, transparent 1px), linear-gradient(to bottom, ${accentColor} 1px, transparent 1px)`,
            backgroundSize: '16px 16px',
            opacity: card.patternOpacity || 0.08,
          }}
        />
      );
    }
    if (pattern === 'stripes') {
      return (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `repeating-linear-gradient(45deg, ${accentColor}, ${accentColor} 1px, transparent 0, transparent 12px)`,
            opacity: card.patternOpacity || 0.06,
          }}
        />
      );
    }
    return null;
  };

  // Brand / Logo rendering helper
  const hasLogoImage = Boolean(card.logoUrl && card.logoUrl.trim() !== '');
  const renderLogo = (
    classNameStr: string,
    fallback: React.ReactNode = null,
    altText: string = card.companyName || 'Logo'
  ) => {
    if (hasLogoImage) {
      const cleanedClassName = logoSizePx
        ? classNameStr
            .replace(/\b(?:max-h-\S+|max-w-\S+|h-full|w-full)\b/g, '')
            .replace(/\s+/g, ' ')
            .trim()
        : classNameStr;
      return (
        <img
          src={card.logoUrl}
          alt={altText}
          crossOrigin="anonymous"
          className={`object-contain ${cleanedClassName}`.trim()}
          style={
            logoSizePx
              ? { width: `${logoSizePx}px`, height: `${logoSizePx}px` }
              : undefined
          }
        />
      );
    }
    return fallback;
  };

  // Render QR Code Element
  const renderQRCode = (sizePx: number = 76) => {
    return (
      <div data-card-qr className="flex flex-col items-center justify-center">
        <div
          className="bg-white p-1.5 rounded-lg shadow-sm flex items-center justify-center border border-black/10 overflow-hidden"
          style={{ width: `${sizePx}px`, height: `${sizePx}px` }}
        >
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR Code"
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-slate-800 p-1">
              <QrCode className="w-7 h-7 opacity-60" />
              <span
                className="font-mono tracking-tight mt-0.5 leading-tight"
                style={{ fontSize: `${ptToPx(7.5)}px` }}
              >
                SCAN ME
              </span>
            </div>
          )}
        </div>
        {card.qrCtaText && (
          <span
            className={`font-medium tracking-tight mt-1 text-center max-w-full ${WRAP_TEXT}`}
            style={{
              color: card.textColorSecondary,
              fontSize: `${ptToPx(8)}px`,
              lineHeight: `${ptToPx(10)}px`,
              overflowWrap: 'anywhere',
            }}
          >
            {card.qrCtaText}
          </span>
        )}
      </div>
    );
  };
  const qrSizePx = Math.round(mmToPx(card.qrSizeMm));
  const inlineQrSizePx = Math.min(qrSizePx, Math.round(mmToPx(isPortrait ? 16 : 18)));
  const splitQrSizePx = Math.min(qrSizePx, Math.round(mmToPx(22)));

  const isCustomTemplate = Boolean(customTemplate && customTemplate.id === card.templateId);
  const hasFrontCornerQr = !isCustomTemplate && card.qrPlacement === 'front_corner';
  const hasFrontInlineQr = !isCustomTemplate && card.qrPlacement === 'front_inline';
  const hasBackQr = card.qrPlacement === 'back_hero' || card.qrPlacement === 'back_split';
  const cornerQrReservePx = hasFrontCornerQr ? qrSizePx + mmToPx(4) : 0;

  // Shared typography & contact builders
  const getFullNameStyle = (
    basePt: number,
    defaultTracking: string = 'normal'
  ): React.CSSProperties => ({
    fontFamily: card.fontFamilyHeading,
    fontSize: elements?.fullName?.fontSizePt
      ? 'inherit'
      : `${ptToPx(basePt * card.fontScale)}px`,
    lineHeight: 1.15,
    color: elements?.fullName?.color ? 'inherit' : card.textColorPrimary,
    letterSpacing: elements?.fullName?.letterSpacing
      ? 'inherit'
      : card.letterSpacing === 'expanded'
      ? '0.08em'
      : card.letterSpacing === 'wide'
      ? '0.04em'
      : defaultTracking,
    textTransform: elements?.fullName?.textTransform ? 'inherit' : card.textTransform,
  });

  const getContactItems = (fields: ContactFieldKey[]) => {
    const entries: Array<{ key: ContactFieldKey; value: string; icon: React.ReactNode }> = [];
    const iconSize = Math.max(9, Math.round(ptToPx(7.5)));
    const iconStyle: React.CSSProperties = {
      width: `${iconSize}px`,
      height: `${iconSize}px`,
      color: elements?.contacts?.color || accentColor,
    };

    for (const field of fields) {
      if (!showContact(field)) continue;
      if (field === 'phone' && card.phone?.trim()) {
        entries.push({ key: 'phone', value: card.phone, icon: <Phone className="shrink-0" style={iconStyle} /> });
      } else if (field === 'email' && card.email?.trim()) {
        entries.push({ key: 'email', value: card.email, icon: <Mail className="shrink-0" style={iconStyle} /> });
      } else if (field === 'website' && card.website?.trim()) {
        entries.push({ key: 'website', value: cleanWebsite(card.website), icon: <Globe className="shrink-0" style={iconStyle} /> });
      } else if (field === 'address' && card.address?.trim()) {
        entries.push({ key: 'address', value: card.address, icon: <MapPin className="shrink-0" style={iconStyle} /> });
      } else if (field === 'linkedin' && card.linkedin?.trim()) {
        entries.push({ key: 'linkedin', value: `in/${cleanLinkedin(card.linkedin)}`, icon: <Linkedin className="shrink-0" style={iconStyle} /> });
      } else if (field === 'github' && card.github?.trim()) {
        entries.push({ key: 'github', value: cleanGithub(card.github), icon: <Github className="shrink-0" style={iconStyle} /> });
      } else if (field === 'twitter' && card.twitter?.trim()) {
        entries.push({ key: 'twitter', value: cleanTwitter(card.twitter), icon: <Twitter className="shrink-0" style={iconStyle} /> });
      }
    }
    return entries;
  };

  const renderContactsBlock = (opts: {
    fields: ContactFieldKey[];
    layout: 'grid-2' | 'stack' | 'inline-dots';
    variant?: 'icons' | 'mono' | 'plain';
    fontSizePt?: number;
    textColor?: string;
    centered?: boolean;
  }) => {
    const items = getContactItems(opts.fields);
    if (items.length === 0) return null;
    const fontSizePx = ptToPx(opts.fontSizePt ?? 8);
    const resolvedColor = elements?.contacts?.color ? 'inherit' : opts.textColor || card.textColorSecondary;

    if (opts.layout === 'inline-dots') {
      return wrapElement(
        'contacts',
        <div
          className={`flex flex-wrap items-center ${opts.centered ? 'justify-center' : ''} gap-x-2 gap-y-0.5 min-w-0`}
          style={{
            color: resolvedColor,
            fontSize: elements?.contacts?.fontSizePt ? 'inherit' : `${fontSizePx}px`,
            lineHeight: 1.3,
          }}
        >
          {items.map((item, idx) => (
            <React.Fragment key={item.key}>
              {idx > 0 && <span aria-hidden="true" style={{ opacity: 0.45 }}>·</span>}
              <span className={WRAP_TEXT} style={{ overflowWrap: 'anywhere' }}>
                {item.value}
              </span>
            </React.Fragment>
          ))}
        </div>,
        'min-w-0'
      );
    }

    const containerClass =
      opts.layout === 'grid-2'
        ? 'grid grid-cols-2 gap-x-3 gap-y-1 min-w-0'
        : 'flex flex-col gap-1 min-w-0';

    return wrapElement(
      'contacts',
      <div
        className={containerClass}
        style={{
          color: resolvedColor,
          fontSize: elements?.contacts?.fontSizePt ? 'inherit' : `${fontSizePx}px`,
          lineHeight: 1.3,
        }}
      >
        {items.map((item) => (
          <div key={item.key} className="flex items-center gap-1.5 min-w-0">
            {opts.variant === 'mono' ? (
              item.key === 'phone' || item.key === 'email' ? (
                <span
                  aria-hidden="true"
                  className="font-mono shrink-0"
                  style={{ color: elements?.contacts?.color || accentColor }}
                >
                  &gt;
                </span>
              ) : (
                item.icon
              )
            ) : opts.variant === 'plain' ? null : (
              item.icon
            )}
            <span className={WRAP_TEXT} style={{ overflowWrap: 'anywhere' }}>
              {item.value}
            </span>
          </div>
        ))}
      </div>,
      'min-w-0'
    );
  };

  const getBackContactLine = (preferGithub: boolean = false): string => {
    const parts: string[] = [];
    if (preferGithub && showContact('github') && card.github?.trim()) {
      parts.push(cleanGithub(card.github));
    }
    if (showContact('website') && card.website?.trim()) {
      parts.push(cleanWebsite(card.website));
    }
    if (showContact('email') && card.email?.trim()) {
      parts.push(card.email);
    }
    if (parts.length === 0 && showContact('phone') && card.phone?.trim()) {
      parts.push(card.phone);
    }
    return parts.slice(0, 2).join('  ·  ');
  };

  // --------------------------------------------------------------------------
  // TEMPLATE FRONT RENDERING (7 Built-in Archetypes + modern-luxury delegation)
  // --------------------------------------------------------------------------
  const renderFrontSide = () => {
    if (card.templateId === 'modern-luxury') {
      return renderModernLuxuryFront({
        card,
        isPortrait,
        accentColor,
        qrSizePx,
        wrapElement,
        showContact,
        renderLogo,
        renderQRCode,
      });
    }

    const monogramPx = Math.round(mmToPx(5.5));
    const logoMaxStyle: React.CSSProperties = logoSizePx
      ? {}
      : { maxHeight: `${mmToPx(6)}px`, maxWidth: `${mmToPx(18)}px` };

    switch (card.templateId) {
      // 1. SWISS GRID (executive)
      case 'executive': {
        return (
          <div
            className="relative w-full h-full flex flex-col justify-between z-10 overflow-hidden box-border"
            style={{ padding: `${safePadPx}px` }}
          >
            {/* Top Row: Company + Logo left, subtle accent tag/rule right */}
            <div
              className="flex items-start justify-between gap-2 min-w-0"
              style={hasFrontCornerQr ? { paddingRight: `${cornerQrReservePx}px` } : undefined}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {wrapElement(
                  'logo',
                  <div className="flex items-center shrink-0" style={logoMaxStyle}>
                    {renderLogo(
                      'max-h-5 max-w-[68px]',
                      <BrandMonogram
                        variant="swiss"
                        color={accentColor}
                        label={card.companyName}
                        sizePx={monogramPx}
                      />
                    )}
                  </div>,
                  'flex items-center shrink-0'
                )}
                {wrapElement(
                  'company',
                  <div
                    className={`${WRAP_TEXT} font-bold uppercase`}
                    style={{
                      color: elements?.company?.color ? 'inherit' : card.textColorPrimary,
                      fontSize: elements?.company?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                      letterSpacing: '0.12em',
                      lineHeight: 1.2,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {card.companyName || 'APEX CORP'}
                  </div>,
                  'min-w-0'
                )}
              </div>

              {!isPortrait && !hasFrontCornerQr && (
                <div className="flex items-center gap-2 shrink-0 max-w-[42%] justify-end">
                  {card.tagline &&
                    wrapElement(
                      'tagline',
                      <div
                        className={`${WRAP_TEXT} text-right uppercase`}
                        style={{
                          color: elements?.tagline?.color ? 'inherit' : card.textColorSecondary,
                          fontSize: elements?.tagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                          letterSpacing: '0.08em',
                          lineHeight: 1.2,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.tagline}
                      </div>,
                      'min-w-0'
                    )}
                  <span
                    aria-hidden="true"
                    className="shrink-0"
                    style={{
                      width: `${mmToPx(4)}px`,
                      height: `${mmToPx(0.8)}px`,
                      backgroundColor: accentColor,
                    }}
                  />
                </div>
              )}
            </div>

            {isPortrait && card.tagline && (
              <div
                className="min-w-0"
                style={hasFrontCornerQr ? { paddingRight: `${cornerQrReservePx}px` } : undefined}
              >
                {wrapElement(
                  'tagline',
                  <div
                    className={`${WRAP_TEXT} uppercase`}
                    style={{
                      color: elements?.tagline?.color ? 'inherit' : card.textColorSecondary,
                      fontSize: elements?.tagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                      letterSpacing: '0.08em',
                      lineHeight: 1.25,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {card.tagline}
                  </div>,
                  'min-w-0'
                )}
              </div>
            )}

            {/* 0.5px Swiss Hairline Rule with Accent Segment */}
            <div
              className="relative w-full shrink-0"
              style={{ height: hairlinePx, backgroundColor: `${card.textColorSecondary}35` }}
            >
              <div
                aria-hidden="true"
                className="absolute left-0 top-0 bottom-0"
                style={{ width: `${mmToPx(14)}px`, backgroundColor: accentColor }}
              />
            </div>

            {/* Flush-left Identity + optional Inline QR */}
            <div className="flex items-center justify-between gap-3 my-auto min-w-0">
              <div
                className="min-w-0 flex-1"
                style={
                  hasFrontCornerQr && isPortrait
                    ? { paddingRight: `${cornerQrReservePx}px` }
                    : undefined
                }
              >
                {wrapElement(
                  'fullName',
                  <h1 className={`${WRAP_TEXT} font-bold`} style={getFullNameStyle(12.5, '-0.01em')}>
                    {card.fullName || 'Alexander Vance'}
                  </h1>,
                  'min-w-0'
                )}
                <div
                  className="mt-1 flex items-center gap-1.5 flex-wrap min-w-0"
                  style={{ color: card.textColorSecondary }}
                >
                  {wrapElement(
                    'jobTitle',
                    <span
                      className={`${WRAP_TEXT} font-medium uppercase`}
                      style={{
                        color: elements?.jobTitle?.color ? 'inherit' : accentColor,
                        fontSize: elements?.jobTitle?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                        letterSpacing: '0.1em',
                        lineHeight: 1.25,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.jobTitle || 'Chief Executive Officer'}
                    </span>,
                    'min-w-0'
                  )}
                  {card.department && (
                    <>
                      <span aria-hidden="true" style={{ fontSize: `${ptToPx(8)}px`, opacity: 0.45 }}>
                        /
                      </span>
                      {wrapElement(
                        'department',
                        <span
                          className={WRAP_TEXT}
                          style={{
                            fontSize: elements?.department?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                            letterSpacing: '0.04em',
                            lineHeight: 1.25,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {card.department}
                        </span>,
                        'min-w-0'
                      )}
                    </>
                  )}
                </div>
              </div>

              {hasFrontInlineQr && (
                <div className="shrink-0">{wrapElement('qr', renderQRCode(inlineQrSizePx))}</div>
              )}
            </div>

            {/* 0.5px Hairline Divider */}
            <div
              className="w-full shrink-0"
              style={{ height: hairlinePx, backgroundColor: `${card.textColorSecondary}28` }}
            />

            {/* Bottom: Clean 2-column Contact Block */}
            {renderContactsBlock({
              fields: ['phone', 'email', 'website', 'address', 'linkedin', 'twitter'],
              layout: isPortrait ? 'stack' : 'grid-2',
              variant: 'icons',
              fontSizePt: 8,
            })}
          </div>
        );
      }

      // 2. MOO MINIMALIST (minimalist)
      case 'minimalist': {
        return (
          <div
            className="relative w-full h-full flex flex-col justify-between z-10 overflow-hidden box-border"
            style={{ padding: `${safePadPx}px` }}
          >
            {/* Top-left: Solitary Logo/Monogram + restrained Company */}
            <div
              className="flex items-start justify-between gap-2 min-w-0"
              style={hasFrontCornerQr ? { paddingRight: `${cornerQrReservePx}px` } : undefined}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {wrapElement(
                  'logo',
                  <div className="flex items-center shrink-0" style={logoMaxStyle}>
                    {renderLogo(
                      'max-h-5 max-w-[64px]',
                      <BrandMonogram
                        variant="minimal"
                        color={accentColor}
                        label={card.companyName}
                        sizePx={monogramPx}
                      />
                    )}
                  </div>,
                  'flex items-center shrink-0'
                )}
                <div className="min-w-0">
                  {wrapElement(
                    'company',
                    <div
                      className={`${WRAP_TEXT} font-semibold uppercase`}
                      style={{
                        color: elements?.company?.color ? 'inherit' : card.textColorPrimary,
                        fontSize: elements?.company?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                        letterSpacing: '0.14em',
                        lineHeight: 1.2,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.companyName || 'STUDIO'}
                    </div>,
                    'min-w-0'
                  )}
                  {card.tagline &&
                    wrapElement(
                      'tagline',
                      <div
                        className={`${WRAP_TEXT} mt-0.5`}
                        style={{
                          color: elements?.tagline?.color ? 'inherit' : card.textColorSecondary,
                          fontSize: elements?.tagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                          letterSpacing: '0.04em',
                          lineHeight: 1.2,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.tagline}
                      </div>,
                      'min-w-0'
                    )}
                </div>
              </div>

              {hasFrontInlineQr && (
                <div className="shrink-0">{wrapElement('qr', renderQRCode(inlineQrSizePx))}</div>
              )}
            </div>

            {/* Bottom: Anchored bottom-left Name + tracked uppercase Title, paired with quiet contacts */}
            <div
              className={`flex ${
                isPortrait
                  ? 'flex-col gap-3'
                  : hasFrontCornerQr
                  ? 'flex-col gap-2'
                  : 'items-end justify-between gap-4'
              } min-w-0`}
              style={
                !isPortrait && hasFrontCornerQr
                  ? { paddingRight: `${cornerQrReservePx}px` }
                  : undefined
              }
            >
              <div className="min-w-0 flex-1">
                {wrapElement(
                  'fullName',
                  <h1 className={`${WRAP_TEXT} font-semibold`} style={getFullNameStyle(12, '-0.015em')}>
                    {card.fullName || 'Full Name'}
                  </h1>,
                  'min-w-0'
                )}
                <div
                  className="mt-1 flex items-center gap-1.5 flex-wrap min-w-0"
                  style={{ color: card.textColorSecondary }}
                >
                  {wrapElement(
                    'jobTitle',
                    <span
                      className={`${WRAP_TEXT} uppercase font-medium`}
                      style={{
                        color: elements?.jobTitle?.color ? 'inherit' : accentColor,
                        fontSize: elements?.jobTitle?.fontSizePt ? 'inherit' : `${ptToPx(7.8)}px`,
                        letterSpacing: '0.13em',
                        lineHeight: 1.25,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.jobTitle || 'Job Title / Role'}
                    </span>,
                    'min-w-0'
                  )}
                  {card.department && (
                    <>
                      <span aria-hidden="true" style={{ fontSize: `${ptToPx(7.8)}px`, opacity: 0.45 }}>
                        ·
                      </span>
                      {wrapElement(
                        'department',
                        <span
                          className={WRAP_TEXT}
                          style={{
                            fontSize: elements?.department?.fontSizePt ? 'inherit' : `${ptToPx(7.8)}px`,
                            lineHeight: 1.25,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {card.department}
                        </span>,
                        'min-w-0'
                      )}
                    </>
                  )}
                </div>
              </div>

              <div
                className={
                  isPortrait || hasFrontCornerQr
                    ? 'pt-2 min-w-0'
                    : 'max-w-[48%] pl-3 min-w-0'
                }
                style={{
                  borderTop: isPortrait || hasFrontCornerQr ? `${hairlinePx} solid ${card.textColorSecondary}28` : undefined,
                  borderLeft: !isPortrait && !hasFrontCornerQr ? `${hairlinePx} solid ${card.textColorSecondary}28` : undefined,
                }}
              >
                {renderContactsBlock({
                  fields: ['email', 'phone', 'website', 'linkedin'],
                  layout: hasFrontCornerQr && !isPortrait ? 'grid-2' : 'stack',
                  variant: 'plain',
                  fontSizePt: 8,
                })}
              </div>
            </div>
          </div>
        );
      }

      // 3. DEVELOPER DARK (tech-slate)
      case 'tech-slate': {
        return (
          <div
            className="relative w-full h-full flex flex-col justify-between z-10 overflow-hidden box-border"
            style={{ padding: `${safePadPx}px` }}
          >
            {/* Top: Subtle Monospace / Pill Company Badge + Tag */}
            <div
              className="flex items-center justify-between gap-2 min-w-0"
              style={hasFrontCornerQr ? { paddingRight: `${cornerQrReservePx}px` } : undefined}
            >
              <div
                className="inline-flex items-center gap-2 rounded-full px-2.5 py-1 min-w-0 max-w-full"
                style={{
                  backgroundColor: `${accentColor}16`,
                  border: `${hairlinePx} solid ${accentColor}48`,
                }}
              >
                {wrapElement(
                  'logo',
                  <div className="flex items-center shrink-0" style={logoMaxStyle}>
                    {renderLogo(
                      'max-h-4 max-w-[54px]',
                      <BrandMonogram
                        variant="tech"
                        color={accentColor}
                        label={card.companyName}
                        sizePx={monogramPx}
                      />
                    )}
                  </div>,
                  'flex items-center shrink-0'
                )}
                {wrapElement(
                  'company',
                  <span
                    className={`${WRAP_TEXT} font-mono font-bold uppercase`}
                    style={{
                      color: elements?.company?.color ? 'inherit' : accentColor,
                      fontSize: elements?.company?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                      letterSpacing: '0.09em',
                      lineHeight: 1.2,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {card.companyName || 'CORE_SYSTEMS'}
                  </span>,
                  'min-w-0'
                )}
              </div>

              {!isPortrait && !hasFrontCornerQr && card.tagline && (
                <div className="min-w-0 max-w-[42%]">
                  {wrapElement(
                    'tagline',
                    <div
                      className={`${WRAP_TEXT} font-mono text-right`}
                      style={{
                        color: elements?.tagline?.color ? 'inherit' : card.textColorSecondary,
                        fontSize: elements?.tagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                        lineHeight: 1.25,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.tagline}
                    </div>,
                    'min-w-0'
                  )}
                </div>
              )}
            </div>

            {isPortrait && card.tagline && (
              <div
                className="min-w-0"
                style={hasFrontCornerQr ? { paddingRight: `${cornerQrReservePx}px` } : undefined}
              >
                {wrapElement(
                  'tagline',
                  <div
                    className={`${WRAP_TEXT} font-mono`}
                    style={{
                      color: elements?.tagline?.color ? 'inherit' : card.textColorSecondary,
                      fontSize: elements?.tagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                      lineHeight: 1.25,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {card.tagline}
                  </div>,
                  'min-w-0'
                )}
              </div>
            )}

            {/* Middle: Bold Name + Monospace Role */}
            <div className="flex items-center justify-between gap-3 my-auto min-w-0">
              <div
                className="min-w-0 flex-1"
                style={
                  hasFrontCornerQr && isPortrait
                    ? { paddingRight: `${cornerQrReservePx}px` }
                    : undefined
                }
              >
                {wrapElement(
                  'fullName',
                  <h1 className={`${WRAP_TEXT} font-bold`} style={getFullNameStyle(12.5, '-0.02em')}>
                    {card.fullName || 'Alex Vance'}
                  </h1>,
                  'min-w-0'
                )}
                <div className="mt-1 flex items-center gap-1.5 flex-wrap min-w-0">
                  {wrapElement(
                    'jobTitle',
                    <span
                      className={`${WRAP_TEXT} font-mono uppercase`}
                      style={{
                        color: elements?.jobTitle?.color ? 'inherit' : accentColor,
                        fontSize: elements?.jobTitle?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                        letterSpacing: '0.09em',
                        lineHeight: 1.25,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.jobTitle || 'SOFTWARE ARCHITECT'}
                    </span>,
                    'min-w-0'
                  )}
                  {card.department &&
                    wrapElement(
                      'department',
                      <span
                        className={`${WRAP_TEXT} font-mono`}
                        style={{
                          color: card.textColorSecondary,
                          fontSize: elements?.department?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                          lineHeight: 1.25,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        // {card.department}
                      </span>,
                      'min-w-0'
                    )}
                </div>
              </div>

              {hasFrontInlineQr && (
                <div className="shrink-0">{wrapElement('qr', renderQRCode(inlineQrSizePx))}</div>
              )}
            </div>

            {/* Bottom: 0.5px Divider + 2-column Contact Grid with Icons */}
            <div
              className="pt-2 min-w-0"
              style={{ borderTop: `${hairlinePx} solid ${accentColor}30` }}
            >
              {renderContactsBlock({
                fields: ['phone', 'email', 'github', 'website', 'linkedin', 'twitter'],
                layout: isPortrait ? 'stack' : 'grid-2',
                variant: 'mono',
                fontSizePt: 8,
              })}
            </div>
          </div>
        );
      }

      // 4. COLOR-BLOCK STUDIO (duotone)
      case 'duotone': {
        const blockTextColor = getContrastTextColor(accentColor);
        return (
          <div
            className={`relative w-full h-full flex ${
              isPortrait ? 'flex-col' : 'flex-row'
            } z-10 overflow-hidden`}
          >
            {/* 36% Bold Accent Color Block (left in landscape, top in portrait) */}
            <div
              className="flex flex-col justify-between shrink-0 box-border min-w-0"
              style={{
                backgroundColor: accentColor,
                color: blockTextColor,
                ...(isPortrait
                  ? {
                      width: '100%',
                      height: '36%',
                      padding: `${safePadPx}px ${safePadPx}px ${mmToPx(3.5)}px ${safePadPx}px`,
                    }
                  : {
                      width: '36%',
                      height: '100%',
                      padding: `${safePadPx}px ${mmToPx(3.5)}px ${safePadPx}px ${safePadPx}px`,
                    }),
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                {wrapElement(
                  'logo',
                  <div className="flex items-center shrink-0" style={logoMaxStyle}>
                    {renderLogo(
                      'max-h-6 max-w-[56px]',
                      <BrandMonogram
                        variant="duotone"
                        color={accentColor}
                        textColor={blockTextColor}
                        label={card.companyName}
                        sizePx={monogramPx}
                      />
                    )}
                  </div>,
                  'flex items-center shrink-0'
                )}
              </div>

              <div className="min-w-0 mt-auto">
                {wrapElement(
                  'company',
                  <div
                    className={`${WRAP_TEXT} font-bold uppercase`}
                    style={{
                      color: elements?.company?.color ? 'inherit' : blockTextColor,
                      fontSize: elements?.company?.fontSizePt ? 'inherit' : `${ptToPx(8.5)}px`,
                      letterSpacing: '0.1em',
                      lineHeight: 1.2,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {card.companyName || 'STUDIO'}
                  </div>,
                  'min-w-0'
                )}
                {card.tagline &&
                  wrapElement(
                    'tagline',
                    <div
                      className={`${WRAP_TEXT} mt-1`}
                      style={{
                        color: elements?.tagline?.color ? 'inherit' : blockTextColor,
                        opacity: 0.85,
                        fontSize: elements?.tagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                        lineHeight: 1.25,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.tagline}
                    </div>,
                    'min-w-0'
                  )}
              </div>
            </div>

            {/* 64% Clean Background Panel for Name, Title, and Stacked Contacts */}
            <div
              className="flex-1 flex flex-col justify-between min-w-0 min-h-0 box-border overflow-hidden"
              style={{
                padding: isPortrait
                  ? `${mmToPx(3.5)}px ${safePadPx}px ${safePadPx}px ${safePadPx}px`
                  : `${safePadPx}px ${safePadPx}px ${safePadPx}px ${mmToPx(4)}px`,
              }}
            >
              <div
                className="flex items-start justify-between gap-2 min-w-0"
                style={
                  hasFrontCornerQr && !isPortrait
                    ? { paddingRight: `${cornerQrReservePx}px` }
                    : undefined
                }
              >
                <div className="min-w-0 flex-1">
                  {wrapElement(
                    'fullName',
                    <h1 className={`${WRAP_TEXT} font-bold`} style={getFullNameStyle(12, '-0.015em')}>
                      {card.fullName || 'Creative Name'}
                    </h1>,
                    'min-w-0'
                  )}
                  <div className="mt-1 flex items-center gap-1.5 flex-wrap min-w-0">
                    {wrapElement(
                      'jobTitle',
                      <span
                        className={`${WRAP_TEXT} font-semibold uppercase`}
                        style={{
                          color: elements?.jobTitle?.color ? 'inherit' : accentColor,
                          fontSize: elements?.jobTitle?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                          letterSpacing: '0.09em',
                          lineHeight: 1.25,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.jobTitle || 'Art Director'}
                      </span>,
                      'min-w-0'
                    )}
                    {card.department && (
                      <>
                        <span aria-hidden="true" style={{ fontSize: `${ptToPx(8)}px`, opacity: 0.45 }}>
                          ·
                        </span>
                        {wrapElement(
                          'department',
                          <span
                            className={WRAP_TEXT}
                            style={{
                              color: card.textColorSecondary,
                              fontSize: elements?.department?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                              lineHeight: 1.25,
                              overflowWrap: 'anywhere',
                            }}
                          >
                            {card.department}
                          </span>,
                          'min-w-0'
                        )}
                      </>
                    )}
                  </div>
                </div>

                {hasFrontInlineQr && (
                  <div className="shrink-0">{wrapElement('qr', renderQRCode(inlineQrSizePx))}</div>
                )}
              </div>

              <div
                className="w-full shrink-0 my-1.5"
                style={{ height: hairlinePx, backgroundColor: `${card.textColorSecondary}25` }}
              />

              {renderContactsBlock({
                fields: ['phone', 'email', 'website', 'linkedin', 'twitter'],
                layout: 'stack',
                variant: 'icons',
                fontSizePt: 8,
              })}
            </div>
          </div>
        );
      }

      // 5. EDITORIAL SERIF LUXE (luxury-serif)
      case 'luxury-serif': {
        const insetFramePx = mmToPx(3.5);
        const innerPadPx = mmToPx(5);
        return (
          <div
            className="relative w-full h-full flex flex-col justify-between items-center text-center z-10 overflow-hidden box-border"
            style={{ padding: `${innerPadPx}px` }}
          >
            {/* Delicate 0.5px inset hairline frame 3.5mm from trim */}
            <div
              aria-hidden="true"
              className="absolute pointer-events-none"
              style={{
                inset: `${insetFramePx}px`,
                border: `${hairlinePx} solid ${accentColor}70`,
              }}
            />

            {/* Top Brand Crest */}
            <div
              className="relative z-10 flex flex-col items-center min-w-0 w-full"
              style={hasFrontCornerQr ? { paddingRight: `${cornerQrReservePx}px` } : undefined}
            >
              {wrapElement(
                'logo',
                <div className="mb-1 flex items-center justify-center" style={logoMaxStyle}>
                  {renderLogo(
                    'max-h-5 max-w-[68px]',
                    <BrandMonogram
                      variant="serif"
                      color={accentColor}
                      label={card.companyName}
                      sizePx={monogramPx}
                    />
                  )}
                </div>,
                'flex items-center justify-center'
              )}
              {wrapElement(
                'company',
                <div
                  className={`${WRAP_TEXT} uppercase font-medium`}
                  style={{
                    color: elements?.company?.color ? 'inherit' : accentColor,
                    fontSize: elements?.company?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                    letterSpacing: '0.2em',
                    lineHeight: 1.2,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {card.companyName || 'MAISON & CO'}
                </div>,
                'min-w-0 max-w-full'
              )}
              {card.tagline &&
                wrapElement(
                  'tagline',
                  <div
                    className={`${WRAP_TEXT} mt-0.5 uppercase`}
                    style={{
                      color: elements?.tagline?.color ? 'inherit' : card.textColorSecondary,
                      fontSize: elements?.tagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                      letterSpacing: '0.12em',
                      lineHeight: 1.2,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {card.tagline}
                  </div>,
                  'min-w-0 max-w-full'
                )}
            </div>

            {/* Center: Refined Serif Name + Wide-tracked Micro Sans-Serif Title + Thin Accent Rule */}
            <div className="relative z-10 flex flex-col items-center my-auto min-w-0 w-full">
              {wrapElement(
                'fullName',
                <h1 className={`${WRAP_TEXT} font-medium`} style={getFullNameStyle(12.5, '0.02em')}>
                  {card.fullName || 'Eleanor Vance'}
                </h1>,
                'min-w-0 max-w-full'
              )}
              <div
                className="mt-1 flex items-center justify-center gap-1.5 flex-wrap min-w-0"
                style={{ color: card.textColorSecondary, fontFamily: card.fontFamilyBody }}
              >
                {wrapElement(
                  'jobTitle',
                  <span
                    className={`${WRAP_TEXT} uppercase font-medium`}
                    style={{
                      color: elements?.jobTitle?.color ? 'inherit' : card.textColorSecondary,
                      fontSize: elements?.jobTitle?.fontSizePt ? 'inherit' : `${ptToPx(7.8)}px`,
                      letterSpacing: '0.14em',
                      lineHeight: 1.25,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {card.jobTitle || 'Managing Director'}
                  </span>,
                  'min-w-0'
                )}
                {card.department && (
                  <>
                    <span aria-hidden="true" style={{ fontSize: `${ptToPx(7.8)}px`, opacity: 0.5 }}>
                      ·
                    </span>
                    {wrapElement(
                      'department',
                      <span
                        className={WRAP_TEXT}
                        style={{
                          fontSize: elements?.department?.fontSizePt ? 'inherit' : `${ptToPx(7.8)}px`,
                          letterSpacing: '0.08em',
                          lineHeight: 1.25,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.department}
                      </span>,
                      'min-w-0'
                    )}
                  </>
                )}
              </div>

              <div
                aria-hidden="true"
                className="mt-2 shrink-0"
                style={{
                  width: `${mmToPx(14)}px`,
                  height: hairlinePx,
                  backgroundColor: accentColor,
                }}
              />

              {hasFrontInlineQr && (
                <div className="mt-2 shrink-0">
                  {wrapElement('qr', renderQRCode(inlineQrSizePx))}
                </div>
              )}
            </div>

            {/* Bottom Contact Row */}
            <div className="relative z-10 w-full flex justify-center min-w-0">
              {renderContactsBlock({
                fields: ['phone', 'email', 'website', 'linkedin', 'twitter'],
                layout: isPortrait ? 'stack' : 'inline-dots',
                variant: 'plain',
                fontSizePt: 8,
                centered: true,
              })}
            </div>
          </div>
        );
      }

      // 6. SCAN-FIRST NETWORKING (qr-hero)
      case 'qr-hero': {
        const cueText =
          card.qrPlacement === 'front_corner' || card.qrPlacement === 'front_inline'
            ? 'Scan to connect →'
            : card.qrPlacement === 'none'
            ? ''
            : 'Scan reverse to connect →';

        return (
          <div
            className="relative w-full h-full flex flex-col justify-between z-10 overflow-hidden box-border"
            style={{ padding: `${safePadPx}px` }}
          >
            {/* Top Row: Brand Mark + Company */}
            <div
              className="flex items-center justify-between gap-2 min-w-0"
              style={hasFrontCornerQr ? { paddingRight: `${cornerQrReservePx}px` } : undefined}
            >
              <div className="flex items-center gap-2 min-w-0">
                {wrapElement(
                  'logo',
                  <div className="flex items-center shrink-0" style={logoMaxStyle}>
                    {renderLogo(
                      'max-h-5 max-w-[68px]',
                      <BrandMonogram
                        variant="qr"
                        color={accentColor}
                        label={card.companyName}
                        sizePx={monogramPx}
                      />
                    )}
                  </div>,
                  'flex items-center shrink-0'
                )}
                <div className="min-w-0">
                  {wrapElement(
                    'company',
                    <div
                      className={`${WRAP_TEXT} font-bold uppercase`}
                      style={{
                        color: elements?.company?.color ? 'inherit' : accentColor,
                        fontSize: elements?.company?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                        letterSpacing: '0.1em',
                        lineHeight: 1.2,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.companyName || 'APEX INNOVATIONS'}
                    </div>,
                    'min-w-0'
                  )}
                  {card.tagline &&
                    wrapElement(
                      'tagline',
                      <div
                        className={`${WRAP_TEXT} mt-0.5`}
                        style={{
                          color: elements?.tagline?.color ? 'inherit' : card.textColorSecondary,
                          fontSize: elements?.tagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                          lineHeight: 1.2,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.tagline}
                      </div>,
                      'min-w-0'
                    )}
                </div>
              </div>
            </div>

            {/* Middle: Bold Identity + Key Rule */}
            <div className="flex items-center justify-between gap-3 my-auto min-w-0">
              <div
                className="min-w-0 flex-1"
                style={
                  hasFrontCornerQr && isPortrait
                    ? { paddingRight: `${cornerQrReservePx}px` }
                    : undefined
                }
              >
                {wrapElement(
                  'fullName',
                  <h1 className={`${WRAP_TEXT} font-bold`} style={getFullNameStyle(13, '-0.02em')}>
                    {card.fullName || 'Alex Vance'}
                  </h1>,
                  'min-w-0'
                )}
                <div
                  className="mt-1 flex items-center gap-1.5 flex-wrap min-w-0"
                  style={{ color: card.textColorSecondary }}
                >
                  {wrapElement(
                    'jobTitle',
                    <span
                      className={`${WRAP_TEXT} font-medium uppercase`}
                      style={{
                        color: elements?.jobTitle?.color ? 'inherit' : card.textColorSecondary,
                        fontSize: elements?.jobTitle?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                        letterSpacing: '0.09em',
                        lineHeight: 1.25,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.jobTitle || 'Lead Specialist'}
                    </span>,
                    'min-w-0'
                  )}
                  {card.department && (
                    <>
                      <span aria-hidden="true" style={{ fontSize: `${ptToPx(8)}px`, opacity: 0.45 }}>
                        ·
                      </span>
                      {wrapElement(
                        'department',
                        <span
                          className={WRAP_TEXT}
                          style={{
                            fontSize: elements?.department?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                            lineHeight: 1.25,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {card.department}
                        </span>,
                        'min-w-0'
                      )}
                    </>
                  )}
                </div>
                <div
                  aria-hidden="true"
                  className="mt-2"
                  style={{
                    width: `${mmToPx(12)}px`,
                    height: '2px',
                    backgroundColor: accentColor,
                  }}
                />
              </div>

              {hasFrontInlineQr && (
                <div className="shrink-0">{wrapElement('qr', renderQRCode(inlineQrSizePx))}</div>
              )}
            </div>

            {/* Bottom: Key Contact + Subtle Scan Cue */}
            <div
              className={`pt-2 flex ${
                isPortrait ? 'flex-col gap-2' : 'items-end justify-between gap-2'
              } min-w-0`}
              style={{ borderTop: `${hairlinePx} solid ${card.textColorSecondary}28` }}
            >
              <div className="min-w-0 flex-1">
                {renderContactsBlock({
                  fields: ['email', 'phone', 'website', 'linkedin'],
                  layout: isPortrait ? 'stack' : 'grid-2',
                  variant: 'icons',
                  fontSizePt: 8,
                })}
              </div>
              {cueText && (
                <div
                  className="shrink-0 inline-flex items-center rounded-full px-2 py-0.5 font-medium"
                  style={{
                    backgroundColor: `${accentColor}1A`,
                    border: `${hairlinePx} solid ${accentColor}45`,
                    color: accentColor,
                    fontSize: `${ptToPx(7.5)}px`,
                    lineHeight: 1.3,
                  }}
                >
                  {cueText}
                </div>
              )}
            </div>
          </div>
        );
      }

      // 7. WARM ORGANIC STUDIO (editorial-split)
      case 'editorial-split': {
        return (
          <div
            className="relative w-full h-full z-10 overflow-hidden box-border"
            style={{ padding: `${safePadPx}px` }}
          >
            <div
              className={
                isPortrait
                  ? 'flex flex-col justify-between h-full min-w-0 gap-3'
                  : 'grid h-full min-w-0 items-stretch'
              }
              style={
                isPortrait
                  ? undefined
                  : { gridTemplateColumns: '34% 1px minmax(0, 1fr)' }
              }
            >
              {/* Left / Top Brand & Logo Column (34%) */}
              <div
                className={`flex flex-col justify-between min-w-0 ${
                  isPortrait ? 'pb-2' : 'pr-3.5'
                }`}
                style={
                  isPortrait
                    ? {
                        borderBottom: `1px solid ${accentColor}`,
                        ...(hasFrontCornerQr ? { paddingRight: `${cornerQrReservePx}px` } : {}),
                      }
                    : undefined
                }
              >
                <div className="min-w-0">
                  {wrapElement(
                    'logo',
                    <div className="mb-2 flex items-center" style={logoMaxStyle}>
                      {renderLogo(
                        'max-h-6 max-w-[68px]',
                        <BrandMonogram
                          variant="editorial"
                          color={accentColor}
                          label={card.companyName}
                          sizePx={monogramPx}
                        />
                      )}
                    </div>,
                    'flex items-center'
                  )}
                  {wrapElement(
                    'company',
                    <div
                      className={`${WRAP_TEXT} font-bold uppercase`}
                      style={{
                        color: elements?.company?.color ? 'inherit' : accentColor,
                        fontSize: elements?.company?.fontSizePt ? 'inherit' : `${ptToPx(8.5)}px`,
                        letterSpacing: '0.14em',
                        lineHeight: 1.2,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.companyName || 'EDITION'}
                    </div>,
                    'min-w-0'
                  )}
                </div>

                {card.tagline &&
                  wrapElement(
                    'tagline',
                    <div
                      className={`${WRAP_TEXT} mt-2`}
                      style={{
                        color: elements?.tagline?.color ? 'inherit' : card.textColorSecondary,
                        fontSize: elements?.tagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                        letterSpacing: '0.04em',
                        lineHeight: 1.3,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.tagline}
                    </div>,
                    'min-w-0'
                  )}
              </div>

              {/* 1px Vertical Accent Divider (landscape) */}
              {!isPortrait && (
                <div
                  aria-hidden="true"
                  className="h-full w-full"
                  style={{ backgroundColor: accentColor }}
                />
              )}

              {/* Right / Bottom Identity + Contact Column (66%) */}
              <div
                className={`flex flex-col justify-between min-w-0 flex-1 ${
                  isPortrait ? '' : 'pl-3.5'
                }`}
              >
                <div
                  className="flex items-start justify-between gap-2 min-w-0"
                  style={
                    hasFrontCornerQr && !isPortrait
                      ? { paddingRight: `${cornerQrReservePx}px` }
                      : undefined
                  }
                >
                  <div className="min-w-0 flex-1">
                    {wrapElement(
                      'fullName',
                      <h1 className={`${WRAP_TEXT} font-bold`} style={getFullNameStyle(12.5, '-0.01em')}>
                        {card.fullName || 'Alex Vance'}
                      </h1>,
                      'min-w-0'
                    )}
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap min-w-0">
                      {wrapElement(
                        'jobTitle',
                        <span
                          className={`${WRAP_TEXT} uppercase font-semibold`}
                          style={{
                            color: elements?.jobTitle?.color ? 'inherit' : accentColor,
                            fontSize: elements?.jobTitle?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                            letterSpacing: '0.1em',
                            lineHeight: 1.25,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {card.jobTitle || 'Creative Lead'}
                        </span>,
                        'min-w-0'
                      )}
                      {card.department && (
                        <>
                          <span aria-hidden="true" style={{ fontSize: `${ptToPx(8)}px`, opacity: 0.45 }}>
                            ·
                          </span>
                          {wrapElement(
                            'department',
                            <span
                              className={WRAP_TEXT}
                              style={{
                                color: card.textColorSecondary,
                                fontSize: elements?.department?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                                lineHeight: 1.25,
                                overflowWrap: 'anywhere',
                              }}
                            >
                              {card.department}
                            </span>,
                            'min-w-0'
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {hasFrontInlineQr && (
                    <div className="shrink-0">
                      {wrapElement('qr', renderQRCode(inlineQrSizePx))}
                    </div>
                  )}
                </div>

                <div
                  className="pt-2 mt-2 min-w-0"
                  style={{ borderTop: `${hairlinePx} solid ${card.textColorSecondary}28` }}
                >
                  {renderContactsBlock({
                    fields: ['phone', 'email', 'website', 'address', 'linkedin', 'twitter'],
                    layout: isPortrait ? 'stack' : 'grid-2',
                    variant: 'icons',
                    fontSizePt: 8,
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  // --------------------------------------------------------------------------
  // TEMPLATE BACK RENDERING (Distinct Back Archetype per Template + QR Placement)
  // --------------------------------------------------------------------------
  const renderBackSide = () => {
    if (card.templateId === 'modern-luxury') {
      return renderModernLuxuryBack({
        card,
        isPortrait,
        accentColor,
        qrSizePx,
        wrapElement,
        showContact,
        renderLogo,
        renderQRCode,
      });
    }

    const monogramPx = Math.round(mmToPx(6.5));
    const backContactLine = getBackContactLine(card.templateId === 'tech-slate');

    const renderBackBrandRow = (
      variant: 'swiss' | 'minimal' | 'tech' | 'duotone' | 'serif' | 'qr' | 'editorial',
      brandColor?: string
    ) =>
      wrapElement(
        'backBrand',
        <div className="flex items-center gap-2 min-w-0 justify-center">
          {renderLogo(
            'max-h-5 max-w-[64px]',
            <BrandMonogram
              variant={variant}
              color={accentColor}
              textColor={brandColor}
              label={card.companyName}
              sizePx={monogramPx}
            />
          )}
          <span
            className={`${WRAP_TEXT} font-bold uppercase`}
            style={{
              color: elements?.backBrand?.color ? 'inherit' : brandColor || card.textColorPrimary,
              fontSize: elements?.backBrand?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
              letterSpacing: '0.1em',
              lineHeight: 1.2,
              overflowWrap: 'anywhere',
            }}
          >
            {card.companyName || 'COMPANY'}
          </span>
        </div>,
        'min-w-0 max-w-full'
      );

    const renderBackContactSlot = (textColor?: string, mono: boolean = false) =>
      backContactLine
        ? wrapElement(
            'backContact',
            <div
              className={`${WRAP_TEXT} ${mono ? 'font-mono' : ''}`}
              style={{
                color: elements?.backContact?.color
                  ? 'inherit'
                  : textColor || card.textColorSecondary,
                fontSize: elements?.backContact?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                lineHeight: 1.25,
                overflowWrap: 'anywhere',
              }}
            >
              {backContactLine}
            </div>,
            'min-w-0 max-w-full'
          )
        : null;

    switch (card.templateId) {
      // 1. EXECUTIVE BACK: Bold Swiss Grid brand statement + centered monogram/logo + QR
      case 'executive': {
        if (card.qrPlacement === 'back_split') {
          return (
            <div
              className="relative w-full h-full z-10 overflow-hidden box-border"
              style={{ padding: `${safePadPx}px` }}
            >
              <div
                className={
                  isPortrait
                    ? 'flex flex-col items-center justify-between h-full text-center gap-3'
                    : 'grid grid-cols-[minmax(0,1.15fr)_1px_minmax(0,0.85fr)] items-center h-full gap-3'
                }
              >
                <div className="flex flex-col justify-center gap-2 min-w-0">
                  {renderBackBrandRow('swiss')}
                  {card.tagline &&
                    wrapElement(
                      'backTagline',
                      <div
                        className={WRAP_TEXT}
                        style={{
                          color: elements?.backTagline?.color ? 'inherit' : accentColor,
                          fontFamily: card.fontFamilyHeading,
                          fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(10)}px`,
                          lineHeight: 1.25,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.tagline}
                      </div>,
                      'min-w-0'
                    )}
                  {renderBackContactSlot()}
                </div>

                <div
                  aria-hidden="true"
                  className={isPortrait ? 'w-full' : 'h-full'}
                  style={{
                    ...(isPortrait ? { height: hairlinePx } : { width: hairlinePx }),
                    backgroundColor: `${accentColor}45`,
                  }}
                />

                <div className="flex items-center justify-center shrink-0">
                  {wrapElement('qr', renderQRCode(splitQrSizePx))}
                </div>
              </div>
            </div>
          );
        }

        return (
          <div
            className="relative w-full h-full flex flex-col items-center justify-between text-center z-10 overflow-hidden box-border"
            style={{ padding: `${safePadPx}px` }}
          >
            {hasBackQr ? (
              <>
                <div className="w-full flex items-center justify-between gap-2 min-w-0">
                  {renderBackBrandRow('swiss')}
                  {!isPortrait && card.tagline && (
                    <div className="min-w-0 max-w-[45%]">
                      {wrapElement(
                        'backTagline',
                        <div
                          className={`${WRAP_TEXT} text-right`}
                          style={{
                            color: elements?.backTagline?.color
                              ? 'inherit'
                              : card.textColorSecondary,
                            fontSize: elements?.backTagline?.fontSizePt
                              ? 'inherit'
                              : `${ptToPx(7.5)}px`,
                            lineHeight: 1.2,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {card.tagline}
                        </div>,
                        'min-w-0'
                      )}
                    </div>
                  )}
                </div>

                {isPortrait && card.tagline && (
                  <div className="min-w-0 max-w-full">
                    {wrapElement(
                      'backTagline',
                      <div
                        className={WRAP_TEXT}
                        style={{
                          color: elements?.backTagline?.color ? 'inherit' : card.textColorSecondary,
                          fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                          lineHeight: 1.25,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.tagline}
                      </div>,
                      'min-w-0'
                    )}
                  </div>
                )}

                <div className="my-auto shrink-0">{wrapElement('qr', renderQRCode(qrSizePx))}</div>

                <div className="w-full flex justify-center min-w-0">
                  {renderBackContactSlot()}
                </div>
              </>
            ) : (
              <div className="my-auto flex flex-col items-center gap-2.5 min-w-0 max-w-[88%]">
                {wrapElement(
                  'backBrand',
                  <div className="flex flex-col items-center gap-2 min-w-0">
                    <div className="flex items-center justify-center">
                      {renderLogo(
                        'max-h-9 max-w-[96px]',
                        <BrandMonogram
                          variant="swiss"
                          color={accentColor}
                          label={card.companyName}
                          sizePx={Math.round(mmToPx(10))}
                        />
                      )}
                    </div>
                    <h2
                      className={`${WRAP_TEXT} font-bold uppercase`}
                      style={{
                        color: elements?.backBrand?.color ? 'inherit' : card.textColorPrimary,
                        fontFamily: card.fontFamilyHeading,
                        fontSize: elements?.backBrand?.fontSizePt ? 'inherit' : `${ptToPx(10.5)}px`,
                        letterSpacing: '0.18em',
                        lineHeight: 1.2,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.companyName || 'APEX CORP'}
                    </h2>
                  </div>,
                  'min-w-0 max-w-full'
                )}
                <div
                  aria-hidden="true"
                  style={{ width: `${mmToPx(12)}px`, height: hairlinePx, backgroundColor: accentColor }}
                />
                {card.tagline &&
                  wrapElement(
                    'backTagline',
                    <p
                      className={WRAP_TEXT}
                      style={{
                        color: elements?.backTagline?.color ? 'inherit' : card.textColorSecondary,
                        fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                        letterSpacing: '0.06em',
                        lineHeight: 1.3,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.tagline}
                    </p>,
                    'min-w-0 max-w-full'
                  )}
                {renderBackContactSlot()}
              </div>
            )}
          </div>
        );
      }

      // 2. MINIMALIST BACK: Asymmetric left-aligned contact stack + right-aligned QR
      case 'minimalist': {
        const backVisibleKeys: ContactFieldKey[] = ['email', 'phone', 'website', 'address'];
        const backContactsList = getContactItems(backVisibleKeys);

        return (
          <div
            className="relative w-full h-full z-10 overflow-hidden box-border"
            style={{ padding: `${safePadPx}px` }}
          >
            <div
              className={`h-full flex ${
                isPortrait
                  ? 'flex-col justify-between items-start'
                  : 'flex-row items-center justify-between gap-4'
              } min-w-0`}
            >
              {/* Left-aligned Brand + Contact Stack */}
              <div className="flex flex-col justify-between gap-2.5 min-w-0 flex-1">
                <div>
                  {wrapElement(
                    'backBrand',
                    <div className="flex items-center gap-2 min-w-0">
                      {renderLogo(
                        'max-h-5 max-w-[60px]',
                        <BrandMonogram
                          variant="minimal"
                          color={accentColor}
                          label={card.companyName}
                          sizePx={monogramPx}
                        />
                      )}
                      <span
                        className={`${WRAP_TEXT} font-semibold uppercase`}
                        style={{
                          color: elements?.backBrand?.color ? 'inherit' : card.textColorPrimary,
                          fontSize: elements?.backBrand?.fontSizePt ? 'inherit' : `${ptToPx(8.5)}px`,
                          letterSpacing: '0.14em',
                          lineHeight: 1.2,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.companyName || 'STUDIO'}
                      </span>
                    </div>,
                    'min-w-0'
                  )}
                  {card.tagline &&
                    wrapElement(
                      'backTagline',
                      <div
                        className={`${WRAP_TEXT} mt-1`}
                        style={{
                          color: elements?.backTagline?.color ? 'inherit' : card.textColorSecondary,
                          fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(7.8)}px`,
                          lineHeight: 1.25,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.tagline}
                      </div>,
                      'min-w-0'
                    )}
                </div>

                {backContactsList.length > 0 &&
                  wrapElement(
                    'backContact',
                    <div
                      className="flex flex-col gap-1 min-w-0 pt-2"
                      style={{
                        borderTop: `${hairlinePx} solid ${card.textColorSecondary}28`,
                        color: elements?.backContact?.color ? 'inherit' : card.textColorSecondary,
                        fontSize: elements?.backContact?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                        lineHeight: 1.3,
                      }}
                    >
                      {backContactsList.map((item) => (
                        <div key={item.key} className={WRAP_TEXT} style={{ overflowWrap: 'anywhere' }}>
                          {item.value}
                        </div>
                      ))}
                    </div>,
                    'min-w-0'
                  )}
              </div>

              {/* Right-aligned QR (or quiet monogram mark when QR is on front / none) */}
              {hasBackQr ? (
                <div className={isPortrait ? 'self-end shrink-0' : 'shrink-0'}>
                  {wrapElement('qr', renderQRCode(card.qrPlacement === 'back_hero' ? qrSizePx : splitQrSizePx))}
                </div>
              ) : (
                <div className={isPortrait ? 'self-end opacity-35' : 'self-end opacity-35'}>
                  <BrandMonogram
                    variant="minimal"
                    color={accentColor}
                    label={card.companyName}
                    sizePx={Math.round(mmToPx(7))}
                  />
                </div>
              )}
            </div>
          </div>
        );
      }

      // 3. TECH-SLATE BACK: Framed QR card + CTA + Social handles
      case 'tech-slate': {
        const insetPx = mmToPx(2.8);
        return (
          <div
            className="relative w-full h-full flex flex-col items-center justify-between z-10 overflow-hidden box-border"
            style={{ padding: `${safePadPx}px` }}
          >
            {/* Subtle Developer Frame */}
            <div
              aria-hidden="true"
              className="absolute pointer-events-none rounded-lg"
              style={{
                inset: `${insetPx}px`,
                border: `${hairlinePx} solid ${accentColor}38`,
              }}
            />

            {/* Top: Pill Company Badge */}
            <div className="relative z-10 w-full flex items-center justify-between gap-2 min-w-0">
              <div
                className="inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 min-w-0"
                style={{
                  backgroundColor: `${accentColor}16`,
                  border: `${hairlinePx} solid ${accentColor}45`,
                }}
              >
                {renderBackBrandRow('tech', accentColor)}
              </div>
              {!isPortrait && card.tagline && (
                <div className="min-w-0 max-w-[44%]">
                  {wrapElement(
                    'backTagline',
                    <div
                      className={`${WRAP_TEXT} font-mono text-right`}
                      style={{
                        color: elements?.backTagline?.color ? 'inherit' : card.textColorSecondary,
                        fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                        lineHeight: 1.2,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.tagline}
                    </div>,
                    'min-w-0'
                  )}
                </div>
              )}
            </div>

            {isPortrait && card.tagline && (
              <div className="relative z-10 min-w-0 text-center">
                {wrapElement(
                  'backTagline',
                  <div
                    className={`${WRAP_TEXT} font-mono`}
                    style={{
                      color: elements?.backTagline?.color ? 'inherit' : card.textColorSecondary,
                      fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                      lineHeight: 1.25,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {card.tagline}
                  </div>,
                  'min-w-0'
                )}
              </div>
            )}

            {/* Center: Framed QR Card (or Developer Handles when QR disabled/front) */}
            {hasBackQr ? (
              <div className="relative z-10 my-auto shrink-0">
                {wrapElement('qr', renderQRCode(card.qrPlacement === 'back_hero' ? qrSizePx : splitQrSizePx))}
              </div>
            ) : (
              <div className="relative z-10 my-auto flex flex-col items-center gap-2 min-w-0">
                <BrandMonogram
                  variant="tech"
                  color={accentColor}
                  label={card.companyName}
                  sizePx={Math.round(mmToPx(9))}
                />
                <div
                  className="font-mono uppercase tracking-widest"
                  style={{ color: accentColor, fontSize: `${ptToPx(8.5)}px` }}
                >
                  &lt;{card.companyName || 'DEV'} /&gt;
                </div>
              </div>
            )}

            {/* Bottom: Developer Social Handles */}
            <div className="relative z-10 w-full flex justify-center text-center min-w-0">
              {renderBackContactSlot(undefined, true)}
            </div>
          </div>
        );
      }

      // 4. DUOTONE BACK: Clean split or centered QR showcase
      case 'duotone': {
        const blockTextColor = getContrastTextColor(accentColor);

        if (card.qrPlacement === 'back_hero') {
          return (
            <div className="relative w-full h-full flex flex-col justify-between z-10 overflow-hidden">
              {/* Top Color Accent Strip */}
              <div
                className="w-full flex flex-col gap-1 shrink-0 box-border"
                style={{
                  backgroundColor: accentColor,
                  color: blockTextColor,
                  padding: `${safePadPx}px ${safePadPx}px ${mmToPx(2)}px ${safePadPx}px`,
                }}
              >
                <div className="w-full flex items-center justify-between gap-2 min-w-0">
                  {renderBackBrandRow('duotone', blockTextColor)}
                </div>
                {isPortrait && card.tagline && (
                  <div className="min-w-0">
                    {wrapElement(
                      'backTagline',
                      <div
                        className={`${WRAP_TEXT} text-center`}
                        style={{
                          color: elements?.backTagline?.color ? 'inherit' : blockTextColor,
                          opacity: 0.88,
                          fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(7.8)}px`,
                          lineHeight: 1.2,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.tagline}
                      </div>,
                      'min-w-0'
                    )}
                  </div>
                )}
              </div>

              <div
                className="flex-1 flex flex-col items-center justify-between min-h-0 box-border text-center"
                style={{
                  padding: `${mmToPx(2)}px ${safePadPx}px ${safePadPx}px ${safePadPx}px`,
                }}
              >
                <div className="my-auto shrink-0">
                  {wrapElement('qr', renderQRCode(qrSizePx))}
                </div>
                <div className="w-full flex justify-center min-w-0">
                  {renderBackContactSlot()}
                </div>
              </div>
            </div>
          );
        }

        // Default back_split / non-QR split
        return (
          <div
            className={`relative w-full h-full flex ${
              isPortrait ? 'flex-col' : 'flex-row'
            } z-10 overflow-hidden`}
          >
            <div
              className="flex flex-col justify-between shrink-0 box-border min-w-0"
              style={{
                backgroundColor: accentColor,
                color: blockTextColor,
                ...(isPortrait
                  ? {
                      width: '100%',
                      height: '38%',
                      padding: `${safePadPx}px ${safePadPx}px ${mmToPx(3.5)}px ${safePadPx}px`,
                    }
                  : {
                      width: '40%',
                      height: '100%',
                      padding: `${safePadPx}px ${mmToPx(3.5)}px ${safePadPx}px ${safePadPx}px`,
                    }),
              }}
            >
              <div className="min-w-0">
                {wrapElement(
                  'backBrand',
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center">
                      {renderLogo(
                        'max-h-6 max-w-[60px]',
                        <BrandMonogram
                          variant="duotone"
                          color={accentColor}
                          textColor={blockTextColor}
                          label={card.companyName}
                          sizePx={monogramPx}
                        />
                      )}
                    </div>
                    <div
                      className={`${WRAP_TEXT} font-bold uppercase`}
                      style={{
                        color: elements?.backBrand?.color ? 'inherit' : blockTextColor,
                        fontSize: elements?.backBrand?.fontSizePt ? 'inherit' : `${ptToPx(8.5)}px`,
                        letterSpacing: '0.1em',
                        lineHeight: 1.2,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.companyName || 'STUDIO'}
                    </div>
                  </div>,
                  'min-w-0'
                )}
                {card.tagline &&
                  wrapElement(
                    'backTagline',
                    <div
                      className={`${WRAP_TEXT} mt-1`}
                      style={{
                        color: elements?.backTagline?.color ? 'inherit' : blockTextColor,
                        opacity: 0.85,
                        fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                        lineHeight: 1.25,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.tagline}
                    </div>,
                    'min-w-0'
                  )}
              </div>

              {renderBackContactSlot(blockTextColor)}
            </div>

            <div
              className="flex-1 flex items-center justify-center min-w-0 min-h-0 box-border"
              style={{ padding: `${safePadPx}px` }}
            >
              {hasBackQr ? (
                wrapElement('qr', renderQRCode(splitQrSizePx))
              ) : (
                <BrandMonogram
                  variant="duotone"
                  color={accentColor}
                  textColor={card.textColorPrimary}
                  label={card.companyName}
                  sizePx={Math.round(mmToPx(11))}
                />
              )}
            </div>
          </div>
        );
      }

      // 5. LUXURY SERIF BACK: Inset 0.5px hairline frame + centered crest/logo + QR
      case 'luxury-serif': {
        const insetFramePx = mmToPx(3.5);
        const innerPadPx = mmToPx(5);
        return (
          <div
            className="relative w-full h-full flex flex-col items-center justify-between text-center z-10 overflow-hidden box-border"
            style={{ padding: `${innerPadPx}px` }}
          >
            <div
              aria-hidden="true"
              className="absolute pointer-events-none"
              style={{
                inset: `${insetFramePx}px`,
                border: `${hairlinePx} solid ${accentColor}70`,
              }}
            />

            {hasBackQr ? (
              <>
                <div className="relative z-10 flex flex-col items-center min-w-0 w-full">
                  {wrapElement(
                    'backBrand',
                    <div className="flex items-center justify-center gap-2 min-w-0">
                      {renderLogo(
                        'max-h-5 max-w-[60px]',
                        <BrandMonogram
                          variant="serif"
                          color={accentColor}
                          label={card.companyName}
                          sizePx={monogramPx}
                        />
                      )}
                      <span
                        className={`${WRAP_TEXT} uppercase font-medium`}
                        style={{
                          color: elements?.backBrand?.color ? 'inherit' : accentColor,
                          fontSize: elements?.backBrand?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                          letterSpacing: '0.2em',
                          lineHeight: 1.2,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.companyName || 'MAISON & CO'}
                      </span>
                    </div>,
                    'min-w-0 max-w-full'
                  )}
                  {isPortrait && card.tagline &&
                    wrapElement(
                      'backTagline',
                      <div
                        className={`${WRAP_TEXT} mt-1 uppercase`}
                        style={{
                          color: elements?.backTagline?.color ? 'inherit' : card.textColorSecondary,
                          fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(7.5)}px`,
                          letterSpacing: '0.12em',
                          lineHeight: 1.25,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.tagline}
                      </div>,
                      'min-w-0 max-w-full'
                    )}
                </div>

                <div className="relative z-10 my-auto shrink-0">
                  {wrapElement(
                    'qr',
                    renderQRCode(card.qrPlacement === 'back_hero' ? qrSizePx : splitQrSizePx)
                  )}
                </div>

                <div className="relative z-10 w-full flex justify-center min-w-0">
                  {renderBackContactSlot()}
                </div>
              </>
            ) : (
              <div className="relative z-10 my-auto flex flex-col items-center gap-2 min-w-0 max-w-[85%]">
                {wrapElement(
                  'backBrand',
                  <div className="flex flex-col items-center gap-1.5 min-w-0">
                    {renderLogo(
                      'max-h-8 max-w-[80px]',
                      <BrandMonogram
                        variant="serif"
                        color={accentColor}
                        label={card.companyName}
                        sizePx={Math.round(mmToPx(10))}
                      />
                    )}
                    <div
                      className={`${WRAP_TEXT} uppercase font-medium`}
                      style={{
                        color: elements?.backBrand?.color ? 'inherit' : accentColor,
                        fontSize: elements?.backBrand?.fontSizePt ? 'inherit' : `${ptToPx(9)}px`,
                        letterSpacing: '0.22em',
                        lineHeight: 1.2,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.companyName || 'MAISON & CO'}
                    </div>
                  </div>,
                  'min-w-0 max-w-full'
                )}
                <div
                  aria-hidden="true"
                  style={{ width: `${mmToPx(14)}px`, height: hairlinePx, backgroundColor: accentColor }}
                />
                {card.tagline &&
                  wrapElement(
                    'backTagline',
                    <div
                      className={WRAP_TEXT}
                      style={{
                        color: elements?.backTagline?.color ? 'inherit' : card.textColorSecondary,
                        fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                        letterSpacing: '0.1em',
                        lineHeight: 1.3,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.tagline}
                    </div>,
                    'min-w-0 max-w-full'
                  )}
                {renderBackContactSlot()}
              </div>
            )}
          </div>
        );
      }

      // 6. QR-HERO BACK: High-contrast framed QR hero card with clear scan CTA and brand mark
      case 'qr-hero': {
        if (card.qrPlacement === 'back_split') {
          return (
            <div
              className="relative w-full h-full z-10 overflow-hidden box-border"
              style={{ padding: `${safePadPx}px` }}
            >
              <div
                className={
                  isPortrait
                    ? 'flex flex-col items-center justify-between h-full text-center gap-3'
                    : 'grid grid-cols-[minmax(0,1fr)_auto] items-center h-full gap-4'
                }
              >
                <div className="flex flex-col justify-center gap-2 min-w-0">
                  {renderBackBrandRow('qr')}
                  {card.tagline &&
                    wrapElement(
                      'backTagline',
                      <div
                        className={WRAP_TEXT}
                        style={{
                          color: elements?.backTagline?.color ? 'inherit' : card.textColorSecondary,
                          fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                          lineHeight: 1.3,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.tagline}
                      </div>,
                      'min-w-0'
                    )}
                  {renderBackContactSlot()}
                </div>

                <div
                  className="rounded-xl p-1.5 shrink-0"
                  style={{ border: `${hairlinePx} solid ${accentColor}45` }}
                >
                  {wrapElement('qr', renderQRCode(splitQrSizePx))}
                </div>
              </div>
            </div>
          );
        }

        return (
          <div
            className="relative w-full h-full flex flex-col items-center justify-between text-center z-10 overflow-hidden box-border"
            style={{ padding: `${safePadPx}px` }}
          >
            {hasBackQr ? (
              <>
                <div className="w-full flex items-center justify-between gap-2 min-w-0">
                  {renderBackBrandRow('qr')}
                  <span
                    className="uppercase font-semibold shrink-0 rounded-full px-2 py-0.5"
                    style={{
                      backgroundColor: `${accentColor}14`,
                      border: `${hairlinePx} solid ${accentColor}45`,
                      color: accentColor,
                      fontSize: `${ptToPx(7.5)}px`,
                      letterSpacing: '0.08em',
                      lineHeight: 1.2,
                    }}
                  >
                    Connect
                  </span>
                </div>

                {isPortrait && card.tagline && (
                  <div className="min-w-0 max-w-full">
                    {wrapElement(
                      'backTagline',
                      <div
                        className={WRAP_TEXT}
                        style={{
                          color: elements?.backTagline?.color ? 'inherit' : card.textColorSecondary,
                          fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(8)}px`,
                          lineHeight: 1.25,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.tagline}
                      </div>,
                      'min-w-0'
                    )}
                  </div>
                )}

                <div
                  className="my-auto rounded-xl p-0.5 shrink-0"
                  style={{ border: `${hairlinePx} solid ${accentColor}45` }}
                >
                  {wrapElement('qr', renderQRCode(qrSizePx))}
                </div>

                <div className="w-full flex justify-center min-w-0">
                  {renderBackContactSlot()}
                </div>
              </>
            ) : (
              <div className="my-auto flex flex-col items-center gap-2 min-w-0 max-w-[88%]">
                {renderBackBrandRow('qr')}
                {card.tagline &&
                  wrapElement(
                    'backTagline',
                    <p
                      className={WRAP_TEXT}
                      style={{
                        color: elements?.backTagline?.color ? 'inherit' : card.textColorSecondary,
                        fontSize: elements?.backTagline?.fontSizePt ? 'inherit' : `${ptToPx(8.5)}px`,
                        lineHeight: 1.3,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.tagline}
                    </p>,
                    'min-w-0 max-w-full'
                  )}
                {renderBackContactSlot()}
              </div>
            )}
          </div>
        );
      }

      // 7. EDITORIAL SPLIT BACK: Balanced split with company statement and QR
      case 'editorial-split': {
        return (
          <div
            className="relative w-full h-full z-10 overflow-hidden box-border"
            style={{ padding: `${safePadPx}px` }}
          >
            <div
              className={
                isPortrait
                  ? 'flex flex-col justify-between h-full min-w-0 gap-3'
                  : 'grid h-full min-w-0 items-center'
              }
              style={
                isPortrait
                  ? undefined
                  : { gridTemplateColumns: 'minmax(0, 1.15fr) 1px minmax(0, 0.85fr)' }
              }
            >
              {/* Left / Top: Company Brand + Editorial Statement */}
              <div
                className={`flex flex-col justify-between h-full min-w-0 ${
                  isPortrait ? 'pb-3' : 'pr-4'
                }`}
                style={
                  isPortrait ? { borderBottom: `1px solid ${accentColor}` } : undefined
                }
              >
                <div className="min-w-0">
                  {wrapElement(
                    'backBrand',
                    <div className="flex items-center gap-2 min-w-0">
                      {renderLogo(
                        'max-h-5 max-w-[64px]',
                        <BrandMonogram
                          variant="editorial"
                          color={accentColor}
                          label={card.companyName}
                          sizePx={monogramPx}
                        />
                      )}
                      <span
                        className={`${WRAP_TEXT} font-bold uppercase`}
                        style={{
                          color: elements?.backBrand?.color ? 'inherit' : accentColor,
                          fontSize: elements?.backBrand?.fontSizePt ? 'inherit' : `${ptToPx(8.5)}px`,
                          letterSpacing: '0.14em',
                          lineHeight: 1.2,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {card.companyName || 'EDITION'}
                      </span>
                    </div>,
                    'min-w-0'
                  )}
                </div>

                {card.tagline &&
                  wrapElement(
                    'backTagline',
                    <div
                      className={`${WRAP_TEXT} my-auto py-1 font-medium`}
                      style={{
                        color: elements?.backTagline?.color ? 'inherit' : card.textColorPrimary,
                        fontFamily: card.fontFamilyHeading,
                        fontSize: elements?.backTagline?.fontSizePt
                          ? 'inherit'
                          : `${ptToPx(10.5)}px`,
                        lineHeight: 1.25,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {card.tagline}
                    </div>,
                    'min-w-0'
                  )}

                {renderBackContactSlot()}
              </div>

              {/* 1px Vertical Accent Divider (landscape) */}
              {!isPortrait && (
                <div
                  aria-hidden="true"
                  className="h-full w-full"
                  style={{ backgroundColor: accentColor }}
                />
              )}

              {/* Right / Bottom: Centered QR (or editorial mark) */}
              <div
                className={`flex items-center justify-center min-w-0 ${
                  isPortrait ? 'my-auto' : 'pl-3'
                }`}
              >
                {hasBackQr ? (
                  wrapElement(
                    'qr',
                    renderQRCode(card.qrPlacement === 'back_hero' ? qrSizePx : splitQrSizePx)
                  )
                ) : (
                  <BrandMonogram
                    variant="editorial"
                    color={accentColor}
                    label={card.companyName}
                    sizePx={Math.round(mmToPx(11))}
                  />
                )}
              </div>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  const customScopeClass =
    isCustomTemplate && customTemplate
      ? `vc-custom-scope-${customTemplate.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`
      : '';
  const sanitizedCustomCss =
    isCustomTemplate && customTemplate?.customCss
      ? sanitizeCardCss(customTemplate.customCss).trim()
      : '';
  const scopedCustomCss = sanitizedCustomCss
    ? /^\s*@scope\b/i.test(sanitizedCustomCss)
      ? sanitizedCustomCss
      : `@scope (.${customScopeClass}) {\n${sanitizedCustomCss}\n}`
    : '';
  const customCssVars = isCustomTemplate
    ? (buildCardCssVariables(card, scale) as React.CSSProperties)
    : undefined;
  const customSideHtml =
    isCustomTemplate && customTemplate
      ? renderHtmlCardSide(customTemplate, card, side, qrDataUrl, scale)
      : '';

  return (
    <div
      className={`card-print-layout relative select-none overflow-hidden transition-all duration-200 ${className}`}
      style={{
        width: `${outerWidthPx}px`, // 1mm = 3.7795px at 96 DPI
        height: `${outerHeightPx}px`,
        ...bgStyle,
        ...customCssVars,
      }}
    >
      {/* Pattern Overlay (fills full bleed area) */}
      {renderPatternOverlay()}

      {/* Inner Trim Box */}
      <div
        className="card-trim-container absolute overflow-hidden"
        style={{
          inset: `${bleedPx}px`,
          left: `${bleedPx}px`,
          top: `${bleedPx}px`,
          width: `${trimWidthPx}px`,
          height: `${trimHeightPx}px`,
        }}
      >
        {hasFrontCornerQr && side === 'front' && (
          <div
            className="absolute z-20"
            style={{ top: `${safePadPx}px`, right: `${safePadPx}px` }}
          >
            {wrapElement('qr', renderQRCode(qrSizePx))}
          </div>
        )}

        {/* Card Border if enabled */}
        {card.cardBorderEnabled && (
          <div
            className="absolute inset-2 border pointer-events-none rounded"
            style={{ borderColor: card.cardBorderColor }}
          />
        )}

        {/* Main Content Side */}
        {isCustomTemplate ? (
          <div
            className={`relative w-full h-full z-10 overflow-hidden ${customScopeClass}`}
            onClick={
              interactive && onSelectElement
                ? (e) => {
                    const target = (e.target as HTMLElement | null)?.closest?.(
                      '[data-element-id]'
                    );
                    const elId = target?.getAttribute('data-element-id') as CardElementId | null;
                    if (elId) {
                      e.stopPropagation();
                      onSelectElement(elId);
                    }
                  }
                : undefined
            }
          >
            {scopedCustomCss && (
              <style dangerouslySetInnerHTML={{ __html: scopedCustomCss }} />
            )}
            <div
              className="w-full h-full"
              dangerouslySetInnerHTML={{ __html: customSideHtml }}
            />
          </div>
        ) : side === 'front' ? (
          renderFrontSide()
        ) : (
          renderBackSide()
        )}

        {/* Proof Mode Guides Overlay (Bleed, Trim, Safe Zone) */}
        {isProofMode && (
          <div className="absolute inset-0 pointer-events-none z-50">
            {/* Safe Zone line (Green dashed, per-standard safe margin inside trim) */}
            <div
              className="absolute border border-dashed border-emerald-400/80"
              style={{ inset: `${safePx}px` }}
            >
              <span className="absolute top-0.5 left-1 text-[7px] text-emerald-400 font-mono bg-black/60 px-1 rounded">
                SAFE ZONE
              </span>
            </div>
            {/* Trim / Cut line (Red dotted boundary) */}
            <div className="absolute inset-0 border-2 border-dashed border-red-500/60">
              <span className="absolute bottom-0.5 right-1 text-[7px] text-red-400 font-mono bg-black/60 px-1 rounded">
                TRIM LINE
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
