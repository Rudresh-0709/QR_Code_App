export type ContentData = Record<string, string | number | boolean | null | undefined>;
export interface ContentField {
  id: string; label: string; required: boolean;
  kind: 'text' | 'textarea' | 'url' | 'tel' | 'email' | 'number' | 'password' | 'boolean' | 'select' | 'datetime';
  default: string | boolean | number; example: string; help: string;
  pattern: string | null; options: string[];
}
export interface ContentDefinition {
  id: string; category: string; label: string; aliases: string[]; fields: ContentField[];
  builder: string; static: boolean; dynamic: boolean; infrastructure: string[]; dynamic_infrastructure: string[]; help: string;
  handle_base: string | null; handle_pattern: string | null;
}
export interface ContentValidation {
  valid: boolean; field_errors: Record<string, string>; payload: string | null; utf8_bytes?: number;
}
export type ValidationStatus = 'software_checks_passed' | 'limited_scan_reliability' | 'scan_checks_failed'
  | 'not_checked' | 'validation_unavailable' | 'validation_error';
export interface ScanValidation {
  status: ValidationStatus; scannable: boolean; decoded_text?: string; matches_expected: boolean;
  robustness_score: number; robustness_performed: boolean; physical_phone_guarantee: false;
  decoder_states: Record<string, string>; decoders_tested: string[]; decoders_passed: string[];
}
export type AsyncState = 'idle' | 'updating' | 'current' | 'stale' | 'error';
export interface ArtifactIdentity { artifact_id: string; artifact_fingerprint: string; }
export interface ExportMetadata extends ArtifactIdentity {
  format: string; dimensions: [number, number]; width_mm: number | null;
  vector_qr: boolean; embedded_raster_artwork: boolean; validation: ScanValidation;
}
