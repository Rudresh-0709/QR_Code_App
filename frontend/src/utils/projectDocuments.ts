import type { ArtworkReferences, ProjectDocument, SavedTemplate } from '../types/phase3';
import type { QRLogoConfig } from '../types/qrLogo';
import { getContentDataForSync } from './payload';
import { DEFAULT_CONFIG } from '../hooks/useGenerateQRCodeLogo';
/** Templates replace only appearance. Content/delivery are copied intact, including private fields. */
export function applyTemplateAppearance(document: ProjectDocument, template: SavedTemplate): ProjectDocument {
  return { ...structuredClone(document), render: structuredClone(template.appearance) };
}
const common = { bodyStyle:'body_style', bodyRounding:'body_rounding', eyeFrameStyle:'eye_frame_style', eyeBallStyle:'eye_ball_style',
  backgroundColor:'background_color', colorMode:'color_mode', gradientType:'gradient_type', gradientAngle:'gradient_angle',
  originalColorSaturation:'original_color_saturation', originalColorBrightness:'original_color_brightness', originalColorContrast:'original_color_contrast', originalColorSmoothing:'original_color_smoothing' } as const;
export function wizardToProjectDocument(config: QRLogoConfig, artwork: ArtworkReferences): ProjectDocument {
  const settings: Record<string,unknown> = {};
  for (const [front,back] of Object.entries(common)) settings[back] = config[front as keyof QRLogoConfig];
  const treatment = config.studioMode || 'center_logo';
  if (treatment === 'shape_silhouette') {
    Object.assign(settings, { output_resolution:config.outputResolution, tile_size_px:config.tileSize, scale:config.density,
      spacing_px:config.tileSpacing ?? 0, module_spacing_px:config.moduleSpacing ?? 0, mode:config.mode, stagger_rows:config.staggerRows,
      row_offset_px:config.rowOffset, style:config.style, qr_rounding:config.qrRounding, round_finder_patterns:config.roundFinderPatterns,
      alpha_threshold:config.alphaThreshold, antialias:config.smoothing, edge_smoothing:config.edgeSmoothing,
      mask_upscale_factor:config.maskSmoothingStrength, foreground_color:config.foregroundColor, solid_color:config.solidColor,
      custom_color_type:config.customColorType, gradient_enabled:config.customColorType === 'gradient',
      gradient_colors:[config.gradientColorStart,config.gradientColorEnd], gradient_background_colors:[config.gradientBgStart,config.gradientBgEnd],
      gradient_stops_json:JSON.stringify(config.gradientStops.map(({offset,color}) => ({offset,color}))),
      region_color_mode:config.regionColorMode, generation_mode:config.generationMode,
      scan_optimization_enabled:config.scanOptimizationEnabled, auto_functional_region:config.autoFunctionalRegion, transparent_background:config.transparentBackground });
  } else {
    const center=config.centerLogoConfig;
    Object.assign(settings, { output_resolution:config.outputResolution, foreground_color:config.solidColor, eye_frame_color:config.eyeFrameColor,
      eye_ball_color:config.eyeBallColor, transparent_background:config.transparentBackground,
      gradient_enabled:config.customColorType === 'gradient' && config.colorMode === 'custom',
      gradient_colors:[config.gradientColorStart,config.gradientColorEnd], gradient_stops:config.gradientStops.map(({offset,color}) => ({offset,color})),
      center_style:center?.centerStyle ?? 'badge', logo_shape:center?.logoShape ?? 'circle', logo_size_ratio:center?.logoSizeRatio ?? .22,
      logo_padding_modules:center?.logoPaddingModules ?? 1.5, module_scale:center?.moduleScale ?? 1,
      logo_border_color:center?.logoBorderColor, logo_border_width_px:center?.logoBorderWidthPx ?? 0, trim_padding:center?.trimPadding ?? true,
      fit_mode:center?.fitMode ?? 'contain', clip_artwork:center?.clipArtwork ?? true, qr_version:center?.qrVersion,
      cta_frame_style:config.ctaFrameConfig?.frameStyle ?? 'none', cta_text:config.ctaFrameConfig?.ctaText ?? 'SCAN ME',
      cta_text_color:config.ctaFrameConfig?.ctaTextColor ?? '#FFFFFF', cta_frame_bg_color:config.ctaFrameConfig?.ctaFrameBgColor ?? '#000000' });
  }
  if (config.errorCorrection) settings.error_correction = config.errorCorrection;
  return { schema_version:1, content:{ type:config.contentType || 'url', data:getContentDataForSync(config) },
    delivery:{ mode:(config.useShortUrlBridge || config.isDynamic) ? 'dynamic' : 'static', tier:config.dynamicTier || 'free', dynamic_slug:config.bridgeId || config.dynamicSlug },
    render:{ treatment, settings, artwork }, export_settings:{format:config.downloadFormat,width_mm:100} };
}
/** Reset preview evidence before passing this patch and the restored File to the existing wizard hook. */
export function projectToWizardPatch(document: ProjectDocument, publicBaseUrl: string): Partial<QRLogoConfig> {
  if (document.render.treatment === 'image_qr') throw new Error('Restore Image QR through useImageQRCode with the background File.');
  const s=document.render.settings; const patch: Partial<QRLogoConfig> = structuredClone(DEFAULT_CONFIG);
  const data=document.content.data;
  patch.payload=String(data.url || (document.content.type==='phone' ? data.phone || '' : ''));
  patch.plainText=document.content.type==='text' ? String(data.text || '') : '';
  if(document.content.type==='wifi') patch.wifiData={ssid:String(data.ssid || ''),encryption:(data.encryption || 'WPA') as 'WPA'|'WEP'|'nopass',password:String(data.password || ''),hidden:Boolean(data.hidden)};
  if(['vcard','mecard'].includes(document.content.type)) patch.vcardData={firstName:String(data.first_name || ''),lastName:String(data.last_name || ''),phone:String(data.phone || ''),email:String(data.email || ''),company:String(data.company || ''),jobTitle:String(data.job_title || ''),website:String(data.website || ''),address:String(data.address || '')};
  if(document.content.type==='whatsapp')patch.whatsappData={phone:String(data.phone || ''),message:String(data.message || '')};
  if(document.content.type==='email')patch.emailData={email:String(data.email || ''),subject:String(data.subject || ''),body:String(data.body || '')};
  if(document.content.type==='sms')patch.smsData={phone:String(data.phone || ''),message:String(data.message || '')};
  patch.downloadFormat=document.export_settings?.format || 'png';
  for (const [front,back] of Object.entries(common)) if (s[back] !== undefined) Object.assign(patch,{[front]:s[back]});
  Object.assign(patch,{ studioMode:document.render.treatment, contentType:document.content.type, contentData:structuredClone(document.content.data),
    isDynamic:document.delivery.mode === 'dynamic' && !['vcard','mecard'].includes(document.content.type),
    useShortUrlBridge:document.delivery.mode === 'dynamic' && ['vcard','mecard'].includes(document.content.type),
    bridgeId:document.delivery.mode === 'dynamic' && ['vcard','mecard'].includes(document.content.type) ? document.delivery.dynamic_slug || undefined : undefined,
    bridgeShortUrl:document.delivery.mode === 'dynamic' && ['vcard','mecard'].includes(document.content.type) && document.delivery.dynamic_slug ? publicBaseUrl.replace(/\/$/,'')+'/c/'+document.delivery.dynamic_slug : undefined,
    dynamicSlug:document.delivery.dynamic_slug || undefined, dynamicTier:document.delivery.tier,
    dynamicShortUrl:document.delivery.dynamic_slug ? publicBaseUrl.replace(/\/$/,'')+'/q/'+document.delivery.dynamic_slug : undefined,
    dynamicContentKey:JSON.stringify([document.content.type,document.content.data]), outputResolution:s.output_resolution,
    transparentBackground:s.transparent_background, errorCorrection:s.error_correction });
  if (document.render.treatment !== 'shape_silhouette') {
    patch.centerLogoConfig = { centerStyle:s.center_style,logoShape:s.logo_shape,logoSizeRatio:s.logo_size_ratio,
      logoPaddingModules:s.logo_padding_modules,moduleScale:s.module_scale,logoBorderColor:s.logo_border_color,
      logoBorderWidthPx:s.logo_border_width_px,trimPadding:s.trim_padding,fitMode:s.fit_mode,clipArtwork:s.clip_artwork,qrVersion:s.qr_version } as QRLogoConfig['centerLogoConfig'];
    patch.ctaFrameConfig = { frameStyle:s.cta_frame_style,ctaText:s.cta_text,ctaTextColor:s.cta_text_color,ctaFrameBgColor:s.cta_frame_bg_color } as QRLogoConfig['ctaFrameConfig'];
    const colors=s.gradient_colors as string[] | undefined;
    if(colors) Object.assign(patch,{gradientColorStart:colors[0],gradientColorEnd:colors[1]});
    Object.assign(patch,{ solidColor:s.foreground_color, gradientStops:s.gradient_stops, gradientEnabled:s.gradient_enabled,
      customColorType:s.gradient_enabled ? 'gradient' : 'solid', eyeFrameColor:s.eye_frame_color,eyeBallColor:s.eye_ball_color });
  } else {
    const mapping: Record<string,string> = { tileSize:'tile_size_px',density:'scale',tileSpacing:'spacing_px',moduleSpacing:'module_spacing_px',
      mode:'mode',staggerRows:'stagger_rows',rowOffset:'row_offset_px',style:'style',qrRounding:'qr_rounding',roundFinderPatterns:'round_finder_patterns',
      alphaThreshold:'alpha_threshold',smoothing:'antialias',edgeSmoothing:'edge_smoothing',maskSmoothingStrength:'mask_upscale_factor',
      foregroundColor:'foreground_color',solidColor:'solid_color',customColorType:'custom_color_type',regionColorMode:'region_color_mode',
      gradientEnabled:'gradient_enabled',generationMode:'generation_mode',scanOptimizationEnabled:'scan_optimization_enabled',autoFunctionalRegion:'auto_functional_region' };
    for (const [front,back] of Object.entries(mapping)) Object.assign(patch,{[front]:s[back]});
    if (s.gradient_stops_json) patch.gradientStops=JSON.parse(String(s.gradient_stops_json));
    const colors=s.gradient_colors as string[] | undefined; const backgrounds=s.gradient_background_colors as string[] | undefined;
    if(colors) Object.assign(patch,{gradientColorStart:colors[0],gradientColorEnd:colors[1]});
    if(backgrounds) Object.assign(patch,{gradientBgStart:backgrounds[0],gradientBgEnd:backgrounds[1]});
  }
  return patch;
}
export function imageProjectDocument(content: ProjectDocument['content'], settings: import('../types/phase3').ImageQRSettings, background: string): ProjectDocument {
  return {schema_version:1,content,delivery:{mode:'static',tier:'free'},render:{treatment:'image_qr',settings:{...settings},artwork:{background}}};
}
