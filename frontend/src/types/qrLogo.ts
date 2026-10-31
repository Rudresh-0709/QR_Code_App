export type FillMode = 'seamless_tiled_fill' | 'seamless_staggered_fill' | 'scaled_density_variants' | 'fitted_single_qr';
export type GenerationMode = 'artistic' | 'balanced' | 'scan_priority';
export type RegionColorMode = 'vertical_gradient' | 'upper_lower';
export type ModuleStyle = 'rounded' | 'square';
export type ArtisticModuleStyle = 'square' | 'rounded' | 'soft_rounded' | 'extra_rounded' | 'dots' | 'classy';
export type FinderPatternStyle = 'square' | 'rounded' | 'circular';
export type DownloadFormat = 'png' | 'jpeg' | 'webp' | 'svg' | 'pdf';
export type PayloadMode = 'url' | 'vcard';

export type StudioMode = 'center_logo' | 'shape_silhouette' | 'classic_styled';
export type ContentType = 'url' | 'vcard' | 'wifi' | 'whatsapp' | 'email' | 'phone' | 'sms' | 'text' | (string & {});
export type CenterStylePreset = 'badge' | 'watermark_dots';
export type LogoShape = 'circle' | 'rounded_rect' | 'square' | 'raw';
export type CTAFrameStyle = 'none' | 'bottom_badge' | 'top_ribbon' | 'minimal_box' | 'phone_frame';

export interface WiFiData {
  ssid: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  password?: string;
  hidden?: boolean;
}

export interface WhatsAppData {
  phone: string;
  message?: string;
}

export interface EmailData {
  email: string;
  subject?: string;
  body?: string;
}

export interface SMSData {
  phone: string;
  message?: string;
}

export interface CenterLogoConfig {
  centerStyle: CenterStylePreset;
  logoShape: LogoShape;
  logoSizeRatio: number; // 0.15 - 0.35
  logoPaddingModules: number; // 0.0 - 4.0
  logoBorderColor?: string;
  logoBorderWidthPx?: number;
  moduleScale: number; // 0.20 - 1.0
  trimPadding?: boolean;
  fitMode?: 'contain' | 'crop';
  clipArtwork?: boolean;
  qrVersion?: number;
}

export interface CTAFrameConfig {
  frameStyle: CTAFrameStyle;
  ctaText: string;
  ctaTextColor: string;
  ctaFrameBgColor: string;
}

export interface DynamicQRItem {
  id: number;
  slug: string;
  title: string;
  content_type?: string;
  destination_url: string;
  content_data?: any;
  short_url: string;
  tier: 'free' | 'pro';
  is_active: boolean;
  total_scans: number;
  created_at: string;
  updated_at: string;
}

export interface AnalyticsBreakdown {
  name: string;
  count: number;
  percentage: number;
}

export interface ScanTimelinePoint {
  date: string;
  scans: number;
}

export interface RecentScanRecord {
  id: number;
  scanned_at: string;
  device_type: string;
  os: string;
  browser: string;
  country: string;
  city: string;
}

export interface DynamicAnalyticsData {
  slug: string;
  title: string;
  destination_url: string;
  tier: string;
  is_active: boolean;
  created_at: string;
  total_scans: number;
  unique_scans: number;
  daily_timeline: ScanTimelinePoint[];
  devices: AnalyticsBreakdown[];
  operating_systems: AnalyticsBreakdown[];
  browsers: AnalyticsBreakdown[];
  top_countries: AnalyticsBreakdown[];
  recent_scans: RecentScanRecord[];
}

export interface VCardContactData {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  company: string;
  jobTitle: string;
  website: string;
  address: string;
}

export type BodyShapeStyle =
  | 'square'
  | 'rounded'
  | 'dots'
  | 'soft_dots'
  | 'connected'
  | 'vertical_bars'
  | 'horizontal_bars'
  | 'diamond'
  | 'classy'
  | 'classy_rounded'
  | 'organic'
  | 'mosaic'
  | 'star'
  | 'fluid_organic';

export type EyeFrameStyle =
  | 'square'
  | 'rounded'
  | 'circle'
  | 'rounded_octagon'
  | 'soft_square'
  | 'thick_circular'
  | 'dotted_square'
  | 'smooth_organic'
  | 'decorative_geometric';

export type EyeBallStyle =
  | 'square'
  | 'rounded'
  | 'circle'
  | 'diamond'
  | 'soft_circle'
  | 'rounded_diamond'
  | 'hexagon'
  | 'organic';

