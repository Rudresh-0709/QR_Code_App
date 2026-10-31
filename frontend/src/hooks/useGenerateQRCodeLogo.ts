import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import type { QRLogoConfig, QRLogoGenerationResult, DownloadFormat, TileSizeLimits, ArtisticPreset, MaskPreviewResponse } from '../types/qrLogo';
import type { ContentDefinition, ContentValidation, ScanValidation, AsyncState, ExportMetadata } from '../types/content';
import { qrLogoApi } from '../services/qrLogoApi';
import { calculateSmartTileLimits } from '../utils/qrLimits';
import { getEffectivePayload, getContentDataForSync } from '../utils/payload';
import { RequestGate } from '../utils/requestGate';
import { contentDefaults, searchContentTypes, validateContentFields } from '../utils/contentRegistry';

const fileIds = new WeakMap<File, number>();
let nextFileId = 0;
export function computeConfigSnapshot(config: QRLogoConfig, logo: File | null) {
  if (logo && !fileIds.has(logo)) fileIds.set(logo, ++nextFileId);
  const { downloadFormat: _format, ...renderSettings } = config;
  return JSON.stringify([renderSettings, logo ? fileIds.get(logo) : null]);
}

export const DEFAULT_CONFIG: QRLogoConfig = {
  studioMode: 'center_logo',
  contentType: 'url',
  payload: 'https://example.com/rewards',
  payloadMode: 'url',
  useShortUrlBridge: false,
  isDynamic: false,
  dynamicTier: 'free',
  centerLogoConfig: {
    centerStyle: 'badge',
    logoShape: 'circle',
    logoSizeRatio: 0.22,
    logoPaddingModules: 1.2,
    moduleScale: 0.85,
  },
  ctaFrameConfig: {
    frameStyle: 'none',
    ctaText: 'SCAN ME',
    ctaTextColor: '#FFFFFF',
    ctaFrameBgColor: '#000000',
  },
  wifiData: {
    ssid: '',
    encryption: 'WPA',
    password: '',
    hidden: false,
  },
  whatsappData: {
    phone: '',
    message: '',
  },
  emailData: {
    email: '',
    subject: '',
    body: '',
  },
  smsData: {
    phone: '',
    message: '',
  },
  plainText: '',
  vcardData: {
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    company: '',
    jobTitle: '',
    website: '',
    address: '',
  },
  skipScanValidation: false,
  tileSize: 90,
  outputResolution: 1000,
  smoothing: true,
  gradientEnabled: false,
  gradientColorStart: '#007244',
  gradientColorEnd: '#3C784B',
  gradientBgStart: '#FFF0F6',
  gradientBgEnd: '#EDF7EF',
  regionColorMode: 'vertical_gradient',
  foregroundColor: '#1F3D25',
  backgroundColor: '#FFFFFF',
  eyeFrameColor: '#2FBF5B',
  eyeBallColor: '#1F3D25',
  transparentBackground: false,
  edgeSmoothing: true,
  mode: 'seamless_tiled_fill',
  density: 1.0,
  staggerRows: false,
  rowOffset: 0,
  style: 'rounded',
  artisticStyle: 'rounded',
  finderStyle: 'rounded',
  roundFinderPatterns: true,
  qrRounding: 0.24,
  maskSmoothingStrength: 4,
  alphaThreshold: 8,
  downloadFormat: 'png',
  moduleSpacing: 0.0,
  tileSpacing: 0,
  generationMode: 'balanced',
  scanOptimizationEnabled: true,
  autoFunctionalRegion: true,
  bodyStyle: 'dots',
  bodyRounding: 0.24,
  eyeFrameStyle: 'rounded',
  eyeBallStyle: 'rounded',
  colorMode: 'custom',
  customColorType: 'solid',
  solidColor: '#1F3D25',
  gradientType: 'linear',
  gradientAngle: 90,
  gradientStops: [
    { offset: 0.0, color: '#DA291C' },
    { offset: 1.0, color: '#FFC72C' },
  ],
  originalColorSaturation: 1.0,
  originalColorBrightness: 1.0,
  originalColorContrast: 1.0,
  originalColorSmoothing: 0.0,
  autoRemoveBackground: false,
  removeBackgroundColor: '#FFFFFF',
  backgroundColorTolerance: 24,
  invertSilhouette: false,
  fitPositionX: 0.50,
  fitPositionY: 0.50,
  fitScale: 0.60,
  fitQuietZone: 4,
  fillerDensity: 0.45,
  fillerOpacity: 0.85,
  tightBorder: false,
};

