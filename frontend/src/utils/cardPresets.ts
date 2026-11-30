import {
  CardDimensionStandard,
  DimensionConfig,
  CardTemplateConfig,
  VisitingCardData,
} from '../types/visitingCard';

/**
 * Standard business card physical dimensions.
 */
export const CARD_DIMENSIONS: Record<CardDimensionStandard, DimensionConfig> = {
  us_standard: {
    name: 'US Standard (3.5" × 2.0")',
    widthMm: 88.9,
    heightMm: 50.8,
    widthIn: 3.5,
    heightIn: 2.0,
    bleedMm: 3.175, // 1/8 inch
    safeMarginMm: 3.175,
  },
  eu_standard: {
    name: 'European Standard (85 × 55 mm)',
    widthMm: 85.0,
    heightMm: 55.0,
    widthIn: 3.346,
    heightIn: 2.165,
    bleedMm: 3.0,
    safeMarginMm: 3.0,
  },
  square: {
    name: 'Modern Square (2.5" × 2.5")',
    widthMm: 63.5,
    heightMm: 63.5,
    widthIn: 2.5,
    heightIn: 2.5,
    bleedMm: 3.175,
    safeMarginMm: 3.175,
  },
};

/**
 * Curated typography pairings.
 */
export interface FontPairing {
  id: string;
  name: string;
  headingFont: string;
  bodyFont: string;
  category: 'Modern' | 'Luxury' | 'Corporate' | 'Tech' | 'Creative';
}

export const FONT_PAIRINGS: FontPairing[] = [
  {
    id: 'modern-tech',
    name: 'Plus Jakarta Sans + Inter',
    headingFont: "'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Inter', sans-serif",
    category: 'Modern',
  },
  {
    id: 'editorial-luxury',
    name: 'Playfair Display + Inter',
    headingFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Inter', sans-serif",
    category: 'Luxury',
  },
  {
    id: 'corporate-precision',
    name: 'Montserrat + Roboto',
    headingFont: "'Montserrat', sans-serif",
    bodyFont: "'Roboto', sans-serif",
    category: 'Corporate',
  },
  {
    id: 'dev-mono',
    name: 'JetBrains Mono + Inter',
    headingFont: "'JetBrains Mono', monospace",
    bodyFont: "'Inter', sans-serif",
    category: 'Tech',
  },
  {
    id: 'creative-space',
    name: 'Space Grotesk + Plus Jakarta',
    headingFont: "'Space Grotesk', sans-serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    category: 'Creative',
  },
  {
    id: 'clean-outfit',
    name: 'Outfit + Inter',
    headingFont: "'Outfit', sans-serif",
    bodyFont: "'Inter', sans-serif",
    category: 'Modern',
  },
];

/**
 * Curated designer color palettes (Background, Accent, Text).
 */
export interface ColorPalettePreset {
  id: string;
  name: string;
  bg: string;
  isGradient?: boolean;
  gradientAngle?: number;
  gradientEnd?: string;
  accent: string;
  textPrimary: string;
  textSecondary: string;
}

export const COLOR_PALETTES: ColorPalettePreset[] = [
  {
    id: 'executive-navy',
    name: 'Executive Navy',
    bg: '#0F1E36',
    accent: '#D4AF37', // Gold
    textPrimary: '#FFFFFF',
    textSecondary: '#94A3B8',
  },
  {
    id: 'dark-slate',
    name: 'Dark Slate & Emerald',
    bg: '#0B0F19',
    accent: '#10B981', // Mint emerald
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
  },
  {
    id: 'pure-minimal',
    name: 'Pure Minimalist White',
    bg: '#FFFFFF',
    accent: '#0F172A',
    textPrimary: '#0F172A',
    textSecondary: '#64748B',
  },
  {
    id: 'warm-champagne',
    name: 'Warm Champagne',
    bg: '#FAF7F2',
    accent: '#C5A059',
    textPrimary: '#2B2520',
    textSecondary: '#786C5E',
  },
  {
    id: 'forest-emerald',
    name: 'Forest Prestige',
    bg: '#0D2818',
    accent: '#52B788',
    textPrimary: '#FFFFFF',
    textSecondary: '#A7C4B5',
  },
  {
    id: 'royal-burgundy',
    name: 'Royal Burgundy',
    bg: '#250B14',
    accent: '#E0A96D',
    textPrimary: '#FFFFFF',
    textSecondary: '#C8A8B4',
  },
  {
    id: 'sunset-gradient',
    name: 'Sunset Gradient',
    bg: '#1A102F',
    isGradient: true,
    gradientAngle: 135,
    gradientEnd: '#461E52',
    accent: '#FF758C',
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
  },
  {
    id: 'cosmic-ocean',
    name: 'Cosmic Ocean',
    bg: '#0A192F',
    isGradient: true,
    gradientAngle: 135,
    gradientEnd: '#172A45',
    accent: '#64FFDA',
    textPrimary: '#CCD6F6',
    textSecondary: '#8892B0',
  },
];

