import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FileEdit,
  FilePlus2,
  Search,
  ShieldCheck,
  Trash2,
  Wand2,
} from 'lucide-react';
import { api } from '../services/api';
import type { DocumentationRecord, ExportFormat, PageRoute } from '../shared/types';
import { ConfirmModal } from './ConfirmModal';

interface DocumentsPageProps {
  documents: DocumentationRecord[];
  onOpenDocument: (doc: DocumentationRecord, route: 'editor' | 'generator' | 'checker') => void;
  onRefresh: () => Promise<void>;
  onNavigate: (route: PageRoute) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const STATUS_LABEL: Record<DocumentationRecord['status'], string> = {
  draft: 'Draft',
  in_progress: 'In progress',
  completed: 'Completed',
};

export const DocumentsPage: React.FC<DocumentsPageProps> = ({
  documents,
  onOpenDocument,
  onRefresh,
  onNavigate,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DocumentationRecord['status']>('all');
  const [deleteTarget, setDeleteTarget] = useState<DocumentationRecord | null>(null);

  const filtered = useMemo(() => {
    return documents.filter((doc) => {
      if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.templateName.toLowerCase().includes(q) ||
        doc.projectInput.domain.toLowerCase().includes(q)
      );
    });
  }, [documents, query, statusFilter]);

  const handleDuplicate = async (doc: DocumentationRecord) => {
    try {
      await api.duplicateDocument(doc.id);
      await onRefresh();
      onNotify('success', `Duplicated "${doc.title}".`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to duplicate document.');
    }
  };

  const handleDelete = async (doc: DocumentationRecord) => {
    try {
      await api.deleteDocument(doc.id);
      await onRefresh();
      setDeleteTarget(null);
      onNotify('success', `Deleted "${doc.title}".`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to delete document.');
    }
  };

  const handleExport = async (doc: DocumentationRecord, format: ExportFormat) => {
    try {
      await api.downloadExport(doc.id, format, doc.title);
      onNotify('success', `Exported "${doc.title}" as ${format.toUpperCase()}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Export failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            My Documents
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search, reopen, duplicate, evaluate, or export saved project documentation reports.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('new')}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
        >
          <FilePlus2 className="h-4 w-4" />
          New Documentation
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project title, domain, or template..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              ['all', 'All'],
              ['completed', 'Completed'],
              ['in_progress', 'In progress'],
              ['draft', 'Draft'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === val
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Documents Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {documents.length === 0
                ? 'No documents created yet.'
                : 'No documents match your current search or status filter.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('new')}
              className="mt-4 inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
            >
              <FilePlus2 className="h-4 w-4" />
              Create New Documentation
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                  <th className="px-5 py-3">Document</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Sections</th>
                  <th className="px-4 py-3 text-right">Words</th>
                  <th className="px-4 py-3 text-right">Quality</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((doc) => {
                  const drafted = doc.sections.filter((s) => s.content.trim().length > 0).length;
                  return (
                    <tr
                      key={doc.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => onOpenDocument(doc, 'editor')}
                          className="text-left font-medium text-slate-900 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-400"
                        >
                          {doc.title}
                        </button>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {doc.templateName}
                          {doc.projectInput.domain ? ` · ${doc.projectInput.domain}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {STATUS_LABEL[doc.status]}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                        {drafted}/{doc.sections.length}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                        {doc.wordCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                        {doc.qualityScore !== null ? `${doc.qualityScore}/100` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {new Date(doc.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Generate with AI"
                            onClick={() => onOpenDocument(doc, 'generator')}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-400 dark:hover:bg-indigo-950/40"
                          >
                            <Wand2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Edit document"
                            onClick={() => onOpenDocument(doc, 'editor')}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                          >
                            <FileEdit className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Run quality check"
                            onClick={() => onOpenDocument(doc, 'checker')}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                          >
                            <ShieldCheck className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Export PDF"
                            onClick={() => void handleExport(doc, 'pdf')}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Duplicate"
                            onClick={() => void handleDuplicate(doc)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Delete"
                            onClick={() => setDeleteTarget(doc)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete document?"
        description={`Permanently remove "${deleteTarget?.title || ''}" from documents.json? This cannot be undone.`}
        confirmLabel="Delete document"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void handleDelete(deleteTarget);
        }}
      />
    </div>
  );
};
