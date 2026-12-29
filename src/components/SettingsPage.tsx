import React, { useRef, useState } from 'react';
import { Download, Moon, Save, Sun, Upload } from 'lucide-react';
import { api } from '../services/api';
import type { AppSettings, DocumentationTemplate, ExportFormat } from '../shared/types';

interface SettingsPageProps {
  settings: AppSettings;
  templates: DocumentationTemplate[];
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onWorkspaceRestored: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  templates,
  onSaveSettings,
  onWorkspaceRestored,
  onNotify,
}) => {
  const [form, setForm] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveSettings(form);
      onNotify('success', 'Settings saved to settings.json.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleBackup = async () => {
    try {
      await api.downloadBackup();
      onNotify('success', 'Downloaded JSON workspace backup.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Backup failed.');
    }
  };

  const handleRestoreFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.restoreBackup(parsed);
      await onWorkspaceRestored();
      onNotify('success', `Restored ${res.restoredDocuments} document(s) from JSON backup.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Invalid backup JSON file.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Configure default author metadata, writing style, export layout, appearance, and JSON
            workspace backups.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-indigo-700 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </div>

      {/* Author & Internship Defaults */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Default Author &amp; Submission Profile
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Student / Author Name
            </label>
            <input
              type="text"
              value={form.authorName}
              onChange={(e) => setForm({ ...form, authorName: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Student / Author Code
            </label>
            <input
              type="text"
              value={form.authorCode}
              onChange={(e) => setForm({ ...form, authorCode: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Organization
            </label>
            <input
              type="text"
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Task ID
            </label>
            <input
              type="text"
              value={form.taskId}
              onChange={(e) => setForm({ ...form, taskId: e.target.value })}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Internship / Program Name
            </label>
            <input
              type="text"
              value={form.internshipName}
              onChange={(e) => setForm({ ...form, internshipName: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Generation & Export Defaults */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Generation &amp; Export Preferences
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Default Template
            </label>
            <select
              value={form.defaultTemplateId}
              onChange={(e) => setForm({ ...form, defaultTemplateId: e.target.value })}
              className={inputClass}
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Academic Writing Tone
            </label>
            <select
              value={form.writingTone}
              onChange={(e) =>
                setForm({
                  ...form,
                  writingTone: e.target.value as AppSettings['writingTone'],
                })
              }
              className={inputClass}
            >
              <option value="academic">Formal Academic Report</option>
              <option value="concise_technical">Concise Engineering Docs</option>
              <option value="accessible_student">Accessible Student Style</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Paper Size (PDF / DOCX)
            </label>
            <select
              value={form.paperSize}
              onChange={(e) =>
                setForm({ ...form, paperSize: e.target.value as AppSettings['paperSize'] })
              }
              className={inputClass}
            >
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="Letter">US Letter (8.5 × 11 in)</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Default Export Format
            </label>
            <select
              value={form.defaultExportFormat}
              onChange={(e) =>
                setForm({ ...form, defaultExportFormat: e.target.value as ExportFormat })
              }
              className={inputClass}
            >
              <option value="pdf">PDF (.pdf)</option>
              <option value="docx">Microsoft Word (.docx)</option>
              <option value="md">Markdown (.md)</option>
              <option value="txt">Plain Text (.txt)</option>
            </select>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {[
            ['includeTitlePage', 'Include Title Page in exports'],
            ['includeToc', 'Include automatic Table of Contents'],
            ['includePageNumbers', 'Include page numbers in PDF & DOCX'],
            ['autoSaveEnabled', 'Enable automatic JSON save in editor'],
          ].map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300"
            >
              <input
                type="checkbox"
                checked={Boolean(form[key as keyof AppSettings])}
                onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Workspace Appearance
        </h2>
        <div className="mt-4 inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              const next = { ...form, theme: 'light' as const };
              setForm(next);
              void onSaveSettings(next);
            }}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-4 py-2 text-xs font-medium ${
              form.theme === 'light'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            Light Canvas
          </button>
          <button
            type="button"
            onClick={() => {
              const next = { ...form, theme: 'dark' as const };
              setForm(next);
              void onSaveSettings(next);
            }}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-4 py-2 text-xs font-medium ${
              form.theme === 'dark'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            Dark Mode
          </button>
        </div>
      </section>

      {/* JSON Backup & Restore */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          JSON Workspace Backup
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Export all documents, templates, history, and preferences to a portable JSON archive, or
          restore from a previous snapshot.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleBackup()}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-4 w-4" />
            Download Backup JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Upload className="h-4 w-4" />
            Restore Backup JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleRestoreFile(file);
              e.target.value = '';
            }}
          />
        </div>
      </section>
    </div>
  );
};