/**
 * Pre-defined template designs.
 */
export const CARD_TEMPLATES: CardTemplateConfig[] = [
  {
    id: 'executive',
    name: 'Swiss Executive',
    category: 'Corporate',
    badge: 'Popular',
    description: 'Print-proven Swiss editorial grid on warm ivory stock with deep charcoal type, cobalt accents, and a contrasting navy back.',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'Plus Jakarta Sans', sans-serif",
    defaultFontBody: "'Inter', sans-serif",
    defaultBgColor: '#FAF8F4',
    defaultIsGradient: false,
    defaultGradientAngle: 135,
    defaultGradientEnd: '#F1EDE4',
    defaultTextPrimary: '#111827',
    defaultTextSecondary: '#4B5563',
    defaultAccent: '#1E3A8A',
    defaultQrPlacement: 'back_hero',
    defaultPattern: 'none',
    defaultBackBgColor: '#0F172A',
    defaultBackAccent: '#93C5FD',
    defaultBackIsGradient: false,
    defaultBackGradientAngle: 135,
    defaultBackGradientEnd: '#1E293B',
    defaultBackPattern: 'none',
  },
  {
    id: 'minimalist',
    name: 'MOO Minimalist',
    category: 'Minimal',
    badge: 'Clean',
    description: 'Gallery-white canvas with crisp ink typography, deep forest hairline accents, and a warm off-white split back.',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'Plus Jakarta Sans', sans-serif",
    defaultFontBody: "'Inter', sans-serif",
    defaultBgColor: '#FFFFFF',
    defaultIsGradient: false,
    defaultTextPrimary: '#09090B',
    defaultTextSecondary: '#52525B',
    defaultAccent: '#1F4D3A',
    defaultQrPlacement: 'back_split',
    defaultBackBgColor: '#F7F5F2',
    defaultBackAccent: '#1F4D3A',
    defaultBackIsGradient: false,
    defaultBackGradientAngle: 135,
    defaultBackGradientEnd: '#EFECE6',
    defaultBackPattern: 'none',
  },
  {
    id: 'tech-slate',
    name: 'Developer Dark',
    category: 'Tech',
    badge: 'Modern',
    description: 'Deep obsidian finish with monospace headings, subtle architectural grid texture, emerald accents, and scannable QR back.',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'JetBrains Mono', monospace",
    defaultFontBody: "'Inter', sans-serif",
    defaultBgColor: '#090D16',
    defaultIsGradient: false,
    defaultTextPrimary: '#F8FAFC',
    defaultTextSecondary: '#94A3B8',
    defaultAccent: '#10B981',
    defaultQrPlacement: 'back_hero',
    defaultPattern: 'grid',
    defaultBackBgColor: '#05070B',
    defaultBackAccent: '#10B981',
    defaultBackIsGradient: false,
    defaultBackGradientAngle: 135,
    defaultBackGradientEnd: '#090D16',
    defaultBackPattern: 'grid',
  },
  {
    id: 'duotone',
    name: 'Color-Block Studio',
    category: 'Creative',
    badge: 'Bold',
    description: 'Warm alabaster studio layout with terracotta color-blocking, geometric sans hierarchy, and a deep espresso split back.',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'Space Grotesk', sans-serif",
    defaultFontBody: "'Plus Jakarta Sans', sans-serif",
    defaultBgColor: '#FBF9F6',
    defaultIsGradient: false,
    defaultGradientAngle: 135,
    defaultGradientEnd: '#F3EFEA',
    defaultTextPrimary: '#18181B',
    defaultTextSecondary: '#57534E',
    defaultAccent: '#C2410C',
    defaultQrPlacement: 'back_split',
    defaultBackBgColor: '#1C1917',
    defaultBackAccent: '#FB923C',
    defaultBackIsGradient: false,
    defaultBackGradientAngle: 135,
    defaultBackGradientEnd: '#292524',
    defaultBackPattern: 'none',
  },
  {
    id: 'luxury-serif',
    name: 'Editorial Serif Luxe',
    category: 'Luxury',
    description: 'Warm ecru cotton stock with editorial serif titles, champagne gold framing, and an espresso-gold presentation back.',
    defaultOrientation: 'landscape',
    defaultDimension: 'eu_standard',
    defaultFontHeading: "'Playfair Display', Georgia, serif",
    defaultFontBody: "'Inter', sans-serif",
    defaultBgColor: '#F6F1E9',
    defaultIsGradient: false,
    defaultTextPrimary: '#1F1A17',
    defaultTextSecondary: '#6B5E53',
    defaultAccent: '#A67C37',
    defaultQrPlacement: 'back_hero',
    defaultBackBgColor: '#1F1A17',
    defaultBackAccent: '#D4AF37',
    defaultBackIsGradient: false,
    defaultBackGradientAngle: 135,
    defaultBackGradientEnd: '#2C2420',
    defaultBackPattern: 'none',
  },
  {
    id: 'qr-hero',
    name: 'Scan-First Networking',
    category: 'Popular',
    badge: 'Networking',
    description: 'Engineered for high-volume networking: deep slate identity front paired with a stark white high-contrast QR hero back.',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'Outfit', sans-serif",
    defaultFontBody: "'Inter', sans-serif",
    defaultBgColor: '#0F172A',
    defaultIsGradient: false,
    defaultTextPrimary: '#FFFFFF',
    defaultTextSecondary: '#94A3B8',
    defaultAccent: '#38BDF8',
    defaultQrPlacement: 'back_hero',
    defaultBackBgColor: '#FFFFFF',
    defaultBackAccent: '#0F172A',
    defaultBackIsGradient: false,
    defaultBackGradientAngle: 135,
    defaultBackGradientEnd: '#F1F5F9',
    defaultBackPattern: 'none',
  },
  {
    id: 'editorial-split',
    name: 'Warm Organic Studio',
    category: 'Creative',
    badge: 'New',
    description: 'Asymmetric soft-linen studio split with deep forest typography, muted sage details, and a botanical forest split back.',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'Outfit', sans-serif",
    defaultFontBody: "'Inter', sans-serif",
    defaultBgColor: '#EFECE6',
    defaultIsGradient: false,
    defaultTextPrimary: '#1E352D',
    defaultTextSecondary: '#4A6157',
    defaultAccent: '#2D5A47',
    defaultQrPlacement: 'back_split',
    defaultPattern: 'none',
    defaultBackBgColor: '#1E352D',
    defaultBackAccent: '#A7F3D0',
    defaultBackIsGradient: false,
    defaultBackGradientAngle: 135,
    defaultBackGradientEnd: '#142620',
    defaultBackPattern: 'none',
  },
  {
    id: 'modern-luxury',
    name: 'Modern Luxury',
    category: 'Luxury',
    badge: 'New',
    description: 'Warm ivory front with architectural corner rule, diamond monogram, and deep forest-gold back.',
    defaultOrientation: 'landscape',
    defaultDimension: 'us_standard',
    defaultFontHeading: "'Playfair Display', Georgia, serif",
    defaultFontBody: "'Inter', sans-serif",
    defaultBgColor: '#F7F5EF',
    defaultIsGradient: false,
    defaultTextPrimary: '#202722',
    defaultTextSecondary: '#5C574F',
    defaultAccent: '#795B31',
    defaultQrPlacement: 'back_split',
    defaultBackBgColor: '#17231E',
    defaultBackAccent: '#D7B87C',
    defaultBackIsGradient: false,
    defaultBackGradientAngle: 135,
    defaultBackGradientEnd: '#17231E',
    defaultBackPattern: 'none',
  },
];

