import React, { useState } from 'react';
import { CheckCircle2, FileText, Layers, Shield, Terminal } from 'lucide-react';
import { SAMPLE_PROJECT_INPUT } from '../shared/constants';

const HERO_IMG = '/src/assets/images/cover_documentation_desk_1798530717781.jpg';

export const AboutPage: React.FC = () => {
  const [imgErr, setImgErr] = useState(false);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Editorial Cover Banner */}
      <section className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900 text-white">
        {!imgErr && (
          <img
            src={HERO_IMG}
            alt="Academic technical documentation workspace"
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="absolute inset-0 h-full w-full object-cover object-left opacity-30"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-900/85 to-slate-900/70" />
        <div className="relative z-10 p-8 sm:p-10">
          <p className="text-xs font-medium text-indigo-300">
            Data Alcott Systems · Task ID AI-PR-003
          </p>
          <h1 className="mt-2 max-w-2xl font-display text-3xl font-bold tracking-tight text-white">
            AI Project Documentation Assistant
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
            An AI-powered documentation workbench designed for the Free Online AI &amp; Data
            Science Internship to help students, developers, and researchers produce structured,
            accurate, and print-ready project reports.
          </p>
        </div>
      </section>

      {/* Internship Details */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Project Information
        </h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Task ID', 'AI-PR-003'],
            ['Project Name', 'AI Project Documentation Assistant'],
            ['Domain', 'Project & Research Assistance'],
            ['Technology Focus', 'Generative AI, NLP, Documentation'],
            ['Internship Program', 'Free Online AI & Data Science Internship'],
            ['Organization', 'Data Alcott Systems'],
            ['Student Name', 'Sharmitha S'],
            ['Student Code', 'DAS017657'],
            ['Persistence Mode', 'JSON file storage (no database required)'],
          ].map(([label, value]) => (
            <div key={label} className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Architecture Overview */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <Layers className="h-5 w-5 text-indigo-700 dark:text-indigo-400" />
          <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
            Modular Backend Engine
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Cleanly separated Express API modules for Gemini section generation, NLP readability and
            repetition analysis, atomic JSON file storage, and PDF/DOCX/MD/TXT document exporters.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <Shield className="h-5 w-5 text-indigo-700 dark:text-indigo-400" />
          <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
            Academic Integrity Safeguards
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Prompts explicitly instruct Gemini never to fabricate metrics, datasets, or citations.
            Missing inputs are flagged cleanly for author review, and automated checks are labeled
            distinctly from manual fact-checking.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <FileText className="h-5 w-5 text-indigo-700 dark:text-indigo-400" />
          <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
            Print-Ready Exports
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Exports generate real PDF and Microsoft Word (.docx) binaries with cover pages, Table of
            Contents, formatted Markdown tables, margins, running headers, and page numbers.
          </p>
        </div>
      </section>

      {/* Run & Testing Instructions */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-slate-500" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Local Setup &amp; Testing Checklist
          </h2>
        </div>

        <ol className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Run <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-slate-800">npm install</code> and configure{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-slate-800">GEMINI_API_KEY</code> in environment secrets.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Start the application using <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-slate-800">npm run dev</code> (serves frontend and backend API on port 3000).
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Open <strong>New Documentation</strong>, click <strong>Load Sample Input</strong>, select a template, and create the project.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Use <strong>AI Generator</strong> to draft individual sections or run full generation, then test the seven rewriting actions in <strong>Document Editor</strong>.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Verify readability, repetition, and technical consistency in <strong>Quality Checker</strong>, then download PDF, DOCX, Markdown, and TXT exports.
            </span>
          </li>
        </ol>
      </section>

      {/* Sample Project Input */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Sample Project Input Reference
        </h2>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
          {JSON.stringify(
            {
              title: SAMPLE_PROJECT_INPUT.title,
              domain: SAMPLE_PROJECT_INPUT.domain,
              technologiesUsed: SAMPLE_PROJECT_INPUT.technologiesUsed,
              programmingLanguages: SAMPLE_PROJECT_INPUT.programmingLanguages,
              targetAudience: SAMPLE_PROJECT_INPUT.targetAudience,
            },
            null,
            2
          )}
        </pre>
      </section>
    </div>
  );
};
