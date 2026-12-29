import React from 'react';
import {
  ArrowRight,
  Clock,
  FileEdit,
  FilePlus2,
  Files,
  LayoutTemplate,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import type { DashboardPayload } from '../services/api';
import type { DocumentationRecord, DocumentationTemplate, PageRoute } from '../shared/types';

interface DashboardPageProps {
  data: DashboardPayload | null;
  loading: boolean;
  onNavigate: (route: PageRoute) => void;
  onOpenDocument: (doc: DocumentationRecord, route: 'editor' | 'generator' | 'checker') => void;
  onUseTemplate: (template: DocumentationTemplate) => void;
}

const STATUS_LABEL: Record<DocumentationRecord['status'], string> = {
  draft: 'Draft',
  in_progress: 'In progress',
  completed: 'Completed',
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  data,
  loading,
  onNavigate,
  onOpenDocument,
  onUseTemplate,
}) => {
  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    );
  }

  const { stats, recentDocuments, templates, history, settings } = data;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-6 md:flex-row md:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-indigo-700 dark:text-indigo-400">
            {settings.organization} · {settings.taskId}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Welcome back, {settings.authorName || 'Sharmitha S'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Draft structured academic and engineering reports from project briefs, refine sections
            with Gemini, evaluate readability and completeness, and export formatted PDF or DOCX files.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('new')}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-800"
          >
            <FilePlus2 className="h-4 w-4" />
            Create New Documentation
          </button>
          <button
            type="button"
            onClick={() => onNavigate('generator')}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Wand2 className="h-4 w-4" />
            Quick Generate
          </button>
        </div>
      </section>

      {/* KPI Metrics Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Total Documents</span>
            <Files className="h-4 w-4" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
            {stats.totalDocuments}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {stats.completedDocuments} completed
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Total Words Drafted</span>
            <FileEdit className="h-4 w-4" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
            {stats.totalWords.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            ~{Math.max(1, Math.round(stats.totalWords / 200))} min combined reading
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Available Templates</span>
            <LayoutTemplate className="h-4 w-4" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
            {stats.templateCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Academic, research, and technical
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Avg Quality Score</span>
            <ShieldCheck className="h-4 w-4" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums dark:text-white">
            {stats.avgQualityScore !== null ? `${stats.avgQualityScore}/100` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.avgQualityScore !== null
              ? 'From evaluated NLP checks'
              : 'Run Quality Checker on a draft'}
          </p>
        </div>
      </section>

      {/* Main Split: Recent Projects + Generation History */}
      <section className="grid gap-6 xl:grid-cols-3">
        {/* Recent Projects Table */}
        <div className="rounded-xl border border-slate-200 bg-white xl:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Projects
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('documents')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-indigo-700 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentDocuments.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No project documents yet. Create your first structured report to get started.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('new')}
                className="mt-4 inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800"
              >
                <FilePlus2 className="h-4 w-4" />
                New Documentation
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="px-5 py-3">Project</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Words</th>
                    <th className="px-4 py-3 text-right">Quality</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentDocuments.map((doc) => {
                    const drafted = doc.sections.filter((s) => s.content.trim().length > 0).length;
                    return (
                      <tr
                        key={doc.id}
                        className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <td className="px-5 py-3.5">
                          <button
                            type="button"
                            onClick={() => onOpenDocument(doc, 'editor')}
                            className="text-left font-medium text-slate-900 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-400"
                          >
                            {doc.title}
                          </button>
                          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            {doc.templateName} · {drafted}/{doc.sections.length} sections
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                          {STATUS_LABEL[doc.status]}
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs font-mono text-slate-700 tabular-nums dark:text-slate-300">
                          {doc.wordCount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs font-mono text-slate-700 tabular-nums dark:text-slate-300">
                          {doc.qualityScore !== null ? `${doc.qualityScore}/100` : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onOpenDocument(doc, 'generator')}
                              className="whitespace-nowrap text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400"
                            >
                              Generate
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenDocument(doc, 'editor')}
                              className="whitespace-nowrap text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline dark:text-slate-300 dark:hover:text-white"
                            >
                              Edit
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

        {/* Generation History */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Generation History
            </h2>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>
          {history.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Your AI generation, diagram suggestion, and draft creation activity will appear here.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {history.slice(0, 6).map((entry) => (
                <li key={entry.id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {entry.sectionTitle ? `${entry.action}: ${entry.sectionTitle}` : entry.action}
                    </p>
                    <span
                      className={`shrink-0 text-xs font-medium ${
                        entry.status === 'error'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {entry.status === 'error' ? 'Error' : 'Saved'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {entry.documentTitle} · {new Date(entry.timestamp).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Documentation Templates Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Available Documentation Templates
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('templates')}
            className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-indigo-700 hover:text-indigo-800 dark:text-indigo-400"
          >
            Manage templates
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              <div>
                <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {tpl.sectionTitles.length} sections · {tpl.recommendedPages}
                </p>
                <h3 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">
                  {tpl.name}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {tpl.shortDescription}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onUseTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-indigo-700 hover:text-indigo-800 dark:text-indigo-400"
                >
                  Use this template
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
