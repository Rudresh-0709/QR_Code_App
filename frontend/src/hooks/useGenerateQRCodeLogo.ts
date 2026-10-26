import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  QRLogoConfig,
  QRLogoGenerationResult,
  DownloadFormat,
  TileSizeLimits,
  ArtisticPreset,
  DynamicQRItem,
} from '../types/qrLogo';
import { qrLogoApi, QRLogoApiError } from '../services/qrLogoApi';
import { calculateSmartTileLimits } from '../utils/qrLimits';
import { getEffectivePayload, getContentDataForSync } from '../utils/payload';

function computeConfigSnapshot(config: QRLogoConfig, logoFile: File | null): string {
  return JSON.stringify({
    studioMode: config.studioMode,
    contentType: config.contentType,
    payloadMode: config.payloadMode,
    payload: getEffectivePayload(config),
    isDynamic: config.isDynamic,
    dynamicSlug: config.dynamicSlug,
    dynamicTier: config.dynamicTier,
    centerLogoConfig: config.centerLogoConfig,
    ctaFrameConfig: config.ctaFrameConfig,
    bodyStyle: config.bodyStyle,
    bodyRounding: config.bodyRounding,
    eyeFrameStyle: config.eyeFrameStyle,
    eyeBallStyle: config.eyeBallStyle,
    colorMode: config.colorMode,
    customColorType: config.customColorType,
    solidColor: config.solidColor,
    eyeFrameColor: config.eyeFrameColor,
    eyeBallColor: config.eyeBallColor,
    gradientType: config.gradientType,
    gradientAngle: config.gradientAngle,
    gradientStops: config.gradientStops,
    outputResolution: config.outputResolution,
    transparentBackground: config.transparentBackground,
    logoFileName: logoFile?.name,
    logoFileSize: logoFile?.size,
    logoFileModified: logoFile?.lastModified,
  });
}

export const DEFAULT_CONFIG: QRLogoConfig = {
  studioMode: 'center_logo',
  contentType: 'url',
  payload: 'https://example.com/rewards',
  payloadMode: 'url',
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
  foregroundColor: '#000000',
  backgroundColor: '#FFFFFF',
  eyeFrameColor: '#007244',
  eyeBallColor: '#007244',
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
  solidColor: '#000000',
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
};

