import React, { useEffect, useState } from 'react';
import { FilePlus2, RotateCcw, Sparkles } from 'lucide-react';
import { SAMPLE_PROJECT_INPUT } from '../shared/constants';
import type { AppSettings, DocumentationRecord, DocumentationTemplate, ProjectInput } from '../shared/types';
import { api } from '../services/api';

interface NewDocPageProps {
  templates: DocumentationTemplate[];
  settings: AppSettings;
  preselectedTemplateId?: string;
  onCreated: (doc: DocumentationRecord, goTo: 'generator' | 'editor') => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const makeEmptyInput = (settings: AppSettings): ProjectInput => ({
  title: '',
  domain: '',
  overview: '',
  problemStatement: '',
  existingSystem: '',
  proposedSystem: '',
  objectives: '',
  technologiesUsed: '',
  programmingLanguages: '',
  datasetInfo: '',
  algorithmsUsed: '',
  modules: '',
  expectedResults: '',
  targetAudience: '',
  additionalInfo: '',
  authorName: settings.authorName || 'Sharmitha S',
  authorCode: settings.authorCode || 'DAS017657',
  organization: settings.organization || 'Data Alcott Systems',
  taskId: settings.taskId || 'AI-PR-003',
  internshipName: settings.internshipName || 'Free Online AI & Data Science Internship',
});

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500';

const labelClass = 'mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300';

export const NewDocPage: React.FC<NewDocPageProps> = ({
  templates,
  settings,
  preselectedTemplateId,
  onCreated,
  onNotify,
}) => {
  const [form, setForm] = useState<ProjectInput>(() => makeEmptyInput(settings));
  const [templateId, setTemplateId] = useState<string>(
    preselectedTemplateId || settings.defaultTemplateId || templates[0]?.id || 'internship-project-report'
  );
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedTemplateId) {
      setTemplateId(preselectedTemplateId);
    }
  }, [preselectedTemplateId]);

  const selectedTemplate = templates.find((t) => t.id === templateId) || templates[0];

  const updateField = (key: keyof ProjectInput, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (validationError) setValidationError(null);
  };

  const handleLoadSample = () => {
    setForm({
      ...SAMPLE_PROJECT_INPUT,
      authorName: settings.authorName || SAMPLE_PROJECT_INPUT.authorName,
      authorCode: settings.authorCode || SAMPLE_PROJECT_INPUT.authorCode,
      organization: settings.organization || SAMPLE_PROJECT_INPUT.organization,
      taskId: settings.taskId || SAMPLE_PROJECT_INPUT.taskId,
      internshipName: settings.internshipName || SAMPLE_PROJECT_INPUT.internshipName,
    });
    setTemplateId('internship-project-report');
    setValidationError(null);
    onNotify('info', 'Loaded sample AI Project Documentation Assistant brief.');
  };

  const handleSubmit = async (goTo: 'generator' | 'editor') => {
    if (!form.title.trim()) {
      setValidationError('Please enter a Project Title before continuing.');
      return;
    }
    if (!form.overview.trim() && !form.problemStatement.trim()) {
      setValidationError('Please enter at least a Project Overview or Problem Statement.');
      return;
    }

    setSubmitting(true);
    setValidationError(null);
    try {
      const created = await api.createDocument(form, templateId);
      onNotify('success', `Created "${created.title}" with ${created.sections.length} sections.`);
      onCreated(created, goTo);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create documentation project';
      setValidationError(message);
      onNotify('error', message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Create New Documentation
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Provide structured details about your project. Missing optional fields are transparently
            flagged during AI generation so no facts are invented.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            Load Sample Input
          </button>
          <button
            type="button"
            onClick={() => {
              setForm(makeEmptyInput(settings));
              setValidationError(null);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Form
          </button>
        </div>
      </div>

      {validationError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {validationError}
        </div>
      )}

      {/* Template Selection */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          01. Select Documentation Template
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((tpl) => {
            const active = tpl.id === templateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setTemplateId(tpl.id)}
                className={`rounded-lg border p-4 text-left transition-colors ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/60 dark:border-indigo-500 dark:bg-indigo-950/40'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-slate-600'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{tpl.name}</p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {tpl.sectionTitles.length} sections · {tpl.recommendedPages}
                </p>
              </button>
            );
          })}
        </div>
        {selectedTemplate && (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Selected outline: {selectedTemplate.sectionTitles.slice(0, 8).join(', ')}
            {selectedTemplate.sectionTitles.length > 8
              ? ` and ${selectedTemplate.sectionTitles.length - 8} more sections.`
              : '.'}
          </p>
        )}
      </section>

      {/* Core Project Details */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          02. Core Project Information
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="proj-title" className={labelClass}>
              Project Title <span className="text-red-500">*</span>
            </label>
            <input
              id="proj-title"
              type="text"
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g., AI Project Documentation Assistant"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="proj-domain" className={labelClass}>
              Project Domain <span className="text-red-500">*</span>
            </label>
            <input
              id="proj-domain"
              type="text"
              value={form.domain}
              onChange={(e) => updateField('domain', e.target.value)}
              placeholder="e.g., Project & Research Assistance / NLP"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="proj-overview" className={labelClass}>
              Project Overview <span className="text-red-500">*</span>
            </label>
            <textarea
              id="proj-overview"
              rows={3}
              value={form.overview}
              onChange={(e) => updateField('overview', e.target.value)}
              placeholder="Summarize what the project does, who it helps, and its main workflow."
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="proj-problem" className={labelClass}>
              Problem Statement <span className="text-red-500">*</span>
            </label>
            <textarea
              id="proj-problem"
              rows={3}
              value={form.problemStatement}
              onChange={(e) => updateField('problemStatement', e.target.value)}
              placeholder="Describe the core challenge or inefficiency this project addresses."
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="proj-existing" className={labelClass}>
              Existing System
            </label>
            <textarea
              id="proj-existing"
              rows={3}
              value={form.existingSystem}
              onChange={(e) => updateField('existingSystem', e.target.value)}
              placeholder="Explain current methods/tools and their limitations."
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="proj-proposed" className={labelClass}>
              Proposed System
            </label>
            <textarea
              id="proj-proposed"
              rows={3}
              value={form.proposedSystem}
              onChange={(e) => updateField('proposedSystem', e.target.value)}
              placeholder="Describe how your solution improves upon existing approaches."
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="proj-objectives" className={labelClass}>
              Objectives
            </label>
            <textarea
              id="proj-objectives"
              rows={3}
              value={form.objectives}
              onChange={(e) => updateField('objectives', e.target.value)}
              placeholder="List key project objectives (one per line)."
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Technical Stack & Implementation Scope */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          03. Technical Specification
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="proj-tech" className={labelClass}>
              Technologies Used
            </label>
            <input
              id="proj-tech"
              type="text"
              value={form.technologiesUsed}
              onChange={(e) => updateField('technologiesUsed', e.target.value)}
              placeholder="e.g., Google Gemini API, NLP, REST API, PDF/DOCX export"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="proj-lang" className={labelClass}>
              Programming Languages
            </label>
            <input
              id="proj-lang"
              type="text"
              value={form.programmingLanguages}
              onChange={(e) => updateField('programmingLanguages', e.target.value)}
              placeholder="e.g., Python, TypeScript, JavaScript, HTML5, CSS3"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="proj-dataset" className={labelClass}>
              Dataset Information
            </label>
            <textarea
              id="proj-dataset"
              rows={3}
              value={form.datasetInfo}
              onChange={(e) => updateField('datasetInfo', e.target.value)}
              placeholder="Describe datasets used, sources, sizes, or note if none are required."
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="proj-algo" className={labelClass}>
              Algorithms Used
            </label>
            <textarea
              id="proj-algo"
              rows={3}
              value={form.algorithmsUsed}
              onChange={(e) => updateField('algorithmsUsed', e.target.value)}
              placeholder="e.g., LLM prompt grounding, Flesch Reading Ease, n-gram repetition check"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="proj-modules" className={labelClass}>
              Modules
            </label>
            <textarea
              id="proj-modules"
              rows={3}
              value={form.modules}
              onChange={(e) => updateField('modules', e.target.value)}
              placeholder="List the core functional modules of your application."
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="proj-results" className={labelClass}>
              Expected Results
            </label>
            <textarea
              id="proj-results"
              rows={3}
              value={form.expectedResults}
              onChange={(e) => updateField('expectedResults', e.target.value)}
              placeholder="Describe anticipated qualitative or practical outcomes."
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="proj-audience" className={labelClass}>
              Target Audience
            </label>
            <input
              id="proj-audience"
              type="text"
              value={form.targetAudience}
              onChange={(e) => updateField('targetAudience', e.target.value)}
              placeholder="e.g., Students, researchers, software developers"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="proj-extra" className={labelClass}>
              Additional Information
            </label>
            <input
              id="proj-extra"
              type="text"
              value={form.additionalInfo}
              onChange={(e) => updateField('additionalInfo', e.target.value)}
              placeholder="Optional constraints, deployment notes, or supervisor guidance"
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Title Page Metadata */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          04. Cover Page & Submission Metadata
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="meta-author" className={labelClass}>Student / Author Name</label>
            <input
              id="meta-author"
              type="text"
              value={form.authorName}
              onChange={(e) => updateField('authorName', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="meta-code" className={labelClass}>Student / Author Code</label>
            <input
              id="meta-code"
              type="text"
              value={form.authorCode}
              onChange={(e) => updateField('authorCode', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="meta-task" className={labelClass}>Task ID</label>
            <input
              id="meta-task"
              type="text"
              value={form.taskId}
              onChange={(e) => updateField('taskId', e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="meta-program" className={labelClass}>Internship / Course Name</label>
            <input
              id="meta-program"
              type="text"
              value={form.internshipName}
              onChange={(e) => updateField('internshipName', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="meta-org" className={labelClass}>Company / Institution</label>
            <input
              id="meta-org"
              type="text"
              value={form.organization}
              onChange={(e) => updateField('organization', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Form Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 pb-8">
        <button
          type="button"
          disabled={submitting}
          onClick={() => handleSubmit('editor')}
          className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          Save Draft & Edit Manually
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => handleSubmit('generator')}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-800 disabled:opacity-50"
        >
          <FilePlus2 className="h-4 w-4" />
          {submitting ? 'Creating Project...' : 'Create & Open AI Generator'}
        </button>
      </div>
    </div>
  );
};