export type ColorMode = 'custom' | 'original_image';
export type CustomColorType = 'gradient' | 'solid';
export type GradientType = 'linear' | 'radial' | 'diagonal' | 'horizontal' | 'vertical';

export interface GradientStop {
  id?: string;
  offset: number; // 0.0 to 1.0
  color: string; // hex color #RRGGBB
}

export interface QRLogoConfig {
  payload: string;
  payloadMode?: PayloadMode;
  vcardData?: VCardContactData;
  skipScanValidation?: boolean;
  tileSize: number;
  outputResolution: number;
  smoothing: boolean;
  gradientEnabled: boolean;
  gradientColorStart: string;
  gradientColorEnd: string;
  gradientBgStart: string;
  gradientBgEnd: string;
  regionColorMode: RegionColorMode;
  foregroundColor: string;
  backgroundColor: string;
  transparentBackground: boolean;
  edgeSmoothing: boolean;
  mode: FillMode;
  density: number;
  staggerRows: boolean;
  rowOffset: number;
  style: ModuleStyle;
  artisticStyle: ArtisticModuleStyle;
  finderStyle: FinderPatternStyle;
  roundFinderPatterns: boolean;
  qrRounding: number;
  maskSmoothingStrength: number;
  alphaThreshold: number;
  downloadFormat: DownloadFormat;

  // Spacing & Module Layout
  moduleSpacing?: number;
  tileSpacing?: number;

  // Generation & Scan Optimization Modes
  generationMode: GenerationMode;
  scanOptimizationEnabled: boolean;
  autoFunctionalRegion: boolean;

  // Advanced Independent Shapes
  bodyStyle: BodyShapeStyle;
  bodyRounding: number;
  eyeFrameStyle: EyeFrameStyle;
  eyeBallStyle: EyeBallStyle;

  // Color Mode & Custom Colors
  colorMode: ColorMode;
  customColorType: CustomColorType;
  solidColor: string;
  gradientType: GradientType;
  gradientAngle: number;
  gradientStops: GradientStop[];

  // Mode 1: Original Image Colors adjustments
  originalColorSaturation: number;
  originalColorBrightness: number;
  originalColorContrast: number;
  originalColorSmoothing: number;

  // SaaS Studio & Center Logo Additions
  studioMode?: StudioMode;
  contentType?: ContentType;
  contentData?: import("./content").ContentData;
  errorCorrection?: "L" | "M" | "Q" | "H";
  isDynamic?: boolean;
  dynamicSlug?: string;
  dynamicTitle?: string;
  dynamicTier?: 'free' | 'pro';
  dynamicShortUrl?: string;
  dynamicContentKey?: string;
  dynamicScans?: number;

  // Short URL Bridge for vCard
  useShortUrlBridge?: boolean;
  bridgeId?: string;
  bridgeShortUrl?: string;
  bridgeError?: string | null;
  wifiData?: WiFiData;
  whatsappData?: WhatsAppData;
  emailData?: EmailData;
  smsData?: SMSData;
  plainText?: string;
  eyeFrameColor?: string;
  eyeBallColor?: string;
  centerLogoConfig?: CenterLogoConfig;
  ctaFrameConfig?: CTAFrameConfig;

  // Background Removal Middleware
  autoRemoveBackground?: boolean;
  removeBackgroundColor?: string;
  backgroundColorTolerance?: number;
  invertSilhouette?: boolean;

  // Fitted Single QR Controls
  fitPositionX?: number;
  fitPositionY?: number;
  fitScale?: number;
  fitQuietZone?: number;
  fillerDensity?: number;
  fillerOpacity?: number;
  tightBorder?: boolean;
}

export interface MaskPreviewResponse {
  success: boolean;
  detected_bg_color: string;
  detected_bg_rgb: [number, number, number];
  coverage_percent: number;
  cleaned_image_base64: string;
}

export interface TileSizeLimits {
  minTileSize: number;
  maxTileSize: number;
  recommendedTileSize: number;
  minExplanation: string;
  maxExplanation: string;
  symbolModules: number;
  qrVersion?: number;
}

