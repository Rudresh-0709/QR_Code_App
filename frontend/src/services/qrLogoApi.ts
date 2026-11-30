import type { ArtifactIdentity, ContentDefinition, ContentData, ContentValidation, ExportMetadata, ScanValidation } from "../types/content";
import {
  QRLogoConfig,
  QRLogoGenerationResult,
  TileSizeLimits,
  VCardContactData,
  DynamicQRItem,
  DynamicAnalyticsData,
  MaskPreviewResponse,
} from '../types/qrLogo';

import { API_BASE } from '../config';

const getAuthHeaders = (): Record<string, string> => {
  const headers: Record<string, string> = {};
  try {
    const token = localStorage.getItem('qrstudio_auth_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  } catch {
    // Ignore storage errors
  }
  return headers;
};

const getDynamicHeaders = (slug: string): Record<string, string> => {
  const headers = getAuthHeaders();
  try {
    const key = localStorage.getItem(`qrstudio_dynamic_key:${slug}`);
    if (key) headers['X-QR-Management-Key'] = key;
  } catch { /* Storage may be unavailable. */ }
  return headers;
};

export class QRLogoApiError extends Error {
  statusCode?: number;
  details?: unknown;

  constructor(message: string, statusCode?: number, details?: unknown) {
    super(message);
    this.name = 'QRLogoApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Service to interact with the backend Shape QR Logo generator API.
 */
export const qrLogoApi = {
  /**
   * Health check to ensure the backend generator is accessible.
   */
  async checkHealth(): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/api/shape-qr/health`);
      if (res.ok) return true;
      const fallback = await fetch(`${API_BASE}/api/health`);
      return fallback.ok;
    } catch {
      return false;
    }
  },

  /**
   * Fetch the server's pre-packaged sample lotus PNG logo.
   */
  async fetchSampleLogo(): Promise<{ file: File; previewUrl: string }> {
    try {
      const res = await fetch(`${API_BASE}/api/shape-qr/sample-logo?format=png`);
      if (res.ok) {
        const blob = await res.blob();
        const file = new File([blob], 'lotus_sample.png', { type: 'image/png' });
        const previewUrl = URL.createObjectURL(blob);
        return { file, previewUrl };
      }
    } catch {
      // Network/CORS fallback to bundled public asset
    }

    try {
      const fallbackRes = await fetch('/lotus_sample.png');
      if (fallbackRes.ok) {
        const blob = await fallbackRes.blob();
        const file = new File([blob], 'lotus_sample.png', { type: 'image/png' });
        const previewUrl = URL.createObjectURL(blob);
        return { file, previewUrl };
      }
    } catch {
      // Fallback failed
    }

    throw new QRLogoApiError('Failed to load sample logo from server');
  },

  /**
   * Fetch a sample vCard contact card from the server.
   */
  async fetchSampleVCard(): Promise<VCardContactData> {
    const res = await fetch(`${API_BASE}/api/shape-qr/sample-vcard`);
    if (!res.ok) {
      throw new QRLogoApiError('Failed to load sample vCard from server', res.status);
    }
    const data = await res.json();
    return {
      firstName: data.first_name || '',
      lastName: data.last_name || '',
      phone: data.phone || '',
      email: data.email || '',
      company: data.company || '',
      jobTitle: data.job_title || '',
      website: data.website || '',
      address: data.address || '',
    };
  },

  /**
   * Fetch recommended tile size limits from backend metadata.
   */
  /**
   * Preview silhouette background removal mask.
   */
  async previewMask(
    logoFile: File,
    targetColor: string = 'auto',
    tolerance: number = 24,
    invert: boolean = false
  ): Promise<MaskPreviewResponse> {
    const formData = new FormData();
    formData.append('logo', logoFile, logoFile.name);
    formData.append('target_color', targetColor);
    formData.append('tolerance', String(tolerance));
    formData.append('invert', String(invert));

    const res = await fetch(`${API_BASE}/api/shape-qr/preview-mask`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      throw new QRLogoApiError('Failed to generate mask preview', res.status);
    }
    return await res.json();
  },

  async fetchTileLimits(payload: string, outputResolution: number): Promise<TileSizeLimits | null> {
    try {
      const params = new URLSearchParams({
        payload: payload || 'https://lotus.example',
        output_resolution: String(outputResolution || 1000),
      });
      const res = await fetch(`${API_BASE}/api/shape-qr/limits?${params.toString()}`);
      if (!res.ok) return null;
      const data = await res.json();
      return {
        minTileSize: data.min_tile_size,
        maxTileSize: data.max_tile_size,
        recommendedTileSize: data.recommended_tile_size,
        minExplanation: data.min_explanation,
        maxExplanation: data.max_explanation,
        symbolModules: data.symbol_modules,
        qrVersion: data.qr_version,
      };
    } catch {
      return null;
    }
  },

  /**
   * Submit form data to generate the custom QR-filled logo.
   */
  async generate(logoFile: File, config: QRLogoConfig, signal?: AbortSignal): Promise<QRLogoGenerationResult> {
    // Map artistic style to backend parameters safely
    let backendStyle: string = config.style || 'rounded';
    let backendRounding: number = config.qrRounding;
    let backendRoundFinders: boolean = config.roundFinderPatterns;

    if (config.artisticStyle === 'square') {
      backendStyle = 'square';
      backendRounding = 0.0;
      backendRoundFinders = false;
    } else if (config.artisticStyle === 'dots') {
      backendStyle = 'rounded';
      backendRounding = 0.50;
      backendRoundFinders = true;
    } else if (config.artisticStyle === 'soft_rounded') {
      backendStyle = 'rounded';
      backendRounding = Math.min(0.18, config.qrRounding || 0.14);
    } else if (config.artisticStyle === 'extra_rounded') {
      backendStyle = 'rounded';
      backendRounding = Math.max(0.35, config.qrRounding || 0.38);
    }

    if (config.finderStyle === 'square') {
      backendRoundFinders = false;
    } else if (config.finderStyle === 'rounded' || config.finderStyle === 'circular') {
      backendRoundFinders = true;
    }

    const formData = new FormData();
    formData.append('logo', logoFile, logoFile.name);
    formData.append('payload', config.payload);
    formData.append('payload_mode', 'url'); // payload is already canonically encoded
    if (config.payloadMode === 'vcard' && config.vcardData) {
      if (config.vcardData.firstName) formData.append('first_name', config.vcardData.firstName);
      if (config.vcardData.lastName) formData.append('last_name', config.vcardData.lastName);
      if (config.vcardData.phone) formData.append('phone', config.vcardData.phone);
      if (config.vcardData.email) formData.append('email', config.vcardData.email);
      if (config.vcardData.company) formData.append('company', config.vcardData.company);
      if (config.vcardData.jobTitle) formData.append('job_title', config.vcardData.jobTitle);
      if (config.vcardData.website) formData.append('website', config.vcardData.website);
      if (config.vcardData.address) formData.append('address', config.vcardData.address);
    }
    formData.append('skip_scan_validation', String(config.skipScanValidation ?? false));
    if (config.errorCorrection) formData.append('error_correction', config.errorCorrection);
    formData.append('tile_size', String(config.tileSize));
    formData.append('output_resolution', String(config.outputResolution));
    formData.append('smoothing', String(config.smoothing));
    formData.append('gradient_enabled', String(config.gradientEnabled));
    formData.append('gradient_color_start', config.gradientColorStart);
    formData.append('gradient_color_end', config.gradientColorEnd);
    formData.append('gradient_bg_start', config.gradientBgStart);
    formData.append('gradient_bg_end', config.gradientBgEnd);
    formData.append('region_color_mode', config.regionColorMode);
    formData.append('foreground_color', config.foregroundColor);
    formData.append('background_color', config.backgroundColor);
    formData.append('transparent_background', String(config.transparentBackground));
    formData.append('edge_smoothing', String(config.edgeSmoothing));
    formData.append('mode', config.mode);
    formData.append('density', String(config.density));
    formData.append('stagger_rows', String(config.staggerRows));
    formData.append('row_offset', String(config.rowOffset));
    formData.append('style', backendStyle);
    formData.append('round_finder_patterns', String(backendRoundFinders));
    formData.append('qr_rounding', String(backendRounding));
    formData.append('mask_smoothing_strength', String(config.maskSmoothingStrength));
    formData.append('alpha_threshold', String(config.alphaThreshold));

    formData.append('module_spacing', String(config.moduleSpacing ?? 0.0));
    formData.append('tile_spacing', String(config.tileSpacing ?? 0));

    // Universal Scan-Safe Generation Mode
    formData.append('generation_mode', config.generationMode || 'balanced');
    formData.append('scan_optimization_enabled', String(config.scanOptimizationEnabled ?? true));
    formData.append('auto_functional_region', String(config.autoFunctionalRegion ?? true));

    // Advanced Shapes
    formData.append('body_style', config.bodyStyle || 'rounded');
    formData.append('body_rounding', String(config.bodyRounding ?? config.qrRounding));
    formData.append('eye_frame_style', config.eyeFrameStyle || 'rounded');
    formData.append('eye_ball_style', config.eyeBallStyle || 'rounded');

    // Color Mode & Multi-stop Gradients
    formData.append('color_mode', config.colorMode || 'custom');
    formData.append('custom_color_type', config.customColorType || 'gradient');
    formData.append('solid_color', config.solidColor || '#1F3D25');
    formData.append('gradient_type', config.gradientType || 'linear');
    formData.append('gradient_angle', String(config.gradientAngle ?? 90));
    if (config.gradientStops && config.gradientStops.length >= 2) {
      formData.append('gradient_stops_json', JSON.stringify(config.gradientStops));
    }

    // Mode 1: Original Image Colors adjustments
    formData.append('original_color_saturation', String(config.originalColorSaturation ?? 1.0));
    formData.append('original_color_brightness', String(config.originalColorBrightness ?? 1.0));
    formData.append('original_color_contrast', String(config.originalColorContrast ?? 1.0));
    formData.append('original_color_smoothing', String(config.originalColorSmoothing ?? 0.0));

    // Fitted Single QR Controls
    if (config.mode === 'fitted_single_qr' || config.fitPositionX !== undefined) {
      formData.append('fit_position_x', String(config.fitPositionX ?? 0.5));
      formData.append('fit_position_y', String(config.fitPositionY ?? 0.5));
      formData.append('fit_scale', String(config.fitScale ?? 0.6));
      formData.append('fit_quiet_zone', String(config.fitQuietZone ?? 4));
      formData.append('filler_density', String(config.fillerDensity ?? 0.45));
      formData.append('filler_opacity', String(config.fillerOpacity ?? 0.85));
      if (config.tightBorder !== undefined) {
        formData.append('tight_border', String(config.tightBorder));
      }
    }

    // Background Removal Middleware
    if (config.autoRemoveBackground !== undefined) {
      formData.append('auto_remove_background', String(config.autoRemoveBackground));
    }
    if (config.removeBackgroundColor) {
      formData.append('remove_background', config.removeBackgroundColor);
    }
    if (config.backgroundColorTolerance !== undefined) {
      formData.append('background_tolerance', String(config.backgroundColorTolerance));
    }
    if (config.invertSilhouette !== undefined) {
      formData.append('invert_silhouette', String(config.invertSilhouette));
    }

    let response: Response;
    try {
      response = await fetch(`${API_BASE}/api/shape-qr/generate?format=json`, {
        method: 'POST',
        body: formData,
        signal,
      });
    } catch (networkErr: unknown) {
      const msg = networkErr instanceof Error ? networkErr.message : 'Network error';
      throw new QRLogoApiError(`Cannot connect to QR generator server: ${msg}. Please ensure backend is running on port 8000.`);
    }

    if (!response.ok) {
      let errorDetail = `Generation failed with HTTP ${response.status}`;
      try {
        const errorJson = await response.json();
        if (errorJson && errorJson.detail) {
          if (typeof errorJson.detail === 'string') {
            errorDetail = errorJson.detail;
          } else if (Array.isArray(errorJson.detail)) {
            errorDetail = errorJson.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join('; ');
          }
        }
      } catch {
        const text = await response.text();
        if (text) errorDetail = text;
      }
      throw new QRLogoApiError(errorDetail, response.status);
    }

    const data = (await response.json()) as QRLogoGenerationResult;
    return data;
  },

  /**
   * Generate a center-logo QR code (Badge or Artistic Watermark style).
   */
  async generateCenterLogoQR(
    resolvedPayload: string,
    logoFile: File | null,
    config: QRLogoConfig,
    signal?: AbortSignal,
    validationLevel: "none" | "quick" | "full" = "full"
  ): Promise<QRLogoGenerationResult> {
    const formData = new FormData();
    formData.append('payload', resolvedPayload);
    formData.append('content_type', config.contentType || 'url');

    if (logoFile) {
      formData.append('logo', logoFile, logoFile.name);
    }

    const cConfig = config.centerLogoConfig || {
      centerStyle: 'badge',
      logoShape: 'circle',
      logoSizeRatio: 0.22,
      logoPaddingModules: 1.5,
      moduleScale: 1.0,
    };

    formData.append('center_style', cConfig.centerStyle);
    formData.append('smoothing', String(config.smoothing));
    formData.append('original_color_saturation', String(config.originalColorSaturation));
    formData.append('original_color_brightness', String(config.originalColorBrightness));
    formData.append('original_color_contrast', String(config.originalColorContrast));
    formData.append('original_color_smoothing', String(config.originalColorSmoothing));
    formData.append('body_style', config.bodyStyle || 'square');
    formData.append('body_rounding', String(config.bodyRounding ?? 0.28));
    formData.append('color_mode', config.colorMode || 'custom');
    formData.append('eye_frame_style', config.eyeFrameStyle || 'square');
    formData.append('eye_ball_style', config.eyeBallStyle || 'square');
    formData.append('module_scale', String(cConfig.moduleScale || 1.0));
    formData.append('foreground_color', config.solidColor || config.foregroundColor || '#1F3D25');
    formData.append('background_color', config.backgroundColor || '#FFFFFF');

    if (config.eyeFrameColor) {
      formData.append('eye_frame_color', config.eyeFrameColor);
    }
    if (config.eyeBallColor) {
      formData.append('eye_ball_color', config.eyeBallColor);
    }

    if (config.customColorType === 'gradient' && config.colorMode === 'custom' && config.gradientStops && config.gradientStops.length >= 2) {
      formData.append('gradient_enabled', 'true');
      formData.append('gradient_type', config.gradientType || 'vertical');
      formData.append('gradient_angle', String(config.gradientAngle ?? 90));
      formData.append('gradient_stops_json', JSON.stringify(config.gradientStops));
      formData.append('gradient_start', config.gradientStops[0].color);
      formData.append('gradient_end', config.gradientStops[config.gradientStops.length - 1].color);
    } else if (config.customColorType === 'gradient' && config.colorMode === 'custom') {
      formData.append('gradient_enabled', 'true');
      formData.append('gradient_type', config.gradientType || 'vertical');
      formData.append('gradient_angle', String(config.gradientAngle ?? 90));
      formData.append('gradient_start', config.gradientColorStart || '#000000');
      formData.append('gradient_end', config.gradientColorEnd || '#000000');
    }

    formData.append('logo_shape', cConfig.logoShape);
    formData.append('logo_size_ratio', String(cConfig.logoSizeRatio));
    formData.append('logo_padding_modules', String(cConfig.logoPaddingModules));
    formData.append('trim_padding', String(cConfig.trimPadding ?? true));
    formData.append('fit_mode', cConfig.fitMode || 'contain');
    formData.append('clip_artwork', String(cConfig.clipArtwork ?? (cConfig.logoShape !== 'raw')));

    if (cConfig.qrVersion) {
      formData.append('qr_version', String(cConfig.qrVersion));
    }
    if (cConfig.logoBorderColor) {
      formData.append('logo_border_color', cConfig.logoBorderColor);
    }
    formData.append('logo_border_width_px', String(cConfig.logoBorderWidthPx || 0));
    formData.append('transparent_background', String(config.transparentBackground || false));
    formData.append('error_correction', config.errorCorrection || 'H');

    const cta = config.ctaFrameConfig || {
      frameStyle: 'none',
      ctaText: 'SCAN ME',
      ctaTextColor: '#FFFFFF',
      ctaFrameBgColor: '#000000',
    };
    formData.append('cta_frame_style', cta.frameStyle);
    formData.append('cta_text', cta.ctaText);
    formData.append('cta_text_color', cta.ctaTextColor);
    formData.append('cta_frame_bg_color', cta.ctaFrameBgColor);
    formData.append('output_resolution', String(config.outputResolution || 1000));
    formData.append('validation_level', validationLevel);
    formData.append('verify_scannability', String(!config.skipScanValidation));

    let response: Response;
    try {
      response = await fetch(`${API_BASE}/api/center-logo/generate?format=json`, {
        method: 'POST',
        body: formData,
        signal,
      });
    } catch (networkErr: unknown) {
      const msg = networkErr instanceof Error ? networkErr.message : 'Network error';
      throw new QRLogoApiError(`Cannot connect to Center Logo generator: ${msg}`);
    }

    if (!response.ok) {
      let errorDetail = `Generation failed with HTTP ${response.status}`;
      try {
        const errorJson = await response.json();
        if (errorJson && errorJson.detail) {
          errorDetail = typeof errorJson.detail === 'string' ? errorJson.detail : JSON.stringify(errorJson.detail);
        }
      } catch {
        const text = await response.text();
        if (text) errorDetail = text;
      }
      throw new QRLogoApiError(errorDetail, response.status);
    }

    const data = (await response.json()) as QRLogoGenerationResult;
    return data;
  },

  /**
   * Create a dynamic QR code record supporting all content types with live scan tracking.
   */
  async listContentTypes(signal?: AbortSignal): Promise<ContentDefinition[]> {
    const res = await fetch(`${API_BASE}/api/studio/content-types`, { signal });
    if (!res.ok) throw new QRLogoApiError('Could not load content registry', res.status);
    return (await res.json()).types;
  },

  async validateContent(content_type: string, data: ContentData, dynamic = false, signal?: AbortSignal): Promise<ContentValidation> {
    const res = await fetch(`${API_BASE}/api/studio/validate-content`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
      body: JSON.stringify({ content_type, data, dynamic }),
    });
    if (!res.ok) throw new QRLogoApiError('Content validation unavailable', res.status);
    return res.json();
  },

  async validateArtifact(artifact: ArtifactIdentity, signal?: AbortSignal): Promise<ScanValidation> {
    const res = await fetch(`${API_BASE}/api/studio/validate-artifact`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal, body: JSON.stringify({ artifact_id: artifact.artifact_id, artifact_fingerprint: artifact.artifact_fingerprint }),
    });
    if (!res.ok) throw new QRLogoApiError('Artifact validation unavailable; generate again if it expired.', res.status);
    return (await res.json()).validation;
  },

  async exportArtifact(artifact: ArtifactIdentity, format: string, signal?: AbortSignal, widthMm = 100, allowUnverified = true): Promise<{ blob: Blob; metadata: ExportMetadata }> {
    const res = await fetch(`${API_BASE}/api/studio/export`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
      body: JSON.stringify({ artifact_id: artifact.artifact_id, artifact_fingerprint: artifact.artifact_fingerprint, format, width_mm: widthMm, allow_unverified: allowUnverified }),
    });
    if (!res.ok) {
      const error = await res.json().catch(() => null);
      throw new QRLogoApiError(error?.detail?.message || error?.detail || 'Export failed', res.status);
    }
    const metadata = JSON.parse(res.headers.get('X-QR-Export') || 'null') as ExportMetadata | null;
    if (!metadata || metadata.format !== format || metadata.artifact_id !== artifact.artifact_id || metadata.artifact_fingerprint !== artifact.artifact_fingerprint) throw new QRLogoApiError('Export identity or format mismatch');
    return { blob: await res.blob(), metadata };
  },

  async createDynamicQR(payload: {
    destination_url?: string;
    content_type?: string;
    content_data?: any;
    title?: string;
    slug?: string;
    tier?: 'free' | 'pro';
  }): Promise<DynamicQRItem> {
    const res = await fetch(`${API_BASE}/api/dynamic/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to create dynamic QR' }));
      throw new QRLogoApiError(err.detail || 'Failed to create dynamic QR', res.status);
    }
    const item = await res.json();
    if (item.management_key) {
      try { localStorage.setItem(`qrstudio_dynamic_key:${item.slug}`, item.management_key); } catch { /* Storage may be unavailable. */ }
      delete item.management_key;
    }
    return item;
  },

  /**
   * List all dynamic QR codes created on the instance.
   */
  async listDynamicQRs(): Promise<DynamicQRItem[]> {
    const res = await fetch(`${API_BASE}/api/dynamic/list`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      throw new QRLogoApiError('Failed to list dynamic QR codes', res.status);
    }
    return res.json();
  },

  /**
   * Get single dynamic QR metadata.
   */
  async getDynamicQR(slug: string): Promise<DynamicQRItem> {
    const res = await fetch(`${API_BASE}/api/dynamic/${slug}`, {
      headers: getDynamicHeaders(slug),
    });
    if (!res.ok) {
      throw new QRLogoApiError(`Failed to fetch dynamic QR '${slug}'`, res.status);
    }
    return res.json();
  },

  /**
   * Update destination URL or metadata without needing to re-render the QR graphic.
   */
  async updateDynamicQR(
    slug: string,
    payload: {
      destination_url?: string;
      content_type?: string;
      content_data?: any;
      title?: string;
      is_active?: boolean;
      tier?: 'free' | 'pro';
    }
  ): Promise<DynamicQRItem> {
    const res = await fetch(`${API_BASE}/api/dynamic/${slug}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getDynamicHeaders(slug) },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to update dynamic QR' }));
      throw new QRLogoApiError(err.detail || 'Failed to update dynamic QR', res.status);
    }
    return res.json();
  },

  /**
   * Retrieve aggregate scan metrics, timeline, and breakdown for a dynamic QR code.
   */
  async getDynamicAnalytics(slug: string): Promise<DynamicAnalyticsData> {
    const res = await fetch(`${API_BASE}/api/dynamic/${slug}/analytics`, { headers: getDynamicHeaders(slug) });
    if (!res.ok) {
      throw new QRLogoApiError(`Failed to fetch analytics for '${slug}'`, res.status);
    }
    return res.json();
  },

  /**
   * Delete dynamic QR code and associated scan events.
   */
  /**
   * Create or update a vCard Short URL Bridge record.
   */
  async createOrUpdateVCardBridge(
    payload: {
      first_name?: string;
      last_name?: string;
      phone?: string;
      email?: string;
      company?: string;
      job_title?: string;
      website?: string;
      address?: string;
      photo_url?: string;
      bridge_id?: string;
    },
    signal?: AbortSignal
  ): Promise<{ id: string; short_url: string; vcard: string }> {
    const res = await fetch(`${API_BASE}/api/vcard-bridge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(payload.bridge_id ? getDynamicHeaders(payload.bridge_id) : getAuthHeaders()) },
      body: JSON.stringify(payload),
      signal,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to create short URL bridge' }));
      throw new QRLogoApiError(err.detail || 'Failed to create short URL bridge', res.status);
    }
    const result = await res.json();
    if (result.management_key) {
      localStorage.setItem(`qrstudio_dynamic_key:${result.id}`, result.management_key);
      delete result.management_key;
    }
    return result;
  },

  /**
   * Fetch vCard Short URL Bridge details.
   */
  async getVCardBridgeDetails(id: string, signal?: AbortSignal): Promise<{ id: string; short_url: string; is_active: boolean }> {
    const res = await fetch(`${API_BASE}/api/vcard-bridge/${id}`, { signal });
    if (!res.ok) {
      throw new QRLogoApiError(`Failed to fetch bridge details for '${id}'`, res.status);
    }
    return res.json();
  },

  async deleteDynamicQR(slug: string): Promise<{ status: string; slug: string }> {
    const res = await fetch(`${API_BASE}/api/dynamic/${slug}`, {
      method: 'DELETE',
      headers: getDynamicHeaders(slug),
    });
    if (!res.ok) {
      throw new QRLogoApiError(`Failed to delete dynamic QR '${slug}'`, res.status);
    }
    return res.json();
  },
};