export interface PreviewOptions { livePreview?: boolean; previewDelayMs?: number; validationDelayMs?: number; }

export function useGenerateQRCodeLogo(options: PreviewOptions = {}) {
  const [logoFile, setLogoFileState] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [logoDimensions, setLogoDimensions] = useState<{ width: number; height: number } | null>(null);
  const [config, setConfig] = useState<QRLogoConfig>(DEFAULT_CONFIG);
  const [result, setResult] = useState<QRLogoGenerationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [backendLimits, setBackendLimits] = useState<TileSizeLimits | null>(null);
  const [lastGeneratedKey, setLastGeneratedKey] = useState<string | null>(null);
  const [renderState, setRenderState] = useState<AsyncState>('idle');
  const [validationState, setValidationState] = useState<AsyncState>('idle');
  const [exportState, setExportState] = useState<AsyncState>('idle');
  const [validation, setValidation] = useState<ScanValidation | null>(null);
  const [contentValidation, setContentValidation] = useState<ContentValidation | null>(null);
  const [exportMetadata, setExportMetadata] = useState<ExportMetadata | null>(null);
  const [registry, setRegistry] = useState<ContentDefinition[]>([]);
  const [maskPreview, setMaskPreview] = useState<MaskPreviewResponse | null>(null);
  const [isExtractingMask, setIsExtractingMask] = useState(false);
  const [maskExtractError, setMaskExtractError] = useState<string | null>(null);

  const handlePreviewMask = useCallback(async () => {
    if (!logoFile) return;
    setIsExtractingMask(true);
    setMaskExtractError(null);
    try {
      const resp = await qrLogoApi.previewMask(
        logoFile,
        config.removeBackgroundColor || 'auto',
        config.backgroundColorTolerance ?? 24,
        Boolean(config.invertSilhouette)
      );
      setMaskPreview(resp);
    } catch (err: any) {
      setMaskExtractError(err.message || 'Failed to extract mask preview');
    } finally {
      setIsExtractingMask(false);
    }
  }, [logoFile, config.removeBackgroundColor, config.backgroundColorTolerance, config.invertSilhouette]);
  const renderGate = useRef(new RequestGate());
  const validationGate = useRef(new RequestGate());
  const exportGate = useRef(new RequestGate());
  const sampleGate = useRef(new RequestGate());
  const currentSnapshot = useMemo(() => computeConfigSnapshot(config, logoFile), [config, logoFile]);
  const latest = useRef(currentSnapshot);
  latest.current = currentSnapshot;
  const isStale = Boolean(result && currentSnapshot !== lastGeneratedKey);
  const isGenerating = renderState === 'updating';
  const dynamicContentKey = JSON.stringify([config.contentType || 'url', getContentDataForSync(config)]);
  const needsDynamicSave = Boolean(config.isDynamic && (!config.dynamicShortUrl || config.dynamicContentKey !== dynamicContentKey));

  const invalidate = useCallback(() => {
    renderGate.current.invalidate(); validationGate.current.invalidate(); exportGate.current.invalidate();
    setValidation(null); setContentValidation(null); setExportMetadata(null);
    setValidationState('stale'); setExportState('idle'); setRenderState('stale'); setError(null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    qrLogoApi.checkHealth().then(online => { if (!controller.signal.aborted) setBackendOnline(online); });
    qrLogoApi.listContentTypes(controller.signal).then(types => {
      if (!controller.signal.aborted) setRegistry(types);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Could not load content registry.');
    });
    return () => { controller.abort(); renderGate.current.invalidate(); validationGate.current.invalidate(); exportGate.current.invalidate(); sampleGate.current.invalidate(); };
  }, []);

  useEffect(() => {
    if (!logoFile) { setLogoPreviewUrl(null); setLogoDimensions(null); return; }
    const url = URL.createObjectURL(logoFile);
    setLogoPreviewUrl(url);
    const image = new Image(); let active = true;
    image.onload = () => { if (active) setLogoDimensions({ width: image.naturalWidth, height: image.naturalHeight }); };
    image.src = url;
    return () => { active = false; URL.revokeObjectURL(url); };
  }, [logoFile]);

  // Tile limits use the canonical encoded payload once it is known.
  const limitsPayload = contentValidation?.payload || getEffectivePayload(config);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      qrLogoApi.fetchTileLimits(limitsPayload, config.outputResolution).then(limits => { if (active) setBackendLimits(limits); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [limitsPayload, config.outputResolution]);
  const tileLimits = useMemo(() => calculateSmartTileLimits(limitsPayload, config.outputResolution, logoDimensions, backendLimits),
    [limitsPayload, config.outputResolution, logoDimensions, backendLimits]);

  const updateConfig = useCallback((partial: Partial<QRLogoConfig>) => {
    if (Object.keys(partial).some(key => key !== 'downloadFormat')) invalidate();
    setConfig(prev => ({
      ...prev, ...partial,
      centerLogoConfig: { ...(partial.centerLogoConfig || prev.centerLogoConfig || DEFAULT_CONFIG.centerLogoConfig!), centerStyle: 'badge' },
    }));
  }, [invalidate]);

  // Auto-sync Short URL Bridge when enabled
  const bridgeSyncKey = JSON.stringify([
    Boolean(config.useShortUrlBridge),
    config.contentType,
    config.vcardData?.firstName,
    config.vcardData?.lastName,
    config.vcardData?.phone,
    config.vcardData?.email,
    config.vcardData?.company,
    config.vcardData?.jobTitle,
    config.vcardData?.website,
    config.vcardData?.address,
  ]);
  const lastBridgeSyncKey = useRef<string>('');

  useEffect(() => {
    if (!config.useShortUrlBridge) {
      lastBridgeSyncKey.current = '';
      return;
    }
    if (bridgeSyncKey === lastBridgeSyncKey.current) return;

    const data = config.vcardData;
    const hasName = Boolean(data?.firstName?.trim() || data?.lastName?.trim());
    const hasContact = Boolean(data?.phone?.trim() || data?.email?.trim());
    if (!hasName || !hasContact) {
      if (config.bridgeError !== 'Enter a name and at least one phone or email address.') {
        updateConfig({ bridgeError: 'Enter a name and at least one phone or email address.' });
      }
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await qrLogoApi.createOrUpdateVCardBridge({
          first_name: data?.firstName,
          last_name: data?.lastName,
          phone: data?.phone,
          email: data?.email,
          company: data?.company,
          job_title: data?.jobTitle,
          website: data?.website,
          address: data?.address,
          bridge_id: config.bridgeId,
        }, controller.signal);
        if (!controller.signal.aborted) {
          lastBridgeSyncKey.current = bridgeSyncKey;
          updateConfig({
            bridgeId: res.id,
            bridgeShortUrl: res.short_url,
            bridgeError: null,
          });
        }
      } catch (err: any) {
        if (!controller.signal.aborted) {
          updateConfig({
            bridgeError: err?.message || 'Failed to generate short link.',
          });
        }
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [bridgeSyncKey, config.useShortUrlBridge, config.bridgeId, config.vcardData, config.bridgeError, updateConfig]);
  const setLogoFile = useCallback((file: File | null) => { sampleGate.current.invalidate(); invalidate(); setLogoFileState(file); }, [invalidate]);
  const applyPreset = useCallback((preset: ArtisticPreset) => updateConfig(preset.settings), [updateConfig]);
  const selectContentType = useCallback((id: string) => {
    const type = registry.find(entry => entry.id === id);
    if (type) updateConfig({ contentType: id, contentData: contentDefaults(type) });
  }, [registry, updateConfig]);
  const updateContent = useCallback((fields: import('../types/content').ContentData) => {
    updateConfig({ contentData: { ...getContentDataForSync(config), ...fields } });
  }, [config, updateConfig]);
  const loadSampleLogo = useCallback(async () => {
    const request = sampleGate.current.begin();
    try {
      const sample = await qrLogoApi.fetchSampleLogo();
      URL.revokeObjectURL(sample.previewUrl);
      if (request.isCurrent()) setLogoFile(sample.file);
    } catch (err) { if (request.isCurrent()) setError(err instanceof Error ? err.message : 'Could not load sample'); }
  }, [setLogoFile]);

  const validateStep = useCallback(async (step: 'content' | 'design' | 'export', signal?: AbortSignal) => {
    if (step === 'content') return qrLogoApi.validateContent(config.contentType || (config.payloadMode === 'vcard' ? 'vcard' : 'url'), getContentDataForSync(config), Boolean(config.isDynamic), signal);
    const errors: Record<string, string> = {};
    if (config.studioMode === 'shape_silhouette' && !logoFile) errors.logo = 'A silhouette image is required.';
    if (!Number.isFinite(config.outputResolution) || config.outputResolution < 300 || config.outputResolution > 3000) errors.outputResolution = 'Resolution must be between 300 and 3000 pixels.';
    if (step === 'export' && (!result || isStale || isGenerating)) errors.artifact = 'Generate the current configuration before export.';
    return { valid: !Object.keys(errors).length, field_errors: errors, payload: null } as ContentValidation;
  }, [config, logoFile, result, isStale, isGenerating]);

  const runPreview = useCallback(async () => {
    const request = renderGate.current.begin();
    validationGate.current.invalidate(); exportGate.current.invalidate();
    const key = currentSnapshot;
    const accept = () => request.isCurrent() && latest.current === key;
    setRenderState('updating'); setValidation(null); setValidationState('idle'); setError(null);
    try {
      if (config.studioMode === 'shape_silhouette' && !logoFile) throw new Error('Upload a silhouette image first.');
      const checked = await qrLogoApi.validateContent(config.contentType || (config.payloadMode === 'vcard' ? 'vcard' : 'url'), getContentDataForSync(config), Boolean(config.isDynamic), request.signal);
      if (!accept()) return;
      setContentValidation(checked);
      if (!checked.valid || !checked.payload) throw new Error(Object.entries(checked.field_errors).map(([field, message]) => `${field}: ${message}`).join('; '));
      if (needsDynamicSave) throw new Error('Save the dynamic destination explicitly before previewing its tracking URL.');
      if (config.useShortUrlBridge && !config.bridgeShortUrl) {
        throw new Error(config.bridgeError || 'Please complete contact details to generate short link.');
      }
      const payload = config.useShortUrlBridge ? config.bridgeShortUrl! : (config.isDynamic ? config.dynamicShortUrl! : checked.payload);
      let data: QRLogoGenerationResult;
      if (config.studioMode === 'shape_silhouette') {
        data = await qrLogoApi.generate(logoFile!, { ...config, payload, payloadMode: 'url', skipScanValidation: true }, request.signal);
      } else {
        data = await qrLogoApi.generateCenterLogoQR(payload, config.studioMode === 'classic_styled' ? null : logoFile, config, request.signal, 'quick');
      }
      if (!accept()) return;
      setResult(data); setLastGeneratedKey(key); setRenderState('current');
    } catch (err) {
      if (!accept()) return;
      setError(err instanceof Error ? err.message : 'Generation failed'); setRenderState('error');
    }
  }, [config, logoFile, currentSnapshot, needsDynamicSave]);
  const generate = useCallback(async () => { await runPreview(); }, [runPreview]);

  // Callback reads the latest config without making format-only changes schedule a render.
  const previewCallback = useRef(runPreview);
  previewCallback.current = runPreview;
  // Phase 2 opts into live preview; the existing Generate-button UX stays intact.
  useEffect(() => {
    if (!options.livePreview) return;
    const timer = setTimeout(() => void previewCallback.current(), Math.max(150, options.previewDelayMs ?? 350));
    return () => clearTimeout(timer);
  }, [currentSnapshot, options.livePreview, options.previewDelayMs]);

  useEffect(() => {
    if (!result || isStale || config.skipScanValidation || renderState !== 'current') return;
    const request = validationGate.current.begin(); const key = currentSnapshot;
    const timer = setTimeout(async () => {
      setValidationState('updating');
      try {
        const checked = await qrLogoApi.validateArtifact(result, request.signal);
        if (!request.isCurrent() || latest.current !== key) return;
        setValidation(checked); setValidationState('current');
        // Compatibility for existing metrics components; evidence belongs to this artifact.
        setResult(previous => previous?.artifact_id === result.artifact_id ? { ...previous, report: {
          ...previous.report, validation: checked, scan_status: checked.status, scannable: checked.scannable,
          whole_image_scannable: checked.scannable, robustness_score: checked.robustness_score,
          decoders_tested: checked.decoders_tested, decoders_passed: checked.decoders_passed,
        } } : previous);
      } catch (err) {
        if (request.isCurrent() && latest.current === key) { setValidationState('error'); setError(err instanceof Error ? err.message : 'Validation failed'); }
      }
    }, Math.max(500, options.validationDelayMs ?? 1200));
    return () => { clearTimeout(timer); validationGate.current.invalidate(); };
  // Deliberately keyed by artifact ID, never by the report update above.
  }, [result?.artifact_id, isStale, currentSnapshot, config.skipScanValidation, renderState, options.validationDelayMs]);

  const saveDynamic = useCallback(async () => {
    const request = renderGate.current.begin(); const key = currentSnapshot;
    setRenderState('updating'); setError(null);
    try {
      const type = config.contentType || 'url'; const data = getContentDataForSync(config);
      const checked = await qrLogoApi.validateContent(type, data, true, request.signal);
      if (!request.isCurrent() || latest.current !== key) return;
      if (!checked.valid) throw new Error(Object.values(checked.field_errors).join('; '));
      const body = { content_type: type, content_data: data, title: config.dynamicTitle || type, tier: config.dynamicTier || 'free' as const };
      const item = config.dynamicSlug ? await qrLogoApi.updateDynamicQR(config.dynamicSlug, body) : await qrLogoApi.createDynamicQR(body);
      if (!request.isCurrent() || latest.current !== key) return;
      updateConfig({ isDynamic: true, dynamicSlug: item.slug, dynamicShortUrl: item.short_url, dynamicScans: item.total_scans, dynamicContentKey });
    } catch (err) {
      if (request.isCurrent() && latest.current === key) { setError(err instanceof Error ? err.message : 'Dynamic save failed'); setRenderState('error'); }
    }
  }, [config, currentSnapshot, updateConfig, dynamicContentKey]);

  const downloadResult = useCallback(async (format: DownloadFormat = config.downloadFormat, isDebug = false) => {
    if (!result || isStale || isGenerating) { setError('Generate the current settings before exporting.'); return; }
    const request = exportGate.current.begin(); const key = currentSnapshot;
    setExportState('updating'); setError(null);
    try {
      if (isDebug) {
        const a = document.createElement('a'); a.href = result.debug_image_base64; a.download = 'qr-logo-debug.png'; a.click();
        setExportState('current'); return;
      }
      const exported = await qrLogoApi.exportArtifact(result, format, request.signal);
      if (!request.isCurrent() || latest.current !== key) return;
      const url = URL.createObjectURL(exported.blob); const a = document.createElement('a');
      a.href = url; a.download = `qr-logo-art.${format}`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportMetadata(exported.metadata); setExportState('current');
    } catch (err) {
      if (request.isCurrent() && latest.current === key) { setError(err instanceof Error ? err.message : 'Export failed'); setExportState('error'); }
    }
  }, [result, isStale, isGenerating, currentSnapshot, config.downloadFormat]);

  const visibleResult = result && (isStale || isGenerating) ? { ...result, report: {
    ...result.report, scan_status: 'not_checked', scannable: false, whole_image_scannable: false,
    robustness_score: 0, validation: undefined, decoders_tested: [], decoders_passed: [],
  } } : result;
  return { logoFile, logoPreviewUrl, logoDimensions, config, tileLimits, result: visibleResult, isGenerating, isStale, error,
    backendOnline, setLogoFile, updateConfig, applyPreset, loadSampleLogo, generate, downloadResult,
    registry, selectContentType, updateContent, searchContentTypes: (query: string, category?: string) => searchContentTypes(registry, query, category),
    validateContentFields, validateStep, preview: runPreview, saveDynamic, needsDynamicSave,
    renderState, validationState: isStale ? 'stale' as const : validationState, exportState,
    previewState: isGenerating ? 'updating' as const : renderState === 'error' ? 'error' as const : isStale ? 'stale' as const : renderState,
    contentValidation, validation: isStale ? null : validation, exportMetadata,
    requestedSettings: result?.report.requested_settings, appliedSettings: result?.report.applied_settings,
    adjustmentMessages: result?.report.reported_adjustments || [],
    resetResult: () => { invalidate(); setResult(null); setLastGeneratedKey(null); setRenderState('idle'); },
    maskPreview,
    isExtractingMask,
    maskExtractError,
    handlePreviewMask,
    clearMaskPreview: () => setMaskPreview(null),
    resetAll: () => { sampleGate.current.invalidate(); invalidate(); setConfig(DEFAULT_CONFIG); setLogoFileState(null); setResult(null); setLastGeneratedKey(null); setRenderState('idle'); setMaskPreview(null); },
  };
}
