/**
 * Visiting Card Maker - Type Definitions
 * Supports fixed-slot semantic layouts, dual-sided cards,
 * print-ready standards, typography systems, and QR code integration.
 */

export type CardDimensionStandard = 'us_standard' | 'eu_standard' | 'square';
export type CardOrientation = 'landscape' | 'portrait';
export type CardSide = 'front' | 'back';
export type CardTemplateCategory = 'All' | 'Popular' | 'Corporate' | 'Minimal' | 'Tech' | 'Creative' | 'Luxury' | 'Custom';
export type QRIntegrationMode = 'dynamic_vcard' | 'offline_mecard' | 'custom_studio' | 'website_url';
export type QRPlacement = 'back_hero' | 'back_split' | 'front_corner' | 'front_inline' | 'none';
export type PatternOverlayType = 'none' | 'dots' | 'grid' | 'stripes' | 'geometric';

export interface DimensionConfig {
  name: string;
  widthMm: number;
  heightMm: number;
  widthIn: number;
  heightIn: number;
  bleedMm: number; // typically 3.175mm (0.125 in)
  safeMarginMm: number; // typically 3.175mm inside trim line
}

export interface VisitingCardData {
  id?: string;
  title: string;
  templateId: string;
  dimensionStandard: CardDimensionStandard;
  orientation: CardOrientation;

  // Identity & Role
  fullName: string;
  jobTitle: string;
  department?: string;

  // Brand & Company
  companyName: string;
  tagline?: string;
  logoUrl?: string;

  // Contact Details
  phone: string;
  email: string;
  website: string;
  address?: string;
  photoUrl?: string;
  linkedin?: string;
  github?: string;
  twitter?: string;

  // QR Code Integration
  qrMode: QRIntegrationMode;
  qrPlacement: QRPlacement;
  qrSizeMm: number; // recommended 20mm - 32mm
  qrCtaText: string; // e.g. "Scan to save contact" or "Scan to connect"
  qrCustomDataUrl?: string; // Data URL if imported from Studio
  dynamicBridgeId?: string; // ID for /c/:id short bridge if generated

  // Typography & Styling
  fontFamilyHeading: string;
  fontFamilyBody: string;
  fontScale: number; // 0.85 to 1.15
  letterSpacing: 'normal' | 'wide' | 'expanded';
  textTransform: 'none' | 'uppercase' | 'capitalize';

  // Colors & Background
  backgroundColor: string;
  isGradient: boolean;
  gradientAngle: number;
  gradientEndColor: string;
  patternOverlay: PatternOverlayType;
  patternOpacity: number; // 0.05 to 0.3

  // Text & Accent Colors
  textColorPrimary: string;
  textColorSecondary: string;
  accentColor: string;
  cardBorderEnabled: boolean;
  cardBorderColor: string;

  // Back side specific options
  backBackgroundColor?: string;
  backIsGradient?: boolean;
  backGradientAngle?: number;
  backGradientEndColor?: string;
  backPatternOverlay?: PatternOverlayType;
  backAccentColor?: string;
}

export interface CardTemplateConfig {
  id: string;
  name: string;
  category: CardTemplateCategory;
  badge?: string;
  description: string;
  defaultOrientation: CardOrientation;
  defaultDimension: CardDimensionStandard;
  
  // Suggested defaults
  defaultFontHeading: string;
  defaultFontBody: string;
  defaultBgColor: string;
  defaultIsGradient?: boolean;
  defaultGradientAngle?: number;
  defaultGradientEnd?: string;
  defaultTextPrimary: string;
  defaultTextSecondary: string;
  defaultAccent: string;
  defaultQrPlacement: QRPlacement;
  defaultPattern?: PatternOverlayType;

  // Back side defaults
  defaultBackBgColor?: string;
  defaultBackAccent?: string;
  defaultBackIsGradient?: boolean;
  defaultBackGradientAngle?: number;
  defaultBackGradientEnd?: string;
  defaultBackPattern?: PatternOverlayType;

  previewThumbnail?: string;
}

export interface CustomHtmlTemplate {
  id: string;
  name: string;
  description?: string;
  category: CardTemplateCategory;
  frontHtml: string;
  backHtml: string;
  customCss?: string;
  defaultOrientation: CardOrientation;
  defaultDimension: CardDimensionStandard;
  defaultFontHeading: string;
  defaultFontBody: string;
  defaultBgColor: string;
  defaultTextPrimary: string;
  defaultTextSecondary: string;
  defaultAccent: string;
  createdAt: string;
  updatedAt: string;
}

export type ExportFormat = 'single_pdf' | 'sheet_pdf' | 'png_front' | 'png_back' | 'html';
export type SheetPaperSize = 'letter' | 'a4';

export interface ExportPdfOptions {
  format: 'single_pdf' | 'sheet_pdf';
  paperSize: SheetPaperSize;
  includeBleed: boolean;
  includeCropMarks: boolean;
  duplexMode: boolean; // Front & back on sheet
  cardsPerPage: 8 | 10;
}

export type CardElementId =
  | 'logo'
  | 'company'
  | 'tagline'
  | 'fullName'
  | 'jobTitle'
  | 'department'
  | 'contacts'
  | 'qr'
  | 'backBrand'
  | 'backTagline'
  | 'backContact';

export type ContactFieldKey =
  | 'phone'
  | 'email'
  | 'website'
  | 'address'
  | 'linkedin'
  | 'github'
  | 'twitter';

export interface ElementStyleOverride {
  visible?: boolean;
  locked?: boolean;
  offsetXMm?: number;
  offsetYMm?: number;
  fontSizePt?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  letterSpacing?: 'normal' | 'wide' | 'expanded';
  textTransform?: 'none' | 'uppercase' | 'capitalize';
}

export interface VisitingCardDocumentV2 extends VisitingCardData {
  schemaVersion: 2;
  elements: Partial<Record<CardElementId, ElementStyleOverride>>;
  logoSizeMm?: number;
  visibleContactFields?: ContactFieldKey[];
}

export type PreflightSeverity = 'error' | 'warning';

export type PreflightIssueCode =
  | 'OUTSIDE_SAFE_ZONE'
  | 'CLIPPED'
  | 'OVERLAP'
  | 'MIN_FONT_SIZE'
  | 'LOW_CONTRAST'
  | 'QR_TOO_SMALL'
  | 'MISSING_BRIDGE';

export interface PreflightIssue {
  severity: PreflightSeverity;
  side: CardSide;
  elementId?: CardElementId;
  field: string;
  code: PreflightIssueCode;
  message: string;
}