export interface MultiQRReport {
  payload: string;
  output_size: [number, number];
  qr_version: number;
  error_correction: string;
  mode: string;
  render_style: string;
  qr_rounding: number;
  tile_size_px: number;
  module_px: number;
  qr_count: number;
  complete_tile_count: number;
  partial_tile_count: number;
  coverage_percent: number;
  boundary_violations: number;
  scan_status: string;
  decoder_names: string[];
  limitations: string[];
  gradient_enabled?: boolean;
  staggered_rows?: boolean;
  body_style?: string;
  eye_frame_style?: string;
  eye_ball_style?: string;
  color_mode?: string;
  custom_color_type?: string;
  gradient_type?: string;
  generation_mode?: GenerationMode;
  whole_image_scannable?: boolean;
  crop_scannable?: boolean;
  multiscale_scannable?: boolean;
  blur_resilient?: boolean;
  robustness_score?: number;
  functional_regions?: Array<{
    x: number;
    y: number;
    size_px: number;
    module_px: number;
    quiet_zone_modules: number;
    version: number;
    error_correction: string;
  }>;
  shape_analysis?: Record<string, any>;
  center_style?: string;
  reported_adjustments?: string[];
  occluded_data_modules?: number;
  total_data_modules?: number;
  occlusion_percent?: number;
  occlusion_is_recovery_budget?: false;
  decoders_tested?: string[];
  decoders_passed?: string[];
  rotation_resilient?: boolean;
  simulated_camera_scannable?: boolean;
  requested_settings?: Record<string, any>;
  applied_settings?: Record<string, any>;
  svg_data?: string;
  validation?: import("./content").ScanValidation;
  scannable?: boolean;
}

export interface QRLogoGenerationResult {
  artifact_id: string;
  artifact_fingerprint: string;
  artifact_expires_in: number;
  success: boolean;
  image_base64: string;
  debug_image_base64: string;
  svg_data?: string;
  report: MultiQRReport;
  generation_time_ms: number;
}

export interface PresetPalette {
  name: string;
  description: string;
  gradientColorStart: string;
  gradientColorEnd: string;
  gradientBgStart: string;
  gradientBgEnd: string;
}

export interface ArtisticPreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  iconName: string;
  settings: Partial<QRLogoConfig>;
}

export const COLOR_PRESETS: PresetPalette[] = [
  {
    name: 'Pink & Green (Default)',
    description: 'Vibrant signature lotus palette with high scanner contrast',
    gradientColorStart: '#A71550',
    gradientColorEnd: '#145A3A',
    gradientBgStart: '#FFF0F6',
    gradientBgEnd: '#EDF7EF',
  },
  {
    name: 'Royal Indigo & Cyan',
    description: 'Deep navy to electric cyan modern tech gradient',
    gradientColorStart: '#1E1B4B',
    gradientColorEnd: '#0E7490',
    gradientBgStart: '#EEF2FF',
    gradientBgEnd: '#ECFEFF',
  },
  {
    name: 'Sunset Coral & Purple',
    description: 'Rich berry purple to bold sunset crimson',
    gradientColorStart: '#581C87',
    gradientColorEnd: '#9F1239',
    gradientBgStart: '#FAF5FF',
    gradientBgEnd: '#FFF1F2',
  },
  {
    name: 'Emerald & Gold Dark',
    description: 'Forest green to rich burnt umber',
    gradientColorStart: '#064E3B',
    gradientColorEnd: '#78350F',
    gradientBgStart: '#ECFDF5',
    gradientBgEnd: '#FEF3C7',
  },
  {
    name: 'Monochrome Classic',
    description: 'Crisp black modules on clean pure white',
    gradientColorStart: '#111827',
    gradientColorEnd: '#111827',
    gradientBgStart: '#FFFFFF',
    gradientBgEnd: '#FFFFFF',
  },
];

