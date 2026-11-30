import type {
  BodyShapeStyle,
  EyeFrameStyle,
  EyeBallStyle,
  ArtisticModuleStyle,
  GradientType,
  QRLogoConfig,
} from '../types/qrLogo';

export type TemplateCategory = 'All' | 'Popular' | 'Luxury' | 'Tech' | 'Corporate' | 'Creative' | 'Minimal';

export interface StyleTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  badge?: string;
  description: string;
  foregroundColor: string;
  backgroundColor: string;
  eyeFrameColor: string;
  eyeBallColor: string;
  bodyStyle: BodyShapeStyle;
  eyeFrameStyle: EyeFrameStyle;
  eyeBallStyle: EyeBallStyle;
  bodyRounding: number;
  artisticStyle?: ArtisticModuleStyle;
  isGradient?: boolean;
  gradientType?: GradientType;
  gradientStart?: string;
  gradientEnd?: string;
}

export const TEMPLATES: StyleTemplate[] = [
  {
    id: 'forest-brand',
    name: 'Forest Brand',
    category: 'Popular',
    badge: 'Popular',
    description: 'Signature deep forest green with vibrant mint emerald eyes and circular dots',
    foregroundColor: '#1F3D25',
    backgroundColor: '#FFFFFF',
    eyeFrameColor: '#2FBF5B',
    eyeBallColor: '#1F3D25',
    bodyStyle: 'dots',
    eyeFrameStyle: 'rounded',
    eyeBallStyle: 'rounded',
    bodyRounding: 0.5,
    artisticStyle: 'dots',
  },
  {
    id: 'midnight-slate',
    name: 'Midnight Slate',
    category: 'Tech',
    badge: 'Modern',
    description: 'Deep obsidian navy modules with luminous azure circular eye finders',
    foregroundColor: '#0B1120',
    backgroundColor: '#FFFFFF',
    eyeFrameColor: '#0284C7',
    eyeBallColor: '#0B1120',
    bodyStyle: 'rounded',
    eyeFrameStyle: 'circle',
    eyeBallStyle: 'circle',
    bodyRounding: 0.32,
    artisticStyle: 'rounded',
  },
  {
    id: 'corporate-crisp',
    name: 'Corporate Crisp',
    category: 'Corporate',
    badge: 'High Precision',
    description: 'Sharp architectural charcoal square modules with maximum contrast and standard finders',
    foregroundColor: '#18181B',
    backgroundColor: '#FFFFFF',
    eyeFrameColor: '#18181B',
    eyeBallColor: '#18181B',
    bodyStyle: 'square',
    eyeFrameStyle: 'square',
    eyeBallStyle: 'square',
    bodyRounding: 0.0,
    artisticStyle: 'square',
  },
  {
    id: 'royal-gold-onyx',
    name: 'Royal Gold & Onyx',
    category: 'Luxury',
    badge: 'Premium',
    description: 'Velvet onyx with radiant metallic gold eyes and diamond facet modules',
    foregroundColor: '#0F172A',
    backgroundColor: '#FFFDF7',
    eyeFrameColor: '#D97706',
    eyeBallColor: '#B45309',
    bodyStyle: 'diamond',
    eyeFrameStyle: 'soft_square',
    eyeBallStyle: 'diamond',
    bodyRounding: 0.2,
    artisticStyle: 'classy',
  },
  {
    id: 'cyberpunk-neon',
    name: 'Cyberpunk Neon',
    category: 'Tech',
    badge: 'Gradient',
    description: 'Vivid violet-to-cyan gradient with high-tech concentric circular eye finders',
    foregroundColor: '#4C1D95',
    backgroundColor: '#F8FAFC',
    eyeFrameColor: '#06B6D4',
    eyeBallColor: '#7C3AED',
    bodyStyle: 'classy',
    eyeFrameStyle: 'thick_circular',
    eyeBallStyle: 'circle',
    bodyRounding: 0.28,
    artisticStyle: 'classy',
    isGradient: true,
    gradientType: 'vertical',
    gradientStart: '#4C1D95',
    gradientEnd: '#06B6D4',
  },
  {
    id: 'sunset-horizon',
    name: 'Sunset Horizon',
    category: 'Creative',
    badge: 'Warm Glow',
    description: 'Fiery berry crimson to warm amber sunset gradient with soft floating dots',
    foregroundColor: '#9F1239',
    backgroundColor: '#FFFBEB',
    eyeFrameColor: '#EA580C',
    eyeBallColor: '#9F1239',
    bodyStyle: 'soft_dots',
    eyeFrameStyle: 'rounded',
    eyeBallStyle: 'circle',
    bodyRounding: 0.45,
    artisticStyle: 'dots',
    isGradient: true,
    gradientType: 'vertical',
    gradientStart: '#9F1239',
    gradientEnd: '#D97706',
  },
  {
    id: 'sakura-blossom',
    name: 'Sakura Blossom',
    category: 'Creative',
    badge: 'Artistic',
    description: 'Rich imperial plum with blossom rose finder rings on a delicate petal canvas',
    foregroundColor: '#581C87',
    backgroundColor: '#FFF1F2',
    eyeFrameColor: '#EC4899',
    eyeBallColor: '#BE185D',
    bodyStyle: 'organic',
    eyeFrameStyle: 'rounded',
    eyeBallStyle: 'rounded',
    bodyRounding: 0.38,
    artisticStyle: 'soft_rounded',
  },
  {
    id: 'nordic-frost',
    name: 'Nordic Frost',
    category: 'Minimal',
    badge: 'Fresh',
    description: 'Deep fjord teal modules with glacial sky accents and interconnected flow',
    foregroundColor: '#0E7490',
    backgroundColor: '#F0FDFA',
    eyeFrameColor: '#0284C7',
    eyeBallColor: '#0F766E',
    bodyStyle: 'connected',
    eyeFrameStyle: 'soft_square',
    eyeBallStyle: 'circle',
    bodyRounding: 0.24,
    artisticStyle: 'rounded',
  },
  {
    id: 'terracotta-warmth',
    name: 'Terracotta Warmth',
    category: 'Popular',
    badge: 'Organic',
    description: 'Warm Mediterranean terracotta with burnt sienna octagon frames and cream paper background',
    foregroundColor: '#7C2D12',
    backgroundColor: '#FFF7ED',
    eyeFrameColor: '#C2410C',
    eyeBallColor: '#7C2D12',
    bodyStyle: 'rounded',
    eyeFrameStyle: 'rounded_octagon',
    eyeBallStyle: 'rounded',
    bodyRounding: 0.3,
    artisticStyle: 'rounded',
  },
  {
    id: 'obsidian-minimal',
    name: 'Obsidian Minimal',
    category: 'Minimal',
    badge: 'Subtle',
    description: 'Monochromatic carbon black with soft rounded eye markers and refined proportions',
    foregroundColor: '#111827',
    backgroundColor: '#FFFFFF',
    eyeFrameColor: '#374151',
    eyeBallColor: '#111827',
    bodyStyle: 'classy_rounded',
    eyeFrameStyle: 'circle',
    eyeBallStyle: 'circle',
    bodyRounding: 0.28,
    artisticStyle: 'classy',
  },
  {
    id: 'mint-botanical',
    name: 'Mint Botanical',
    category: 'Minimal',
    badge: 'Nature',
    description: 'Soothing eucalyptus green on crisp off-white with organic soft dots',
    foregroundColor: '#065F46',
    backgroundColor: '#F2FDF6',
    eyeFrameColor: '#10B981',
    eyeBallColor: '#065F46',
    bodyStyle: 'soft_dots',
    eyeFrameStyle: 'rounded',
    eyeBallStyle: 'rounded',
    bodyRounding: 0.4,
    artisticStyle: 'dots',
  },
  {
    id: 'royal-indigo',
    name: 'Royal Indigo',
    category: 'Luxury',
    badge: 'Editorial',
    description: 'Deep midnight indigo with celestial violet accents and rounded precision',
    foregroundColor: '#1E1B4B',
    backgroundColor: '#FAF5FF',
    eyeFrameColor: '#7C3AED',
    eyeBallColor: '#4338CA',
    bodyStyle: 'rounded',
    eyeFrameStyle: 'soft_square',
    eyeBallStyle: 'circle',
    bodyRounding: 0.35,
    artisticStyle: 'extra_rounded',
  },
];

