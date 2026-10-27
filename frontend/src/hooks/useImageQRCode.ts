import { useCallback, useEffect, useRef, useState } from 'react';
import type { ContentInput, ExportFormat, ImageQRResult, ImageQRSettings } from '../types/phase3';
import type { AsyncState, ScanValidation } from '../types/content';
import { imageQRApi } from '../services/phase3Api';
import { qrLogoApi } from '../services/qrLogoApi';
import { RequestGate } from '../utils/requestGate';
export const DEFAULT_IMAGE_QR: ImageQRSettings = { width: 900, height: 900, fit: 'cover', image_x: .5, image_y: .5,
  brightness: 1, contrast: 1, canvas_color: '#FFFFFF', qr_size: 500, qr_x: .5, qr_y: .5,
  plate_color: '#FFFFFF', plate_opacity: 1, plate_padding: 12, foreground_color: '#000000', error_correction: 'H' };
export function useImageQRCode(options: { livePreview?: boolean; delayMs?: number } = {}) {
  const [settings, setSettings] = useState(DEFAULT_IMAGE_QR);
  const [content, setContentState] = useState<ContentInput>({ type: 'url', data: { url: '' } });
  const [background, setBackgroundState] = useState<File | null>(null);
  const [fileVersion, setFileVersion] = useState(0);
  const [result, setResult] = useState<ImageQRResult | null>(null);
  const [renderState, setRenderState] = useState<AsyncState>('idle');
  const [validationState, setValidationState] = useState<AsyncState>('idle');
  const [exportState, setExportState] = useState<AsyncState>('idle');
  const [validation, setValidation] = useState<ScanValidation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const gate = useRef(new RequestGate()); const deep = useRef(new RequestGate()); const exporting = useRef(new RequestGate());
  const preparing = useRef(new RequestGate());
  const key = JSON.stringify([content, settings, fileVersion]); const latest = useRef(key); latest.current = key;
  const generated = useRef<string | null>(null);
  const stale = Boolean(result && generated.current !== key);
  const invalidate = useCallback(() => { gate.current.invalidate(); deep.current.invalidate(); exporting.current.invalidate();
    setValidation(null); setValidationState('stale'); setRenderState('stale'); setExportState('idle'); setError(null); }, []);
  const setBackground = useCallback((file: File | null) => { preparing.current.invalidate(); invalidate(); setBackgroundState(file); setFileVersion(v => v+1); }, [invalidate]);
  const setContent = useCallback((value: ContentInput) => { invalidate(); setContentState(value); }, [invalidate]);
  const updateSettings = useCallback((patch: Partial<ImageQRSettings>) => { invalidate(); setSettings(prev => ({ ...prev, ...patch })); }, [invalidate]);
  const prepareBackground = useCallback(async (file: File) => {
    const request = preparing.current.begin();
    try {
      const prepared = await imageQRApi.prepare(file, request.signal);
      if (!request.isCurrent()) return null;
      // Reuse the validated upload: a small JPEG may expand beyond the upload limit as PNG.
      // The server applies the same EXIF/metadata normalization on every render.
      setBackground(file);
      return prepared;
    } catch (err) { if (request.isCurrent()) setError(err instanceof Error ? err.message : 'Image preparation failed'); return null; }
  }, [setBackground]);
  const preview = useCallback(async () => {
    const request = gate.current.begin(); const snapshot = key; deep.current.invalidate(); exporting.current.invalidate();
    setRenderState('updating'); setValidation(null); setError(null);
    try {
      if (!background) throw new Error('Prepare a background image in the Logo step.');
      const data = await imageQRApi.generate(background, content, settings, request.signal);
      if (!request.isCurrent() || latest.current !== snapshot) return;
      generated.current = snapshot; setResult(data); setRenderState('current');
    } catch (err) { if (request.isCurrent() && latest.current === snapshot) { setRenderState('error'); setError(err instanceof Error ? err.message : 'Image QR generation failed'); } }
  }, [background, content, settings, key]);
  const previewRef = useRef(preview); previewRef.current = preview;
  useEffect(() => { if (!options.livePreview || !background) return;
    const timer = setTimeout(() => void previewRef.current(), Math.max(200, options.delayMs ?? 400));
    return () => clearTimeout(timer);
  }, [key, options.livePreview, options.delayMs, background]);
  useEffect(() => {
    if (!result || stale || renderState !== 'current') return;
    const request = deep.current.begin(); const snapshot = key;
    const timer = setTimeout(async () => { setValidationState('updating');
      try { const value = await qrLogoApi.validateArtifact(result, request.signal);
        if (request.isCurrent() && latest.current === snapshot) { setValidation(value); setValidationState('current'); }
      } catch (err) { if (request.isCurrent()) { setValidationState('error'); setError(err instanceof Error ? err.message : 'Validation failed'); } }
    }, 1200);
    return () => { clearTimeout(timer); deep.current.invalidate(); };
  }, [result?.artifact_id, stale, key, renderState]);
  const exportResult = useCallback(async (format: ExportFormat, widthMm = 100) => {
    if (!result || stale || renderState !== 'current') throw new Error('Regenerate current settings before export.');
    const request = exporting.current.begin(); const snapshot = key; setExportState('updating');
    try { const exported = await qrLogoApi.exportArtifact(result, format, request.signal, widthMm);
      if (!request.isCurrent() || latest.current !== snapshot) return null;
      setExportState('current'); return exported;
    } catch (err) { if (request.isCurrent()) setExportState('error'); throw err; }
  }, [result, stale, renderState, key]);
  useEffect(() => () => { gate.current.invalidate(); deep.current.invalidate(); exporting.current.invalidate(); preparing.current.invalidate(); }, []);
  return { treatment: 'image_qr' as const, settings, content, background, result, stale, renderState, validationState, exportState,
    validation: stale ? null : validation, error, setContent, setBackground, prepareBackground, updateSettings, preview, exportResult };
}