export const ARTISTIC_PRESETS: ArtisticPreset[] = [
  {
    id: 'lotus_signature',
    name: 'Lotus Signature',
    badge: 'Popular',
    description: 'Signature pink-green gradient with balanced rounded tiles',
    iconName: 'Flower2',
    settings: {
      artisticStyle: 'rounded',
      style: 'rounded',
      qrRounding: 0.24,
      finderStyle: 'rounded',
      roundFinderPatterns: true,
      gradientEnabled: true,
      gradientColorStart: '#A71550',
      gradientColorEnd: '#145A3A',
      gradientBgStart: '#FFF0F6',
      gradientBgEnd: '#EDF7EF',
      mode: 'seamless_tiled_fill',
      staggerRows: false,
      smoothing: true,
      edgeSmoothing: true,
    },
  },
  {
    id: 'standard_crisp',
    name: 'Standard Crisp',
    badge: 'High Precision',
    description: 'Classic high-contrast square modules for sharp technical scanning',
    iconName: 'Square',
    settings: {
      artisticStyle: 'square',
      style: 'square',
      qrRounding: 0.0,
      finderStyle: 'square',
      roundFinderPatterns: false,
      gradientEnabled: false,
      foregroundColor: '#000000',
      backgroundColor: '#FFFFFF',
      mode: 'seamless_tiled_fill',
      staggerRows: false,
      smoothing: false,
      edgeSmoothing: true,
    },
  },
  {
    id: 'organic_rounded',
    name: 'Organic Rounded',
    badge: 'Smooth',
    description: 'Soft rounded modules with emerald to deep earth gradient',
    iconName: 'Sparkles',
    settings: {
      artisticStyle: 'rounded',
      style: 'rounded',
      qrRounding: 0.30,
      finderStyle: 'rounded',
      roundFinderPatterns: true,
      gradientEnabled: true,
      gradientColorStart: '#064E3B',
      gradientColorEnd: '#78350F',
      gradientBgStart: '#ECFDF5',
      gradientBgEnd: '#FEF3C7',
      mode: 'seamless_tiled_fill',
      staggerRows: false,
      smoothing: true,
      edgeSmoothing: true,
    },
  },
  {
    id: 'smooth_elegance',
    name: 'Smooth Elegance',
    badge: 'Premium',
    description: 'Sleek royal indigo palette with subtle corner softening',
    iconName: 'Crown',
    settings: {
      artisticStyle: 'classy',
      style: 'rounded',
      qrRounding: 0.20,
      finderStyle: 'rounded',
      roundFinderPatterns: true,
      gradientEnabled: true,
      gradientColorStart: '#1E1B4B',
      gradientColorEnd: '#0E7490',
      gradientBgStart: '#EEF2FF',
      gradientBgEnd: '#ECFEFF',
      mode: 'seamless_tiled_fill',
      maskSmoothingStrength: 6,
      smoothing: true,
      edgeSmoothing: true,
    },
  },
  {
    id: 'artistic_dots',
    name: 'Artistic Dots',
    badge: 'Creative',
    description: 'Circular bubble modules with staggered offset tiling',
    iconName: 'CircleDot',
    settings: {
      artisticStyle: 'dots',
      style: 'rounded',
      qrRounding: 0.50,
      finderStyle: 'circular',
      roundFinderPatterns: true,
      gradientEnabled: true,
      gradientColorStart: '#581C87',
      gradientColorEnd: '#9F1239',
      gradientBgStart: '#FAF5FF',
      gradientBgEnd: '#FFF1F2',
      mode: 'seamless_staggered_fill',
      staggerRows: true,
      smoothing: true,
      edgeSmoothing: true,
    },
  },
  {
    id: 'dense_fill',
    name: 'Dense Micro-Fill',
    badge: 'High Detail',
    description: 'Smaller compact tiles filling fine silhouette silhouettes',
    iconName: 'Grid',
    settings: {
      artisticStyle: 'soft_rounded',
      style: 'rounded',
      qrRounding: 0.16,
      finderStyle: 'rounded',
      roundFinderPatterns: true,
      gradientEnabled: true,
      gradientColorStart: '#0F172A',
      gradientColorEnd: '#0F766E',
      gradientBgStart: '#F1F5F9',
      gradientBgEnd: '#F0FDFA',
      mode: 'seamless_tiled_fill',
      density: 1.1,
      smoothing: true,
      edgeSmoothing: true,
    },
  },
  {
    id: 'sunset_glow',
    name: 'Sunset Glow',
    badge: 'Warm Tone',
    description: 'Berry to fiery amber gradient with smooth curves',
    iconName: 'Sun',
    settings: {
      artisticStyle: 'extra_rounded',
      style: 'rounded',
      qrRounding: 0.38,
      finderStyle: 'rounded',
      roundFinderPatterns: true,
      gradientEnabled: true,
      gradientColorStart: '#9D174D',
      gradientColorEnd: '#B45309',
      gradientBgStart: '#FDF2F8',
      gradientBgEnd: '#FEF3C7',
      mode: 'seamless_tiled_fill',
      staggerRows: false,
      smoothing: true,
      edgeSmoothing: true,
    },
  },
  {
    id: 'high_contrast',
    name: 'High Contrast Modern',
    badge: 'Scannability First',
    description: 'Pure black & white rounded modules with sharp square finders',
    iconName: 'Contrast',
    settings: {
      artisticStyle: 'soft_rounded',
      style: 'rounded',
      qrRounding: 0.18,
      finderStyle: 'square',
      roundFinderPatterns: false,
      gradientEnabled: false,
      foregroundColor: '#000000',
      backgroundColor: '#FFFFFF',
      mode: 'seamless_tiled_fill',
      staggerRows: false,
      smoothing: true,
      edgeSmoothing: true,
    },
  },
];
