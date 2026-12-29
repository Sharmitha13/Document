import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileEdit,
  Loader2,
  Network,
  Play,
  RefreshCw,
  Square,
  Wand2,
} from 'lucide-react';
import { api } from '../services/api';
import type { DocumentationRecord, PageRoute } from '../shared/types';

interface GeneratorPageProps {
  documents: DocumentationRecord[];
  activeDocument: DocumentationRecord | null;
  onSelectDocument: (doc: DocumentationRecord) => void;
  onDocumentUpdated: (doc: DocumentationRecord) => void;
  onNavigate: (route: PageRoute) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const SECTION_STATUS_TEXT: Record<string, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'text-slate-500 dark:text-slate-400' },
  generating: { label: 'Generating...', className: 'text-indigo-700 dark:text-indigo-400' },
  generated: { label: 'Generated', className: 'text-emerald-700 dark:text-emerald-400' },
  edited: { label: 'Drafted', className: 'text-slate-700 dark:text-slate-300' },
  missing_info: { label: 'Review notes', className: 'text-amber-700 dark:text-amber-400' },
  error: { label: 'Error', className: 'text-red-600 dark:text-red-400' },
};

export const GeneratorPage: React.FC<GeneratorPageProps> = ({
  documents,
  activeDocument,
  onSelectDocument,
  onDocumentUpdated,
  onNavigate,
  onNotify,
}) => {
  const [generatingSectionId, setGeneratingSectionId] = useState<string | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number; label: string }>({
    current: 0,
    total: 0,
    label: '',
  });
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [customInstruction, setCustomInstruction] = useState('');
  const [suggestingDiagrams, setSuggestingDiagrams] = useState(false);
  const [sectionErrors, setSectionErrors] = useState<Record<string, string>>({});
  const cancelRef = useRef(false);

  if (!activeDocument && documents.length === 0) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
        <Wand2 className="mx-auto h-8 w-8 text-slate-400" />
        <h1 className="mt-3 font-display text-xl font-semibold text-slate-900 dark:text-white">
          No project selected
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Create a project brief first so Gemini can generate structured, context-aware documentation.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('new')}
          className="mt-5 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-800"
        >
          Create New Documentation
        </button>
      </div>
    );
  }

  const doc = activeDocument || documents[0];
  const draftedCount = doc.sections.filter((s) => s.content.trim().length > 0).length;
  const pendingSections = doc.sections.filter((s) => !s.content.trim());

  const runSingleSection = async (sectionId: string, sectionTitle: string) => {
    setErrorBanner(null);
    setGeneratingSectionId(sectionId);
    setSectionErrors((prev) => {
      const next = { ...prev };
      delete next[sectionId];
      return next;
    });
    try {
      const { document } = await api.generateSection(doc.id, sectionId, customInstruction || undefined);
      onDocumentUpdated(document);
      onNotify('success', `Generated "${sectionTitle}".`);
    } catch (err) {
      const message = err instanceof Error ? err.message : `Failed to generate "${sectionTitle}".`;
      setErrorBanner(message);
      setSectionErrors((prev) => ({ ...prev, [sectionId]: message }));
      onNotify('error', message);
    } finally {
      setGeneratingSectionId(null);
    }
  };

  const runBatchGeneration = async (onlyMissing: boolean) => {
    const queue = onlyMissing
      ? doc.sections.filter((s) => !s.content.trim())
      : [...doc.sections];

    if (queue.length === 0) {
      onNotify('info', 'All sections already contain content. Choose "Regenerate All" to rewrite them.');
      return;
    }

    cancelRef.current = false;
    setBatchRunning(true);
    setErrorBanner(null);
    setBatchProgress({ current: 0, total: queue.length, label: queue[0].title });

    let successCount = 0;
    for (let i = 0; i < queue.length; i += 1) {
      if (cancelRef.current) break;
      const target = queue[i];
      setBatchProgress({ current: i, total: queue.length, label: target.title });
      setGeneratingSectionId(target.id);
      try {
        const { document } = await api.generateSection(doc.id, target.id, customInstruction || undefined);
        onDocumentUpdated(document);
        successCount += 1;
        setSectionErrors((prev) => {
          const next = { ...prev };
          delete next[target.id];
          return next;
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : `Failed on "${target.title}".`;
        setErrorBanner(msg);
        setSectionErrors((prev) => ({ ...prev, [target.id]: msg }));
        if (/API key|quota|rate limit|403|503/i.test(msg)) {
          onNotify('error', msg);
          break;
        }
      }
      setBatchProgress({ current: i + 1, total: queue.length, label: target.title });
    }

    setGeneratingSectionId(null);
    setBatchRunning(false);
    if (cancelRef.current) {
      onNotify('info', `Generation paused after ${successCount} section(s).`);
    } else if (successCount > 0) {
      onNotify('success', `Generated ${successCount} section(s) using Gemini.`);
    }
  };

  const handleSuggestDiagrams = async () => {
    setSuggestingDiagrams(true);
    setErrorBanner(null);
    try {
      const res = await api.suggestDiagrams(doc.id);
      onDocumentUpdated(res.document);
      onNotify('success', `Added ${res.diagramSuggestions.length} diagram suggestions.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to suggest diagrams.';
      setErrorBanner(msg);
      onNotify('error', msg);
    } finally {
      setSuggestingDiagrams(false);
    }
  };

  const progressPct =
    batchProgress.total > 0 ? Math.round((batchProgress.current / batchProgress.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header & Document Picker */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Documentation Generator
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Generate your complete report sequentially or draft individual sections independently
            while keeping terminology consistent across the document.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select project document"
            value={doc.id}
            onChange={(e) => {
              const found = documents.find((d) => d.id === e.target.value);
              if (found) onSelectDocument(found);
            }}
            className="max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onNavigate('editor')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <FileEdit className="h-4 w-4" />
            Open Editor
          </button>
        </div>
      </div>

      {/* Error Notice */}
      {errorBanner && (
        <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Control Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {doc.templateName} · {draftedCount}/{doc.sections.length} sections drafted ·{' '}
              {doc.wordCount.toLocaleString()} words
            </p>
            <h2 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-white">
              {doc.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {batchRunning ? (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                <Square className="h-4 w-4" />
                Stop Generation
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={generatingSectionId !== null || pendingSections.length === 0}
                  onClick={() => runBatchGeneration(true)}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  Generate Remaining ({pendingSections.length})
                </button>
                <button
                  type="button"
                  disabled={generatingSectionId !== null}
                  onClick={() => runBatchGeneration(false)}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RefreshCw className="h-4 w-4" />
                  Regenerate All
                </button>
                <button
                  type="button"
                  disabled={suggestingDiagrams || generatingSectionId !== null}
                  onClick={handleSuggestDiagrams}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {suggestingDiagrams ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Network className="h-4 w-4" />
                  )}
                  Suggest Diagrams
                </button>
              </>
            )}
          </div>
        </div>

        {/* Custom Instruction Input */}
        <div className="mt-4">
          <label
            htmlFor="gen-instruction"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Optional author instructions (applied to next generation)
          </label>
          <input
            id="gen-instruction"
            type="text"
            value={customInstruction}
            onChange={(e) => setCustomInstruction(e.target.value)}
            placeholder="e.g., Focus on Python Flask architecture, keep paragraphs concise, include a comparison table."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {/* Batch Progress Bar */}
        {batchRunning && (
          <div className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50/60 p-3.5 dark:border-indigo-900/60 dark:bg-indigo-950/30">
            <div className="flex items-center justify-between text-xs font-medium text-indigo-900 dark:text-indigo-200">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Drafting: {batchProgress.label}
              </span>
              <span className="tabular-nums">
                {batchProgress.current}/{batchProgress.total} ({progressPct}%)
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-indigo-200/70 dark:bg-indigo-900/60">
              <div
                className="h-full bg-indigo-700 transition-transform duration-300 dark:bg-indigo-400"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Sections Checklist */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Section-by-Section Queue ({doc.sections.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {doc.sections.map((section) => {
            const isBusy = generatingSectionId === section.id;
            const errText = sectionErrors[section.id];
            const statusInfo = isBusy
              ? SECTION_STATUS_TEXT.generating
              : errText
                ? SECTION_STATUS_TEXT.error
                : SECTION_STATUS_TEXT[section.status] || SECTION_STATUS_TEXT.pending;

            return (
              <div
                key={section.id}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                      {String(section.order).padStart(2, '0')}
                    </span>
                    <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {section.title}
                    </span>
                  </div>
                  <p className="mt-0.5 pl-8 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    <span className={`font-medium ${statusInfo.className}`}>{statusInfo.label}</span>
                    {' · '}
                    {section.wordCount} words
                    {section.notes ? ` · ${section.notes}` : ''}
                  </p>
                  {errText && (
                    <p className="mt-1 pl-8 text-xs text-red-600 dark:text-red-400">{errText}</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
                  <button
                    type="button"
                    disabled={batchRunning || generatingSectionId !== null}
                    onClick={() => runSingleSection(section.id, section.title)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                    ) : section.content.trim() ? (
                      <RefreshCw className="h-3.5 w-3.5" />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                    )}
                    {isBusy ? 'Generating...' : section.content.trim() ? 'Regenerate' : 'Generate'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Figure & Diagram Suggestions Summary */}
      {doc.diagramSuggestions.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Suggested Figures & Diagrams ({doc.diagramSuggestions.length})
            </h3>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Included in Markdown export appendix
            </span>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {doc.diagramSuggestions.map((diag) => (
              <div
                key={diag.id}
                className="rounded-lg border border-slate-200 p-4 dark:border-slate-700"
              >
                <p className="text-xs text-indigo-700 dark:text-indigo-400">
                  {diag.type} · {diag.sectionTitle}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {diag.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {diag.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