/**
 * Default starter card data.
 */
export const DEFAULT_CARD_DATA: VisitingCardData = {
  title: 'My Business Card',
  templateId: 'executive',
  dimensionStandard: 'us_standard',
  orientation: 'landscape',

  fullName: 'Alex Vance',
  jobTitle: 'Head of Engineering & AI',
  department: 'Product Systems',

  companyName: 'Apex Innovations Inc.',
  tagline: 'Designing the Autonomous Future',
  logoUrl: '',

  phone: '+1 (555) 234-5678',
  email: 'alex.vance@apexinnovations.io',
  website: 'apexinnovations.io',
  address: '450 Mission St, San Francisco, CA',
  linkedin: 'linkedin.com/in/alexvance',
  github: 'github.com/alexvance',
  twitter: '@alexvance_ai',

  qrMode: 'dynamic_vcard',
  qrPlacement: 'back_hero',
  qrSizeMm: 24,
  qrCtaText: 'Scan to save contact',

  fontFamilyHeading: "'Plus Jakarta Sans', sans-serif",
  fontFamilyBody: "'Inter', sans-serif",
  fontScale: 1.0,
  letterSpacing: 'normal',
  textTransform: 'none',

  backgroundColor: '#FAF8F4',
  isGradient: false,
  gradientAngle: 135,
  gradientEndColor: '#F1EDE4',
  patternOverlay: 'none',
  patternOpacity: 0.08,

  textColorPrimary: '#111827',
  textColorSecondary: '#4B5563',
  accentColor: '#1E3A8A',
  cardBorderEnabled: false,
  cardBorderColor: '#1E3A8A',

  backBackgroundColor: '#0F172A',
  backIsGradient: false,
  backGradientAngle: 135,
  backGradientEndColor: '#1E293B',
  backPatternOverlay: 'none',
  backAccentColor: '#93C5FD',
};

