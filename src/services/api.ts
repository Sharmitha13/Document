import type {
  AppSettings,
  DiagramSuggestion,
  DocumentSection,
  DocumentationRecord,
  DocumentationTemplate,
  ExportFormat,
  GenerationHistoryEntry,
  ImproveAction,
  ProjectInput,
  QualityReport,
} from '../shared/types';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      // Keep fallback message
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export interface DashboardPayload {
  stats: {
    totalDocuments: number;
    completedDocuments: number;
    totalWords: number;
    avgQualityScore: number | null;
    templateCount: number;
  };
  recentDocuments: DocumentationRecord[];
  templates: DocumentationTemplate[];
  history: GenerationHistoryEntry[];
  settings: AppSettings;
}

export const api = {
  getDashboard: () => requestJson<DashboardPayload>('/api/dashboard'),

  getDocuments: () => requestJson<DocumentationRecord[]>('/api/documents'),
  getDocument: (id: string) => requestJson<DocumentationRecord>(`/api/documents/${encodeURIComponent(id)}`),
  createDocument: (projectInput: ProjectInput, templateId: string) =>
    requestJson<DocumentationRecord>('/api/documents', {
      method: 'POST',
      body: JSON.stringify({ projectInput, templateId }),
    }),
  updateDocument: (id: string, payload: Partial<DocumentationRecord>) =>
    requestJson<DocumentationRecord>(`/api/documents/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  duplicateDocument: (id: string) =>
    requestJson<DocumentationRecord>(`/api/documents/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
    }),
  deleteDocument: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  generateSection: (documentId: string, sectionId: string, customInstruction?: string) =>
    requestJson<{ document: DocumentationRecord; section: DocumentSection }>(
      `/api/documents/${encodeURIComponent(documentId)}/generate-section`,
      {
        method: 'POST',
        body: JSON.stringify({ sectionId, customInstruction }),
      }
    ),

  suggestDiagrams: (documentId: string) =>
    requestJson<{ document: DocumentationRecord; diagramSuggestions: DiagramSuggestion[] }>(
      `/api/documents/${encodeURIComponent(documentId)}/suggest-diagrams`,
      { method: 'POST' }
    ),

  improveContent: (
    text: string,
    action: ImproveAction,
    sectionTitle: string,
    projectTitle: string
  ) =>
    requestJson<{ revisedText: string }>('/api/ai/improve', {
      method: 'POST',
      body: JSON.stringify({ text, action, sectionTitle, projectTitle }),
    }),

  getQualityReport: (documentId: string) =>
    requestJson<QualityReport>(`/api/documents/${encodeURIComponent(documentId)}/quality`),

  getTemplates: () => requestJson<DocumentationTemplate[]>('/api/templates'),
  createTemplate: (tpl: Omit<DocumentationTemplate, 'id' | 'isCustom'>) =>
    requestJson<DocumentationTemplate>('/api/templates', {
      method: 'POST',
      body: JSON.stringify(tpl),
    }),
  deleteTemplate: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/templates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getHistory: () => requestJson<GenerationHistoryEntry[]>('/api/history'),

  getSettings: () => requestJson<AppSettings>('/api/settings'),
  saveSettings: (settings: Partial<AppSettings>) =>
    requestJson<AppSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  restoreBackup: (backupPayload: unknown) =>
    requestJson<{ ok: boolean; restoredDocuments: number }>('/api/workspace/restore', {
      method: 'POST',
      body: JSON.stringify(backupPayload),
    }),

  async downloadExport(documentId: string, format: ExportFormat, fallbackTitle: string): Promise<void> {
    const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}/export/${format}`);
    if (!res.ok) {
      let msg = `Export failed (${res.status})`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body?.error) msg = body.error;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const safeBase =
      fallbackTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'project-documentation';
    const filename = match?.[1] || `${safeBase}.${format}`;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async downloadBackup(): Promise<void> {
    const res = await fetch('/api/workspace/backup');
    if (!res.ok) throw new Error('Failed to export JSON backup');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'documentation-assistant-backup.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
