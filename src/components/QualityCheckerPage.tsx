import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../services/api';
import type { DocumentationRecord, QualityReport } from '../shared/types';

interface QualityCheckerPageProps {
  documents: DocumentationRecord[];
  activeDocument: DocumentationRecord | null;
  onSelectDocument: (doc: DocumentationRecord) => void;
  onJumpToSection: (doc: DocumentationRecord, sectionId: string) => void;
  onScoreUpdated: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const SEVERITY_LABEL = {
  high: 'High priority',
  medium: 'Medium priority',
  low: 'Low priority',
};

export const QualityCheckerPage: React.FC<QualityCheckerPageProps> = ({
  documents,
  activeDocument,
  onSelectDocument,
  onJumpToSection,
  onScoreUpdated,
  onNotify,
}) => {
  const doc = activeDocument || documents[0] || null;
  const [report, setReport] = useState<QualityReport | null>(null);
  const [loading, setLoading] = useState(false);

  const runCheck = async (targetDoc: DocumentationRecord) => {
    setLoading(true);
    try {
      const result = await api.getQualityReport(targetDoc.id);
      setReport(result);
      await onScoreUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to evaluate documentation quality.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (doc) {
      void runCheck(doc);
    } else {
      setReport(null);
    }
  }, [doc?.id]);

  if (!doc) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
        <ShieldCheck className="mx-auto h-8 w-8 text-slate-400" />
        <h1 className="mt-3 font-display text-xl font-semibold text-slate-900 dark:text-white">
          No document available to evaluate
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Create a project report first to run completeness, readability, repetition, and technical
          consistency checks.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Documentation Quality Checker
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Automated NLP evaluation of completeness, readability, duplicate content, heading
            structure, missing brief details, and technical consistency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select document to check"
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
            disabled={loading}
            onClick={() => void runCheck(doc)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Re-run Analysis
          </button>
        </div>
      </div>

      {/* Explicit Automated vs Factual Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-100/70 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700 dark:text-indigo-400" />
        <p>
          <strong>Automated NLP Checks vs. Factual Verification:</strong> Scores below measure
          structural completeness, Flesch readability, sentence length, exact/n-gram repetition,
          and keyword presence. They do not verify factual accuracy, real-world citations, or
          experimental results—always review content manually before submission.
        </p>
      </div>

      {loading && !report ? (
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      ) : (
        report && (
          <>
            {/* Score Overview */}
            <section className="grid gap-4 lg:grid-cols-3">
              <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Overall Documentation Score
                  </p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="font-display text-5xl font-bold text-slate-900 tabular-nums dark:text-white">
                      {report.overallScore}
                    </span>
                    <span className="text-lg font-medium text-slate-400">/ 100</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-indigo-700 dark:text-indigo-400">
                    {report.grade}
                  </p>
                </div>
                <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      report.overallScore >= 75
                        ? 'bg-emerald-600'
                        : report.overallScore >= 50
                          ? 'bg-amber-500'
                          : 'bg-red-600'
                    }`}
                    style={{ width: `${report.overallScore}%` }}
                  />
                </div>
                <p className="mt-3 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  Evaluated {new Date(report.evaluatedAt).toLocaleString()}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Word Count & Time</p>
                  <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                    {report.wordCount.toLocaleString()} words
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    ~{report.readingTimeMinutes} min reading time · {report.sentenceCount} sentences
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Section Coverage</p>
                  <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                    {report.completedSectionCount} / {report.totalSectionCount}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {report.missingSections.length} empty · {report.thinSections.length} brief
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Flesch Reading Ease</p>
                  <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                    {report.fleschReadingEase}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    Avg sentence: {report.avgSentenceLength} words
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Passive Voice Estimate</p>
                  <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
                    {report.passiveVoiceRatio}%
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {report.duplicateSentences.length} duplicate sentence(s)
                  </p>
                </div>
              </div>
            </section>

            {/* Category Breakdown */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Category Breakdown
              </h2>
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                {report.categories.map((cat) => {
                  const pct = cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0;
                  const barColor =
                    cat.status === 'strong'
                      ? 'bg-emerald-600'
                      : cat.status === 'fair'
                        ? 'bg-amber-500'
                        : 'bg-red-600';
                  return (
                    <div key={cat.key}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {cat.label}
                        </span>
                        <span className="font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                          {cat.score} / {cat.maxScore}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{cat.summary}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Improvement Suggestions + Technical Consistency */}
            <section className="grid gap-6 xl:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-2 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Improvement Suggestions ({report.issues.length})
                </h2>

                {report.issues.length === 0 ? (
                  <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    No major automated issues detected. Complete a final manual fact-check before submission.
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                    {report.issues.map((issue) => (
                      <li key={issue.id} className="py-3.5 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <AlertTriangle
                              className={`mt-0.5 h-4 w-4 shrink-0 ${
                                issue.severity === 'high'
                                  ? 'text-red-600'
                                  : issue.severity === 'medium'
                                    ? 'text-amber-600'
                                    : 'text-slate-400'
                              }`}
                            />
                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {SEVERITY_LABEL[issue.severity]} · {issue.category}
                              </p>
                              <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                                {issue.message}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                                {issue.recommendation}
                              </p>
                            </div>
                          </div>
                          {issue.sectionId && (
                            <button
                              type="button"
                              onClick={() => onJumpToSection(doc, issue.sectionId!)}
                              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-400"
                            >
                              Open section
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Technical Term Consistency */}
              <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Technical Consistency
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Verifies whether declared technologies, languages, and algorithms appear in body sections.
                </p>

                {report.techConsistency.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                    No technical keywords specified in the project brief.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                    {report.techConsistency.map((item) => (
                      <li key={item.term} className="flex items-center justify-between py-2">
                        <span className="truncate pr-2 text-slate-800 dark:text-slate-200">
                          {item.term}
                        </span>
                        <span
                          className={`shrink-0 font-mono tabular-nums ${
                            item.found
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {item.found ? `${item.occurrences}x` : 'Missing'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
};