/**
 * Calculate WCAG contrast ratio between text and background.
 */
export function getLuminance(hex: string): number {
  const cleanHex = hex.replace('#', '');
  if (cleanHex.length !== 6 && cleanHex.length !== 3) return 0.5;
  
  const r = parseInt(cleanHex.length === 3 ? cleanHex[0] + cleanHex[0] : cleanHex.substring(0, 2), 16) / 255;
  const g = parseInt(cleanHex.length === 3 ? cleanHex[1] + cleanHex[1] : cleanHex.substring(2, 4), 16) / 255;
  const b = parseInt(cleanHex.length === 3 ? cleanHex[2] + cleanHex[2] : cleanHex.substring(4, 6), 16) / 255;

  const a = [r, g, b].map((v) => {
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  try {
    const l1 = getLuminance(fgHex);
    const l2 = getLuminance(bgHex);
    const brightest = Math.max(l1, l2);
    const darkest = Math.min(l1, l2);
    return (brightest + 0.05) / (darkest + 0.05);
  } catch {
    return 4.5;
  }
}

export function getContrastRating(ratio: number): { score: 'AAA' | 'AA' | 'FAIL'; text: string; color: string } {
  if (ratio >= 7.0) {
    return { score: 'AAA', text: 'Excellent Contrast (AAA)', color: '#10B981' };
  } else if (ratio >= 4.5) {
    return { score: 'AA', text: 'Good Contrast (AA)', color: '#3B82F6' };
  } else {
    return { score: 'FAIL', text: 'Low Contrast Warning', color: '#EF4444' };
  }
}
