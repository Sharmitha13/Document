import React, { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react';
import { api } from '../services/api';
import { CANONICAL_SECTIONS } from '../shared/constants';
import type { DocumentationTemplate } from '../shared/types';
import { ConfirmModal } from './ConfirmModal';

interface TemplatesPageProps {
  templates: DocumentationTemplate[];
  onUseTemplate: (template: DocumentationTemplate) => void;
  onTemplatesChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const TemplatesPage: React.FC<TemplatesPageProps> = ({
  templates,
  onUseTemplate,
  onTemplatesChanged,
  onNotify,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [audience, setAudience] = useState('');
  const [recommendedPages, setRecommendedPages] = useState('15–25 pages');
  const [tone, setTone] = useState('Formal academic and technical tone');
  const [selectedSections, setSelectedSections] = useState<string[]>([
    'Title Page',
    'Abstract',
    'Table of Contents',
    'Introduction',
    'Problem Statement',
    'Proposed System',
    'Objectives',
    'System Architecture',
    'Methodology',
    'Implementation Details',
    'Testing and Validation',
    'Conclusion',
    'References',
  ]);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DocumentationTemplate | null>(null);

  const toggleSection = (title: string) => {
    setSelectedSections((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  const handleCreate = async () => {
    if (!name.trim() || !shortDescription.trim()) {
      onNotify('error', 'Enter both a template name and description.');
      return;
    }
    if (selectedSections.length < 2) {
      onNotify('error', 'Select at least two sections.');
      return;
    }
    setSaving(true);
    try {
      await api.createTemplate({
        name: name.trim(),
        shortDescription: shortDescription.trim(),
        audience: audience.trim() || 'Students and engineering teams',
        recommendedPages: recommendedPages.trim() || '15–25 pages',
        tone: tone.trim() || 'Clear academic prose',
        sectionTitles: selectedSections,
      });
      await onTemplatesChanged();
      setCreating(false);
      setName('');
      setShortDescription('');
      setAudience('');
      onNotify('success', 'Created custom template.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to create template.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tpl: DocumentationTemplate) => {
    try {
      await api.deleteTemplate(tpl.id);
      await onTemplatesChanged();
      setDeleteTarget(null);
      onNotify('success', `Deleted "${tpl.name}".`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to delete template.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Documentation Templates
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Choose a built-in academic, research, internship, or engineering blueprint—or define a
            custom section outline stored in JSON.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
        >
          {creating ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {creating ? 'Close Builder' : 'New Custom Template'}
        </button>
      </div>

      {/* Custom Template Form */}
      {creating && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Create Custom Template
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Template Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Data Science Lab Report"
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Recommended Length
              </label>
              <input
                type="text"
                value={recommendedPages}
                onChange={(e) => setRecommendedPages(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Description
              </label>
              <input
                type="text"
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Briefly describe when to use this template."
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Target Audience
              </label>
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                placeholder="e.g., ML Engineers and Faculty"
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Writing Tone
              </label>
              <input
                type="text"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="mt-5">
            <p className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              Select Sections ({selectedSections.length} selected)
            </p>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {CANONICAL_SECTIONS.map((title) => {
                const checked = selectedSections.includes(title);
                return (
                  <label
                    key={title}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                      checked
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/40 dark:text-indigo-200'
                        : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSection(title)}
                      className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
                    />
                    <span className="truncate">{title}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleCreate()}
              className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Template'}
            </button>
          </div>
        </section>
      )}

      {/* Template Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {templates.map((tpl) => {
          const expanded = expandedId === tpl.id;
          return (
            <article
              key={tpl.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {tpl.sectionTitles.length} sections · {tpl.recommendedPages}
                      {tpl.isCustom ? ' · Custom' : ''}
                    </p>
                    <h2 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-white">
                      {tpl.name}
                    </h2>
                  </div>
                  {tpl.isCustom && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(tpl)}
                      aria-label={`Delete ${tpl.name}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {tpl.shortDescription}
                </p>

                <dl className="mt-4 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <div>
                    <dt className="inline font-medium text-slate-700 dark:text-slate-300">Audience: </dt>
                    <dd className="inline">{tpl.audience}</dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-slate-700 dark:text-slate-300">Tone: </dt>
                    <dd className="inline">{tpl.tone}</dd>
                  </div>
                </dl>

                {expanded && (
                  <ol className="mt-4 grid gap-1 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                    {tpl.sectionTitles.map((sec, idx) => (
                      <li key={`${tpl.id}-${sec}`}>
                        <span className="mr-1.5 font-mono text-slate-400 tabular-nums">
                          {idx + 1}.
                        </span>
                        {sec}
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : tpl.id)}
                  className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  {expanded ? (
                    <>
                      Hide sections
                      <ChevronUp className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Preview sections
                      <ChevronDown className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-800"
                >
                  Use Template
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete custom template?"
        description={`Remove "${deleteTarget?.name || ''}" from templates.json? Existing documents created with this template will not be affected.`}
        confirmLabel="Delete template"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void handleDelete(deleteTarget);
        }}
      />
    </div>
  );
};
