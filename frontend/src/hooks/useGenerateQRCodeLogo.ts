import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  QRLogoConfig,
  QRLogoGenerationResult,
  DownloadFormat,
  TileSizeLimits,
  ArtisticPreset,
} from '../types/qrLogo';
import { qrLogoApi, QRLogoApiError } from '../services/qrLogoApi';
import { calculateSmartTileLimits } from '../utils/qrLimits';
import { buildVCardString } from '../utils/vcard';

export const DEFAULT_CONFIG: QRLogoConfig = {
  payload: 'https://lotus.example',
  payloadMode: 'url',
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
  gradientEnabled: true,
  gradientColorStart: '#A71550',
  gradientColorEnd: '#145A3A',
  gradientBgStart: '#FFF0F6',
  gradientBgEnd: '#EDF7EF',
  regionColorMode: 'vertical_gradient',
  foregroundColor: '#000000',
  backgroundColor: '#FFFFFF',
  transparentBackground: true,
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
  bodyStyle: 'rounded',
  bodyRounding: 0.24,
  eyeFrameStyle: 'rounded',
  eyeBallStyle: 'rounded',
  colorMode: 'custom',
  customColorType: 'gradient',
  solidColor: '#111827',
  gradientType: 'linear',
  gradientAngle: 90,
  gradientStops: [
    { offset: 0.0, color: '#A71550' },
    { offset: 1.0, color: '#145A3A' },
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
    if (!logoFile) {
      setError('Please upload a logo image (transparent PNG preferred) before generating.');
      return;
    }
    let effectivePayload = config.payload;
    if (config.payloadMode === 'vcard' && config.vcardData) {
      const vcardStr = buildVCardString(config.vcardData);
      if (vcardStr && (!effectivePayload || effectivePayload.startsWith('BEGIN:VCARD'))) {
        effectivePayload = vcardStr;
      }
    }

    if (!effectivePayload || !effectivePayload.trim()) {
      setError(
        config.payloadMode === 'vcard'
          ? 'Please enter contact details (name, phone, or email) for your vCard.'
          : 'Please enter a destination URL or text payload.'
      );
      return;
    }

    // Auto-clamp tile size to safe limits
    let effectiveTileSize = config.tileSize;
    if (effectiveTileSize < tileLimits.minTileSize) {
      effectiveTileSize = tileLimits.minTileSize;
      updateConfig({ tileSize: effectiveTileSize });
    } else if (effectiveTileSize > tileLimits.maxTileSize) {
      effectiveTileSize = tileLimits.maxTileSize;
      updateConfig({ tileSize: effectiveTileSize });
    }

    try {
      setIsGenerating(true);
      setError(null);
      const data = await qrLogoApi.generate(logoFile, {
        ...config,
        payload: effectivePayload,
        tileSize: effectiveTileSize,
      });
      setResult(data);
    } catch (err: unknown) {
      if (err instanceof QRLogoApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred during QR generation.');
      }
    } finally {
      setIsGenerating(false);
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
    error,
    backendOnline,
    setLogoFile,
    updateConfig,
    applyPreset,
    loadSampleLogo,
    generate,
    downloadResult,
    resetResult: () => setResult(null),
  };
}