/**
 * Check if the given template matches current configuration.
 */
export function isTemplateActive(template: StyleTemplate, config: QRLogoConfig): boolean {
  const fg = (config.solidColor || config.foregroundColor || '').toUpperCase();
  const bg = (config.backgroundColor || '').toUpperCase();
  const tmplFg = template.foregroundColor.toUpperCase();
  const tmplBg = template.backgroundColor.toUpperCase();

  const colorMatch = fg === tmplFg && bg === tmplBg;
  const shapeMatch = config.bodyStyle === template.bodyStyle;

  return colorMatch && shapeMatch;
}

/**
 * Converts a template into a full partial QRLogoConfig.
 */
export function templateToConfig(template: StyleTemplate): Partial<QRLogoConfig> {
  return {
    // Primary Solid & Foreground Colors
    foregroundColor: template.foregroundColor,
    solidColor: template.foregroundColor,
    backgroundColor: template.backgroundColor,
    eyeFrameColor: template.eyeFrameColor,
    eyeBallColor: template.eyeBallColor,

    // Color Mode configuration
    colorMode: 'custom',
    customColorType: template.isGradient ? 'gradient' : 'solid',
    gradientEnabled: Boolean(template.isGradient),
    gradientType: template.gradientType || 'vertical',
    gradientColorStart: template.gradientStart || template.foregroundColor,
    gradientColorEnd: template.gradientEnd || template.foregroundColor,
    gradientStops: template.isGradient && template.gradientStart && template.gradientEnd ? [
      { offset: 0, color: template.gradientStart },
      { offset: 1, color: template.gradientEnd },
    ] : undefined,

    // Center Logo Styles
    bodyStyle: template.bodyStyle,
    eyeFrameStyle: template.eyeFrameStyle,
    eyeBallStyle: template.eyeBallStyle,
    bodyRounding: template.bodyRounding ?? 0.28,

    // General & Silhouette compatibility
    style: template.bodyStyle === 'square' ? 'square' : 'rounded',
    artisticStyle: template.artisticStyle || (template.bodyStyle === 'dots' ? 'dots' : template.bodyStyle === 'square' ? 'square' : 'rounded'),
    finderStyle: template.eyeFrameStyle === 'circle' ? 'circular' : template.eyeFrameStyle === 'square' ? 'square' : 'rounded',
    roundFinderPatterns: template.eyeFrameStyle !== 'square',
    qrRounding: template.bodyRounding ?? 0.24,
  };
}