export function useGenerateQRCodeLogo() {
  const [logoFile, setLogoFileState] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [logoDimensions, setLogoDimensions] = useState<{ width: number; height: number } | null>(null);
  const [config, setConfig] = useState<QRLogoConfig>(DEFAULT_CONFIG);
  const [result, setResult] = useState<QRLogoGenerationResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [backendLimits, setBackendLimits] = useState<TileSizeLimits | null>(null);
  const [lastGeneratedKey, setLastGeneratedKey] = useState<string | null>(null);
  const requestSeqRef = useRef<number>(0);

  const currentSnapshot = useMemo(() => computeConfigSnapshot(config, logoFile), [config, logoFile]);
  const isStale = Boolean(result && lastGeneratedKey && currentSnapshot !== lastGeneratedKey);

  // Check backend health on mount
  useEffect(() => {
    let mounted = true;
    qrLogoApi.checkHealth().then((online) => {
      if (mounted) setBackendOnline(online);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Inspect image dimensions when a file is set
  const inspectImageDimensions = useCallback((url: string) => {
    const img = new Image();
    img.onload = () => {
      setLogoDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = url;
  }, []);

  const setLogoFile = useCallback((file: File | null) => {
    setLogoFileState(file);
    setError(null);
    if (file) {
      const url = URL.createObjectURL(file);
      setLogoPreviewUrl(url);
      inspectImageDimensions(url);
    } else {
      setLogoPreviewUrl(null);
      setLogoDimensions(null);
    }
  }, [inspectImageDimensions]);

  // Query backend limits whenever payload or resolution changes
  useEffect(() => {
    let active = true;
    qrLogoApi.fetchTileLimits(config.payload, config.outputResolution).then((lim) => {
      if (active && lim) {
        setBackendLimits(lim);
      }
    });
    return () => {
      active = false;
    };
  }, [config.payload, config.outputResolution]);

  // Dynamically compute active smart limits
  const tileLimits: TileSizeLimits = useMemo(() => {
    return calculateSmartTileLimits(
      config.payload,
      config.outputResolution,
      logoDimensions,
      backendLimits
    );
  }, [config.payload, config.outputResolution, logoDimensions, backendLimits]);

  // Update configuration with partial changes
  const updateConfig = useCallback((partial: Partial<QRLogoConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      return next;
    });
    setError(null);
  }, []);

  // Apply an entire artistic preset
  const applyPreset = useCallback((preset: ArtisticPreset) => {
    setConfig((prev) => ({
      ...prev,
      ...preset.settings,
    }));
    setError(null);
  }, []);

  const loadSampleLogo = useCallback(async () => {
    try {
      setIsGenerating(true);
      setError(null);
      const { file, previewUrl } = await qrLogoApi.fetchSampleLogo();
      setLogoFileState(file);
      setLogoPreviewUrl(previewUrl);
      inspectImageDimensions(previewUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not fetch sample logo';
      setError(msg);
    } finally {
      setIsGenerating(false);
    }
  }, [inspectImageDimensions]);

  const generate = useCallback(async () => {
    const isCenterMode = config.studioMode === 'center_logo';
    const isClassicMode = config.studioMode === 'classic_styled';
    const isShapeMode = config.studioMode === 'shape_silhouette';

    if (isShapeMode && !logoFile) {
      setError('Please upload a logo image (transparent PNG preferred) for silhouette QR generation.');
      return;
    }

    let payloadToEncode = getEffectivePayload(config);

    // If dynamic tracking is enabled, create or update dynamic short URL record first
    if (config.isDynamic) {
      try {
        const contentData = getContentDataForSync(config);
        const contentType = config.contentType || 'url';
        let dynamicItem: DynamicQRItem;

        if (config.dynamicSlug) {
          dynamicItem = await qrLogoApi.updateDynamicQR(config.dynamicSlug, {
            content_type: contentType,
            content_data: contentData,
            title: config.dynamicTitle || `${contentType.toUpperCase()} Campaign`,
            tier: config.dynamicTier || 'free',
          });
        } else {
          dynamicItem = await qrLogoApi.createDynamicQR({
            content_type: contentType,
            content_data: contentData,
            title: config.dynamicTitle || `${contentType.toUpperCase()} Campaign`,
            tier: config.dynamicTier || 'free',
          });
        }

        updateConfig({
          dynamicSlug: dynamicItem.slug,
          dynamicShortUrl: dynamicItem.short_url,
          dynamicScans: dynamicItem.total_scans,
        });

        payloadToEncode = dynamicItem.short_url.startsWith('http')
          ? dynamicItem.short_url
          : `${window.location.origin}${dynamicItem.short_url}`;
      } catch (dynamicErr: any) {
        setError(`Failed to create dynamic QR tracking link: ${dynamicErr?.message || 'Error'}`);
        return;
      }
    }

    if (!payloadToEncode || !payloadToEncode.trim()) {
      setError('Please enter required content information for your selected QR type.');
      return;
    }

    const currentSeq = ++requestSeqRef.current;
    const snapshotForThisRun = computeConfigSnapshot(config, logoFile);

    try {
      setIsGenerating(true);
      setError(null);

      if (isCenterMode || isClassicMode) {
        const data = await qrLogoApi.generateCenterLogoQR(
          payloadToEncode,
          isClassicMode ? null : logoFile,
          config
        );
        if (currentSeq !== requestSeqRef.current) return;
        setResult(data);
        setLastGeneratedKey(snapshotForThisRun);
      } else {
        // Shape Silhouette mode
        let effectiveTileSize = config.tileSize;
        if (effectiveTileSize < tileLimits.minTileSize) {
          effectiveTileSize = tileLimits.minTileSize;
          updateConfig({ tileSize: effectiveTileSize });
        } else if (effectiveTileSize > tileLimits.maxTileSize) {
          effectiveTileSize = tileLimits.maxTileSize;
          updateConfig({ tileSize: effectiveTileSize });
        }
        const data = await qrLogoApi.generate(logoFile!, {
          ...config,
          payload: payloadToEncode,
          tileSize: effectiveTileSize,
        });
        if (currentSeq !== requestSeqRef.current) return;
        setResult(data);
        setLastGeneratedKey(snapshotForThisRun);
      }
    } catch (err: unknown) {
      if (currentSeq !== requestSeqRef.current) return;
      if (err instanceof QRLogoApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred during QR generation.');
      }
    } finally {
      if (currentSeq === requestSeqRef.current) {
        setIsGenerating(false);
      }
    }
  }, [logoFile, config, tileLimits, updateConfig]);

  const downloadResult = useCallback((format: DownloadFormat = config.downloadFormat, isDebug = false) => {
    if (!result) return;

    if (format === 'svg' && !isDebug) {
      if (result.svg_data) {
        const blob = new Blob([result.svg_data], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'qr-logo-art.svg';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return;
      } else {
        setError('Vector SVG data is not available for this generation. Please export as PNG or JPEG.');
        return;
      }
    }

    const base64Data = isDebug ? result.debug_image_base64 : result.image_base64;
    if (!base64Data) return;

    if (format === 'png' || isDebug) {
      const a = document.createElement('a');
      a.href = base64Data;
      a.download = `qr-logo-${isDebug ? 'debug-grid' : 'art'}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        if (format === 'jpeg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0);

        const mime = format === 'webp' ? 'image/webp' : 'image/jpeg';
        canvas.toBlob((blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `qr-logo-art.${format}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, mime, 0.95);
      };
      img.src = base64Data;
    }
  }, [result, config.downloadFormat]);

  return {
    logoFile,
    logoPreviewUrl,
    logoDimensions,
    config,
    tileLimits,
    result,
    isGenerating,
    isStale,
    error,
    backendOnline,
    setLogoFile,
    updateConfig,
    applyPreset,
    loadSampleLogo,
    generate,
    downloadResult,
    resetResult: () => {
      setResult(null);
      setLastGeneratedKey(null);
    },
    resetAll: () => {
      setConfig(DEFAULT_CONFIG);
      setLogoFileState(null);
      setLogoPreviewUrl(null);
      setLogoDimensions(null);
      setResult(null);
      setLastGeneratedKey(null);
      setError(null);
    },
  };
}
