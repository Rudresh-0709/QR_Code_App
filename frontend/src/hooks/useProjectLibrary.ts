import { useCallback, useEffect, useRef, useState } from 'react';
import type { DesignSpec, ProjectDocument, ProjectSummary, RestoredProject, SavedProject, SavedTemplate } from '../types/phase3';
import { managementApi } from '../services/phase3Api';
import { RequestGate } from '../utils/requestGate';
/** Reopen returns configuration AND Files, with an explicit regeneration requirement. */
export function useProjectLibrary(api = managementApi) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [templates, setTemplates] = useState<SavedTemplate[]>([]);
  const [opened, setOpened] = useState<RestoredProject | null>(null);
  const [state, setState] = useState<'idle'|'loading'|'ready'|'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const listing = useRef(new RequestGate()); const opening = useRef(new RequestGate());
  const refresh = useCallback(async () => {
    const request = listing.current.begin(); setState('loading'); setError(null);
    try { const [p,t] = await Promise.all([api.listProjects(request.signal),api.listTemplates(request.signal)]);
      if (request.isCurrent()) { setProjects(p); setTemplates(t); setState('ready'); }
    } catch (err) { if (request.isCurrent()) { setState('error'); setError(err instanceof Error ? err.message : 'Library loading failed'); } }
  }, [api]);
  const reopen = useCallback(async (id: string): Promise<RestoredProject | null> => {
    const request = opening.current.begin(); setState('loading'); setError(null);
    try {
      const project = await api.getProject(id, request.signal);
      const pairs = await Promise.all(Object.entries(project.document.render.artwork).filter(([,ref]) => !!ref).map(async ([role,ref]) =>
        [role, new File([await api.getArtwork(ref!, request.signal)], `${role}.png`, { type: 'image/png' })] as const));
      if (!request.isCurrent()) return null;
      const workspace: RestoredProject = { project, artwork: Object.fromEntries(pairs), requiresRegeneration: true };
      setOpened(workspace); setState('ready'); return workspace;
    } catch (err) { if (request.isCurrent()) { setState('error'); setError(err instanceof Error ? err.message : 'Project restore failed'); } return null; }
  }, [api]);
  const save = useCallback(async (title: string, document: ProjectDocument, existing?: SavedProject) => {
    const saved = existing ? await api.updateProject(existing.id,title,document,existing.revision) : await api.saveProject(title,document);
    await refresh(); return saved;
  }, [api,refresh]);
  const duplicate = useCallback(async (id: string) => { const copy = await api.duplicateProject(id); await refresh(); return copy; }, [api,refresh]);
  const remove = useCallback(async (id: string) => { await api.deleteProject(id); if (opened?.project.id === id) { opening.current.invalidate(); setOpened(null); } await refresh(); }, [api,opened,refresh]);
  const saveTemplate = useCallback(async (title: string, appearance: DesignSpec, existing?: SavedTemplate) => {
    const template = existing ? await api.updateTemplate(existing.id,title,appearance,existing.revision) : await api.saveTemplate(title,appearance);
    await refresh(); return template;
  }, [api,refresh]);
  useEffect(() => () => { listing.current.invalidate(); opening.current.invalidate(); }, []);
  return { projects, templates, opened, state, error, refresh, reopen, save, duplicate, remove, saveTemplate,
    applyTemplate: api.applyTemplate, duplicateTemplate: api.duplicateTemplate, deleteTemplate: api.deleteTemplate, api };
}
