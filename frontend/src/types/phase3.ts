import type { ArtifactIdentity, ContentData, ScanValidation } from './content';
import type { DownloadFormat } from './qrLogo';
export type RenderingTreatment = 'classic_styled' | 'center_logo' | 'shape_silhouette' | 'image_qr';
export type ExportFormat = DownloadFormat;
export interface ImageQRSettings {
  width: number; height: number; fit: 'contain' | 'cover'; image_x: number; image_y: number;
  brightness: number; contrast: number; canvas_color: string;
  qr_size: number; qr_x: number; qr_y: number; plate_color: string; plate_opacity: number;
  plate_padding: number; foreground_color: string; error_correction: 'L' | 'M' | 'Q' | 'H';
}
export interface ImageQRResult extends ArtifactIdentity {
  success: boolean; image_base64: string; svg_data: string; artifact_expires_in: number;
  report: { mode: 'image_qr'; requested_settings: ImageQRSettings; applied_settings: ImageQRSettings & { qr_box: number[]; image_box: number[]; source_crop_box: number[]; quiet_zone_modules: 4; functional_regions_protected: true };
    validation: ScanValidation; scan_status: string; scannable: boolean; reported_adjustments: string[]; limitations: string[] };
}
export interface ImagePreparation { width: number; height: number; prepared_png_base64: string; bytes: number; media_type: 'image/png'; }
export interface ContentInput { type: string; data: ContentData; }
export interface ArtworkReferences { background?: string | null; center_logo?: string | null; silhouette_mask?: string | null; }
export interface DesignSpec { treatment: RenderingTreatment; settings: Record<string, unknown>; artwork: ArtworkReferences; }
export interface DeliverySpec { mode: 'static' | 'dynamic'; dynamic_slug?: string | null; tier: 'free' | 'pro'; }
export interface ProjectDocument { schema_version: 1; content: ContentInput; delivery: DeliverySpec; render: DesignSpec; export_settings?: { format: ExportFormat; width_mm: number }; }
export interface SavedProject { id: string; title: string; revision: number; document: ProjectDocument; requires_regeneration: true; validation: null; trackable: boolean; created_at: string; updated_at: string; }
export interface ProjectSummary { id: string; title: string; revision: number; treatment: RenderingTreatment; updated_at: string; }
export interface SavedTemplate { id: string; title: string; revision: number; schema_version: 1; appearance: DesignSpec; }
export interface ArtworkAsset { id: string; role: keyof ArtworkReferences; sha256: string; width: number; height: number; bytes: number; media_type: 'image/png'; }
export interface RestoredProject { project: SavedProject; artwork: Partial<Record<keyof ArtworkReferences, File>>; requiresRegeneration: true; }
export interface CSVTable { headers: string[]; rows: string[][]; }
export interface BulkInput {
  table: CSVTable; content_type: string; mapping: Record<string,string>;
  design?: DesignSpec; template_id?: string; delivery: DeliverySpec; format: ExportFormat; width_mm?: number;
}
export interface BulkPreviewRow { row_number:number; source_record:number; content_type:string; data:Record<string,unknown>; payload:string|null;
  valid:boolean; field_errors:Record<string,string>; filename:string; trackable:false; tracking_requested:boolean; }
export type BulkJobState = 'planned'|'queued'|'running'|'cancel_requested'|'cancelled'|'completed'|'partial_failed'|'failed'|'interrupted';
export interface BulkRowOutcome { row_number:number; content_type:string; filename:string; status:'pending'|'processing'|'completed'|'failed_validation'|'failed_render'|'failed_export'|'failed_limit'|'cancelled'|'interrupted';
  attempts:number; error:string|null; validation:ScanValidation|null; dynamic_slug:string|null; trackable:boolean; bytes:number; }
export interface BulkJob { id:string; state:BulkJobState; total:number; processed:number; progress:number; counts:Record<string,number>;
  limits:{ rows:number; attempts:number; job_seconds:number; output_bytes:number }; rows:BulkRowOutcome[]; }

export interface FeatureGenerationResult extends ArtifactIdentity {
  success:boolean; image_base64:string; svg_data?:string; artifact_expires_in:number; generation_time_ms?:number;
  report:{ validation:ScanValidation; scan_status:string; requested_settings?:Record<string,unknown>; applied_settings?:Record<string,unknown>;
    limitations?:string[]; dimensions?:number[]; output_size?:number[]; [key:string]:unknown };
  project_id?:string; revision?:number; trackable?:boolean;
}
