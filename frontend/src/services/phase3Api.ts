import type { ContentInput, ImagePreparation, ImageQRResult, ImageQRSettings } from '../types/phase3';
import { API_BASE } from '../config';
export async function featureRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const fullUrl = url.startsWith('/api') ? `${API_BASE}${url}` : url;
  const response = await fetch(fullUrl, options);
  if (!response.ok) {
    const body = await response.json().catch(() => ({ detail: `HTTP ${response.status}` }));
    throw new Error(typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail));
  }
  return response.json();
}
export const imageQRApi = {
  prepare(background: File, signal?: AbortSignal): Promise<ImagePreparation> {
    const form = new FormData(); form.append('background', background, background.name);
    return featureRequest('/api/image-qr/prepare', { method: 'POST', body: form, signal });
  },
  generate(background: File, content: ContentInput, settings: ImageQRSettings, signal?: AbortSignal, validation: 'none' | 'quick' | 'full' = 'quick'): Promise<ImageQRResult> {
    const form = new FormData(); form.append('background', background, background.name);
    form.append('content_type', content.type); form.append('content_json', JSON.stringify(content.data));
    form.append('settings_json', JSON.stringify(settings)); form.append('validation_level', validation);
    return featureRequest('/api/image-qr/generate', { method: 'POST', body: form, signal });
  },
};

import type { ArtworkAsset, ArtworkReferences, DesignSpec, ProjectDocument, ProjectSummary, SavedProject, SavedTemplate } from '../types/phase3';
/** Token remains in the caller's session; never stored in project/template documents. */
export function createManagementApi(token?: () => string | undefined) {
  const headers = (): Record<string,string> => { const value = token?.(); return value ? { Authorization: `Bearer ${value}` } : {}; };
  const request = <T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST', signal?: AbortSignal) =>
    featureRequest<T>('/api/manage' + path, { method, signal,
      headers: { ...headers(), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body) });
  const blob = async (path: string, signal?: AbortSignal) => {
    const response = await fetch(`${API_BASE}/api/manage` + path, { headers: headers(), signal });
    if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
    return response.blob();
  };
  return {
    request, blob,
    uploadBulkCSV: (form: FormData, signal?: AbortSignal) => featureRequest<{table:import('../types/phase3').CSVTable;limits:{bytes:number;rows:number;columns:number;cell_bytes:number}}>('/api/manage/bulk/parse', {method:'POST',headers:headers(),body:form,signal}),
    listProjects: (signal?: AbortSignal) => request<ProjectSummary[]>('/projects', undefined, 'GET', signal),
    getProject: (id: string, signal?: AbortSignal) => request<SavedProject>(`/projects/${id}`, undefined, 'GET', signal),
    saveProject: (title: string, document: ProjectDocument) => request<SavedProject>('/projects', { title, document }),
    updateProject: (id: string, title: string, document: ProjectDocument, expected_revision: number) => request<SavedProject>(`/projects/${id}`, { title, document, expected_revision }, 'PUT'),
    duplicateProject: (id: string) => request<SavedProject>(`/projects/${id}/duplicate`, {}),
    deleteProject: (id: string) => request<{deleted:string}>(`/projects/${id}`, undefined, 'DELETE'),
    previewProject: (id: string, expected_revision: number, signal?: AbortSignal) => request<import('../types/phase3').FeatureGenerationResult>(`/projects/${id}/preview`, { expected_revision, validation_level: 'quick' }, 'POST', signal),
    getTemplate: (id: string, signal?: AbortSignal) => request<SavedTemplate>(`/templates/${id}`, undefined, 'GET', signal),
    getProjectRevisions: (id: string, signal?: AbortSignal) => request<Array<{revision:number;document:ProjectDocument;requires_regeneration:true}>>(`/projects/${id}/revisions`, undefined, 'GET', signal),
    listTemplates: (signal?: AbortSignal) => request<SavedTemplate[]>('/templates', undefined, 'GET', signal),
    saveTemplate: (title: string, appearance: DesignSpec) => request<SavedTemplate>('/templates', { title, appearance }),
    updateTemplate: (id: string, title: string, appearance: DesignSpec, expected_revision: number) => request<SavedTemplate>(`/templates/${id}`, { title, appearance, expected_revision }, 'PUT'),
    duplicateTemplate: (id: string) => request<SavedTemplate>(`/templates/${id}/duplicate`, {}),
    deleteTemplate: (id: string) => request<{deleted:string}>(`/templates/${id}`, undefined, 'DELETE'),
    applyTemplate: (projectId: string, template_id: string, expected_revision: number) => request<SavedProject>(`/projects/${projectId}/apply-template`, { template_id, expected_revision }),
    listArtwork: (signal?: AbortSignal) => request<ArtworkAsset[]>('/artwork', undefined, 'GET', signal),
    async uploadArtwork(file: File, role: keyof ArtworkReferences): Promise<ArtworkAsset> {
      const form = new FormData(); form.append('file', file, file.name); form.append('role', role);
      return featureRequest('/api/manage/artwork', { method: 'POST', headers: headers(), body: form });
    },
    getArtwork: (id: string, signal?: AbortSignal) => blob(`/artwork/${id}`, signal),
    deleteArtwork: (id: string) => request<{deleted:string}>(`/artwork/${id}`, undefined, 'DELETE'),
  };
}
export const managementApi = createManagementApi();

import type { BulkInput, BulkJob, BulkPreviewRow, CSVTable } from '../types/phase3';
export function createBulkApi(management = managementApi) {
  return {
    sample: (contentType = 'url', signal?: AbortSignal) => management.blob(`/bulk/sample.csv?content_type=${encodeURIComponent(contentType)}`,signal),
    async parse(file: File, signal?: AbortSignal): Promise<{table:CSVTable;limits:{bytes:number;rows:number;columns:number;cell_bytes:number}}> {
      // Use the same authentication path as the management client for multipart uploads.
      const form = new FormData(); form.append('file',file,file.name);
      return management.uploadBulkCSV(form,signal);
    },
    preview: (input:BulkInput,signal?:AbortSignal) => management.request<{rows:BulkPreviewRow[];creates_dynamic_records:false}>('/bulk/preview',input,'POST',signal),
    create: (input:BulkInput,idempotencyKey:string,signal?:AbortSignal) => management.request<BulkJob>('/bulk/jobs',{...input,idempotency_key:idempotencyKey},'POST',signal),
    list: (signal?:AbortSignal) => management.request<BulkJob[]>('/bulk/jobs',undefined,'GET',signal),
    get: (id:string,signal?:AbortSignal) => management.request<BulkJob>(`/bulk/jobs/${id}`,undefined,'GET',signal),
    start: (id:string) => management.request<BulkJob>(`/bulk/jobs/${id}/start`,{}),
    retry: (id:string) => management.request<BulkJob>(`/bulk/jobs/${id}/retry`,{}),
    cancel: (id:string) => management.request<BulkJob>(`/bulk/jobs/${id}/cancel`,{}),
    download: (id:string,signal?:AbortSignal) => management.blob(`/bulk/jobs/${id}/download`,signal),
    remove: (id:string) => management.request<{deleted:string;dynamic_records_retained:true}>(`/bulk/jobs/${id}`,undefined,'DELETE'),
  };
}
export const bulkApi = createBulkApi();
