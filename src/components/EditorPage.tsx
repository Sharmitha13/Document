import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Eye,
  FileEdit,
  Heading2,
  List,
  Loader2,
  Network,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Table2,
  Trash2,
  Undo2,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api } from '../services/api';
import { AI_IMPROVE_ACTIONS, SECTION_ORDER_SLUG } from '../shared/constants';
import type {
  DocumentationRecord,
  ExportFormat,
  ImproveAction,
  PageRoute,
} from '../shared/types';
import { ConfirmModal } from './ConfirmModal';

interface EditorPageProps {
  documents: DocumentationRecord[];
  activeDocument: DocumentationRecord | null;
  initialSectionId?: string | null;
  autoSaveEnabled: boolean;
  onSelectDocument: (doc: DocumentationRecord) => void;
  onDocumentUpdated: (doc: DocumentationRecord) => void;
  onNavigate: (route: PageRoute) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

type EditorTab = 'write' | 'preview' | 'references' | 'diagrams';

export const EditorPage: React.FC<EditorPageProps> = ({
  documents,
  activeDocument,
  initialSectionId,
  autoSaveEnabled,
  onSelectDocument,
  onDocumentUpdated,
  onNavigate,
  onNotify,
}) => {
  const doc = activeDocument || documents[0] || null;
  const [draft, setDraft] = useState<DocumentationRecord | null>(doc);
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    initialSectionId || doc?.sections[0]?.id || ''
  );
  const [tab, setTab] = useState<EditorTab>('write');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [lastSavedLabel, setLastSavedLabel] = useState('All changes saved');
  const [improvingAction, setImprovingAction] = useState<ImproveAction | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [revisedCandidate, setRevisedCandidate] = useState<{
    actionLabel: string;
    previous: string;
    revised: string;
  } | null>(null);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [addingSection, setAddingSection] = useState(false);
  const [newReference, setNewReference] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [suggestingDiagrams, setSuggestingDiagrams] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraft(doc);
    setDirty(false);
    setRevisedCandidate(null);
    if (doc) {
      const targetExists = initialSectionId && doc.sections.some((s) => s.id === initialSectionId);
      setSelectedSectionId(targetExists ? initialSectionId! : doc.sections[0]?.id || '');
    }
  }, [doc?.id, initialSectionId]);

  // Browser localStorage auto-save mirror
  useEffect(() => {
    if (!draft || !dirty) return;
    try {
      localStorage.setItem(`docstudio-autosave-${draft.id}`, JSON.stringify(draft));
    } catch {
      // Ignore quota errors
    }
  }, [draft, dirty]);

  // Server JSON auto-save debounce
  useEffect(() => {
    if (!autoSaveEnabled || !dirty || !draft) return;
    const timer = setTimeout(() => {
      void persistDraft(draft, true);
    }, 1800);
    return () => clearTimeout(timer);
  }, [draft, dirty, autoSaveEnabled]);

  const activeSection = useMemo(
    () => draft?.sections.find((s) => s.id === selectedSectionId) || draft?.sections[0] || null,
    [draft, selectedSectionId]
  );

  const persistDraft = async (record: DocumentationRecord, silent = false) => {
    setSaving(true);
    setLastSavedLabel('Saving...');
    try {
      const saved = await api.updateDocument(record.id, {
        title: record.title,
        sections: record.sections,
        references: record.references,
        diagramSuggestions: record.diagramSuggestions,
      });
      setDraft(saved);
      onDocumentUpdated(saved);
      setDirty(false);
      setLastSavedLabel(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
      try {
        localStorage.removeItem(`docstudio-autosave-${record.id}`);
      } catch {
        // ignore
      }
      if (!silent) onNotify('success', 'Document saved to JSON storage.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save document.';
      setLastSavedLabel('Save failed');
      onNotify('error', msg);
    } finally {
      setSaving(false);
    }
  };

  if (!draft) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
        <FileEdit className="mx-auto h-8 w-8 text-slate-400" />
        <h1 className="mt-3 font-display text-xl font-semibold text-slate-900 dark:text-white">
          No document open
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Create a new project draft or select an existing report from My Documents.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('new')}
            className="whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
          >
            New Documentation
          </button>
          <button
            type="button"
            onClick={() => onNavigate('documents')}
            className="whitespace-nowrap rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            My Documents
          </button>
        </div>
      </div>
    );
  }

  const updateSectionContent = (sectionId: string, content: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const now = new Date().toISOString();
      const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
      return {
        ...prev,
        sections: prev.sections.map((s) =>
          s.id === sectionId
            ? { ...s, content, wordCount, status: content.trim() ? 'edited' : 'pending', updatedAt: now }
            : s
        ),
      };
    });
    setDirty(true);
    setLastSavedLabel('Unsaved changes');
  };

  const insertSnippet = (snippet: string) => {
    if (!activeSection) return;
    const el = textareaRef.current;
    if (!el) {
      updateSectionContent(activeSection.id, `${activeSection.content}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? activeSection.content.length;
    const end = el.selectionEnd ?? start;
    const next =
      activeSection.content.slice(0, start) + snippet + activeSection.content.slice(end);
    updateSectionContent(activeSection.id, next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  const handleImprove = async (action: ImproveAction) => {
    if (!activeSection || !activeSection.content.trim()) {
      onNotify('info', 'Add or generate some text in this section before running AI refinement.');
      return;
    }
    const actionMeta = AI_IMPROVE_ACTIONS.find((a) => a.id === action);
    setImprovingAction(action);
    try {
      const { revisedText } = await api.improveContent(
        activeSection.content,
        action,
        activeSection.title,
        draft.title
      );
      setRevisedCandidate({
        actionLabel: actionMeta?.label || action,
        previous: activeSection.content,
        revised: revisedText,
      });
      onNotify('info', `Prepared "${actionMeta?.label}" suggestion — review and apply below.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'AI content improvement failed.');
    } finally {
      setImprovingAction(null);
    }
  };

  const handleRegenerateSection = async () => {
    if (!activeSection) return;
    setRegenerating(true);
    try {
      if (dirty) await persistDraft(draft, true);
      const { document } = await api.generateSection(draft.id, activeSection.id);
      setDraft(document);
      onDocumentUpdated(document);
      setDirty(false);
      setRevisedCandidate(null);
      onNotify('success', `Regenerated "${activeSection.title}".`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to regenerate section.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleAddSection = () => {
    const clean = newSectionTitle.trim();
    if (!clean) return;
    const newId = SECTION_ORDER_SLUG(`${clean}-${Date.now().toString().slice(-3)}`, draft.sections.length);
    const nextSection = {
      id: newId,
      order: draft.sections.length + 1,
      title: clean,
      content: '',
      status: 'pending' as const,
      wordCount: 0,
      updatedAt: new Date().toISOString(),
    };
    const nextDraft = { ...draft, sections: [...draft.sections, nextSection] };
    setDraft(nextDraft);
    setSelectedSectionId(newId);
    setNewSectionTitle('');
    setAddingSection(false);
    setDirty(true);
    void persistDraft(nextDraft, true);
  };

  const handleDeleteSection = (sectionId: string) => {
    if (draft.sections.length <= 1) {
      onNotify('info', 'A document must retain at least one section.');
      setDeleteTargetId(null);
      return;
    }
    const nextSections = draft.sections
      .filter((s) => s.id !== sectionId)
      .map((s, idx) => ({ ...s, order: idx + 1 }));
    const nextDraft = { ...draft, sections: nextSections };
    setDraft(nextDraft);
    if (selectedSectionId === sectionId) {
      setSelectedSectionId(nextSections[0]?.id || '');
    }
    setDeleteTargetId(null);
    setDirty(true);
    void persistDraft(nextDraft, true);
    onNotify('success', 'Removed section.');
  };

  const handleExport = async (format: ExportFormat) => {
    setExportOpen(false);
    setExportingFormat(format);
    try {
      if (dirty) await persistDraft(draft, true);
      await api.downloadExport(draft.id, format, draft.title);
      onNotify('success', `Exported ${format.toUpperCase()} document.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`);
    } finally {
      setExportingFormat(null);
    }
  };

  const handleAddReference = () => {
    const clean = newReference.trim();
    if (!clean) return;
    const nextDraft = { ...draft, references: [...draft.references, clean] };
    setDraft(nextDraft);
    setNewReference('');
    setDirty(true);
    void persistDraft(nextDraft, true);
  };

  const handleDeleteReference = (idx: number) => {
    const nextDraft = {
      ...draft,
      references: draft.references.filter((_, i) => i !== idx),
    };
    setDraft(nextDraft);
    setDirty(true);
    void persistDraft(nextDraft, true);
  };

  const handleSuggestDiagrams = async () => {
    setSuggestingDiagrams(true);
    try {
      const res = await api.suggestDiagrams(draft.id);
      setDraft(res.document);
      onDocumentUpdated(res.document);
      onNotify('success', `Generated ${res.diagramSuggestions.length} diagram suggestions.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Diagram suggestion failed.');
    } finally {
      setSuggestingDiagrams(false);
    }
  };

  const copyText = (id: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const tocSections = draft.sections.filter(
    (s) => s.title !== 'Title Page' && s.title !== 'Table of Contents'
  );

  return (
    <div className="space-y-4">
      {/* Editor Top Toolbar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 xl:flex-row xl:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <select
            aria-label="Active document"
            value={draft.id}
            onChange={(e) => {
              const found = documents.find((d) => d.id === e.target.value);
              if (found) onSelectDocument(found);
            }}
            className="max-w-xs truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {draft.wordCount.toLocaleString()} words · {draft.readingTimeMinutes} min read ·{' '}
            {lastSavedLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented View Tabs */}
          <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                ['write', 'Edit', FileEdit],
                ['preview', 'Preview', Eye],
                ['references', 'References', BookOpen],
                ['diagrams', 'Diagrams', Network],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => void persistDraft(draft, false)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-800"
            >
              {exportingFormat ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {exportingFormat ? `Exporting ${exportingFormat.toUpperCase()}...` : 'Export'}
            </button>
            {exportOpen && (
              <div
                onMouseLeave={() => setExportOpen(false)}
                className="absolute right-0 z-30 mt-2 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                {(
                  [
                    ['pdf', 'Download PDF (.pdf)'],
                    ['docx', 'Download Word (.docx)'],
                    ['md', 'Download Markdown (.md)'],
                    ['txt', 'Download Text (.txt)'],
                  ] as const
                ).map(([fmt, label]) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => void handleExport(fmt)}
                    className="block w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Editor Workspace */}
      {tab === 'write' && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Section Navigator */}
          <aside className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h2 className="font-display text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Sections ({draft.sections.length})
              </h2>
              <button
                type="button"
                onClick={() => setAddingSection((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-800 dark:text-indigo-400"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {addingSection && (
              <div className="flex gap-1.5 border-b border-slate-200 p-2.5 dark:border-slate-800">
                <input
                  type="text"
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddSection()}
                  placeholder="New section heading"
                  className="min-w-0 flex-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={handleAddSection}
                  className="rounded-md bg-indigo-700 px-2.5 py-1.5 text-xs font-medium text-white"
                >
                  Add
                </button>
              </div>
            )}

            <div className="max-h-[620px] flex-1 overflow-y-auto p-2">
              {draft.sections.map((section) => {
                const active = section.id === activeSection?.id;
                const empty = !section.content.trim();
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => {
                      setSelectedSectionId(section.id);
                      setRevisedCandidate(null);
                    }}
                    className={`mb-0.5 flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'bg-indigo-50 font-semibold text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="truncate">
                      <span className="mr-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        {String(section.order).padStart(2, '0')}
                      </span>
                      {section.title}
                    </span>
                    <span
                      className={`shrink-0 font-mono text-[11px] tabular-nums ${
                        empty ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'
                      }`}
                    >
                      {empty ? 'empty' : section.wordCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Center Markdown Editor + AI Improvement Bar */}
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-9 dark:border-slate-800 dark:bg-slate-900">
            {activeSection && (
              <>
                <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center dark:border-slate-800">
                  <div>
                    <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      Section {activeSection.order} of {draft.sections.length} ·{' '}
                      {activeSection.wordCount} words
                    </p>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {activeSection.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={regenerating}
                      onClick={() => void handleRegenerateSection()}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {regenerating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                      )}
                      {activeSection.content.trim() ? 'Regenerate Section' : 'Generate Section'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(activeSection.id)}
                      aria-label="Delete section"
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                {/* Formatting Controls */}
                <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-2 dark:border-slate-800 dark:bg-slate-950/40">
                  <button
                    type="button"
                    onClick={() => insertSnippet('\n\n### Subheading Title\n\n')}
                    className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Heading2 className="h-3.5 w-3.5" />
                    Add Heading
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet('\n\nWrite a concise paragraph here.\n')}
                    className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Add Paragraph
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet('\n- First key point\n- Second key point\n')}
                    className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <List className="h-3.5 w-3.5" />
                    Bullets
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertSnippet(
                        '\n\n| Column A | Column B | Notes |\n| --- | --- | --- |\n| Item 1 | Value 1 | Detail |\n'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Table2 className="h-3.5 w-3.5" />
                    Table
                  </button>
                </div>

                {/* AI Content Improvement Bar (7 actions) */}
                <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                      AI Rewrite:
                    </span>
                    {AI_IMPROVE_ACTIONS.map((action) => {
                      const running = improvingAction === action.id;
                      return (
                        <button
                          key={action.id}
                          type="button"
                          title={action.description}
                          disabled={improvingAction !== null || !activeSection.content.trim()}
                          onClick={() => void handleImprove(action.id)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-600"
                        >
                          {running && <Loader2 className="h-3 w-3 animate-spin" />}
                          {action.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* AI Suggestion Review Panel */}
                {revisedCandidate && (
                  <div className="border-b border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/35">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                        Suggested revision ({revisedCandidate.actionLabel})
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateSectionContent(activeSection.id, revisedCandidate.revised);
                            setRevisedCandidate(null);
                            onNotify('success', 'Applied AI revision.');
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-indigo-700 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Apply Revision
                        </button>
                        <button
                          type="button"
                          onClick={() => setRevisedCandidate(null)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          Discard
                        </button>
                      </div>
                    </div>
                    <pre className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-indigo-100 bg-white p-3 font-sans text-xs leading-relaxed text-slate-800 dark:border-indigo-900 dark:bg-slate-900 dark:text-slate-200">
                      {revisedCandidate.revised}
                    </pre>
                  </div>
                )}

                {/* Textarea Editor */}
                <div className="flex-1 p-5">
                  <textarea
                    ref={textareaRef}
                    value={activeSection.content}
                    onChange={(e) => updateSectionContent(activeSection.id, e.target.value)}
                    placeholder={`Draft or generate "${activeSection.title}" content in Markdown...`}
                    rows={20}
                    className="min-h-[460px] w-full resize-y rounded-lg border border-slate-200 bg-white p-4 font-sans text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* Full Document Live Preview */}
      {tab === 'preview' && (
        <article className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12 dark:border-slate-800 dark:bg-slate-900">
          {/* Cover Header */}
          <div className="border-b border-slate-200 pb-8 dark:border-slate-800">
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-700 dark:text-indigo-400">
              {draft.templateName}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {draft.title}
            </h1>
            {draft.projectInput.domain && (
              <p className="mt-2 text-base text-slate-600 dark:text-slate-400">
                {draft.projectInput.domain}
              </p>
            )}
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
              {draft.projectInput.authorName && (
                <span>
                  <strong className="text-slate-900 dark:text-slate-200">Submitted By:</strong>{' '}
                  {draft.projectInput.authorName}
                  {draft.projectInput.authorCode ? ` (${draft.projectInput.authorCode})` : ''}
                </span>
              )}
              {draft.projectInput.organization && (
                <span>
                  <strong className="text-slate-900 dark:text-slate-200">Organization:</strong>{' '}
                  {draft.projectInput.organization}
                </span>
              )}
              {draft.projectInput.taskId && (
                <span>
                  <strong className="text-slate-900 dark:text-slate-200">Task ID:</strong>{' '}
                  {draft.projectInput.taskId}
                </span>
              )}
            </div>
          </div>

          {/* Automatic Table of Contents */}
          <div className="my-8 border-b border-slate-200 pb-8 dark:border-slate-800">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Table of Contents
            </h2>
            <ol className="mt-3 grid gap-1.5 text-sm text-slate-700 sm:grid-cols-2 dark:text-slate-300">
              {tocSections.map((sec, i) => (
                <li key={sec.id}>
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById(`preview-${sec.id}`);
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-left hover:text-indigo-700 hover:underline dark:hover:text-indigo-400"
                  >
                    <span className="mr-1.5 font-mono text-xs text-slate-400 tabular-nums">
                      {i + 1}.
                    </span>
                    {sec.title}
                  </button>
                </li>
              ))}
            </ol>
          </div>

          {/* Rendered Markdown Sections */}
          <div className="space-y-10">
            {tocSections.map((section, idx) => (
              <section key={section.id} id={`preview-${section.id}`}>
                <h2 className="border-b border-slate-200 pb-2 font-display text-xl font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                  {idx + 1}. {section.title}
                </h2>
                {section.content.trim() ? (
                  <div className="doc-prose mt-4">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{section.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="mt-3 text-sm italic text-slate-400">
                    Section pending content generation or author input.
                  </p>
                )}

                {section.title === 'References' && draft.references.length > 0 && (
                  <div className="mt-4">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      Saved References
                    </h3>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
                      {draft.references.map((ref, i) => (
                        <li key={i}>{ref}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </section>
            ))}
          </div>
        </article>
      )}

      {/* References Manager */}
      {tab === 'references' && (
        <section className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Reference Section Manager
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Maintain verified citations, official documentation links, and textbooks here. These
            entries are automatically appended to the References chapter in Preview and Exports.
          </p>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={newReference}
              onChange={(e) => setNewReference(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddReference()}
              placeholder="e.g., Author, A. (Year). Title. Publisher or verified URL."
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={handleAddReference}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
            >
              <Plus className="h-4 w-4" />
              Add Reference
            </button>
          </div>

          {draft.references.length === 0 ? (
            <p className="mt-6 rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
              No bibliography entries added yet.
            </p>
          ) : (
            <ol className="mt-6 divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
              {draft.references.map((ref, idx) => (
                <li key={idx} className="flex items-start justify-between gap-4 p-4">
                  <div className="flex gap-3 text-sm text-slate-800 dark:text-slate-200">
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      [{idx + 1}]
                    </span>
                    <span>{ref}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteReference(idx)}
                    aria-label="Remove reference"
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {/* Figure & Diagram Suggestions */}
      {tab === 'diagrams' && (
        <section className="mx-auto max-w-5xl space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Figure & Diagram Suggestions
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Use Gemini to propose architecture diagrams, flowcharts, and ER diagrams with copyable
                Mermaid syntax for your final report.
              </p>
            </div>
            <button
              type="button"
              disabled={suggestingDiagrams}
              onClick={() => void handleSuggestDiagrams()}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
            >
              {suggestingDiagrams ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Network className="h-4 w-4" />
              )}
              {draft.diagramSuggestions.length > 0 ? 'Refresh Suggestions' : 'Generate Suggestions'}
            </button>
          </div>

          {draft.diagramSuggestions.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              Click "Generate Suggestions" to create diagram blueprints mapped to your project sections.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {draft.diagramSuggestions.map((diag) => (
                <div
                  key={diag.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-indigo-700 dark:text-indigo-400">
                        {diag.type} · {diag.sectionTitle}
                      </p>
                      <h3 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">
                        {diag.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(diag.id, diag.mermaidSnippet)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      {copiedId === diag.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedId === diag.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {diag.description}
                  </p>
                  <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100">
                    {diag.mermaidSnippet}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <ConfirmModal
        open={deleteTargetId !== null}
        title="Delete section?"
        description="This removes the selected section and its text from this document. You can add new sections anytime."
        confirmLabel="Delete section"
        destructive
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) handleDeleteSection(deleteTargetId);
        }}
      />
    </div>
  );
};
