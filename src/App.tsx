import { useCallback, useEffect, useState } from 'react';
import { FilePlus2, Menu, Moon, Sun } from 'lucide-react';
import { AboutPage } from './components/AboutPage';
import { DashboardPage } from './components/DashboardPage';
import { DocumentsPage } from './components/DocumentsPage';
import { EditorPage } from './components/EditorPage';
import { GeneratorPage } from './components/GeneratorPage';
import { NewDocPage } from './components/NewDocPage';
import { QualityCheckerPage } from './components/QualityCheckerPage';
import { SettingsPage } from './components/SettingsPage';
import { Sidebar } from './components/Sidebar';
import { TemplatesPage } from './components/TemplatesPage';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { api, type DashboardPayload } from './services/api';
import { DEFAULT_SETTINGS, DEFAULT_TEMPLATES } from './shared/constants';
import type {
  AppSettings,
  DocumentationRecord,
  DocumentationTemplate,
  PageRoute,
} from './shared/types';

const ROUTE_TITLES: Record<PageRoute, string> = {
  dashboard: 'Dashboard',
  new: 'New Documentation',
  generator: 'AI Generator',
  editor: 'Document Editor',
  templates: 'Templates',
  documents: 'My Documents',
  checker: 'Quality Checker',
  about: 'About Project',
  settings: 'Settings',
};

export default function App() {
  const [activeRoute, setActiveRoute] = useState<PageRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [documents, setDocuments] = useState<DocumentationRecord[]>([]);
  const [templates, setTemplates] = useState<DocumentationTemplate[]>(DEFAULT_TEMPLATES);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [initialEditorSectionId, setInitialEditorSectionId] = useState<string | null>(null);
  const [preselectedTemplateId, setPreselectedTemplateId] = useState<string | undefined>(undefined);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [dash, docs, tpls] = await Promise.all([
        api.getDashboard(),
        api.getDocuments(),
        api.getTemplates(),
      ]);
      setDashboard(dash);
      setDocuments(docs);
      setTemplates(tpls);
      setSettings(dash.settings);
      setActiveDocId((prev) => {
        if (prev && docs.some((d) => d.id === prev)) return prev;
        return docs[0]?.id || null;
      });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load workspace data.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Keep <html class="dark"> strictly synced with settings.theme
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const activeDocument =
    documents.find((d) => d.id === activeDocId) || documents[0] || null;

  const handleDocumentUpdated = useCallback((updated: DocumentationRecord) => {
    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === updated.id);
      if (exists) return prev.map((d) => (d.id === updated.id ? updated : d));
      return [updated, ...prev];
    });
    setActiveDocId(updated.id);
    // Refresh dashboard aggregates quietly
    void api
      .getDashboard()
      .then((d) => setDashboard(d))
      .catch(() => {
        // non-blocking
      });
  }, []);

  const handleOpenDocument = (
    doc: DocumentationRecord,
    route: 'editor' | 'generator' | 'checker'
  ) => {
    setActiveDocId(doc.id);
    setInitialEditorSectionId(null);
    setActiveRoute(route);
  };

  const handleJumpToSection = (doc: DocumentationRecord, sectionId: string) => {
    setActiveDocId(doc.id);
    setInitialEditorSectionId(sectionId);
    setActiveRoute('editor');
  };

  const handleUseTemplate = (tpl: DocumentationTemplate) => {
    setPreselectedTemplateId(tpl.id);
    setActiveRoute('new');
  };

  const handleCreated = (doc: DocumentationRecord, goTo: 'generator' | 'editor') => {
    handleDocumentUpdated(doc);
    setInitialEditorSectionId(null);
    setActiveRoute(goTo);
  };

  const handleSaveSettings = async (next: AppSettings) => {
    const saved = await api.saveSettings(next);
    setSettings(saved);
    const dash = await api.getDashboard();
    setDashboard(dash);
  };

  const toggleTheme = () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    const next = { ...settings, theme: nextTheme as 'light' | 'dark' };
    setSettings(next);
    void api
      .saveSettings(next)
      .then((saved) => setSettings(saved))
      .catch(() => {
        // Theme still updated locally
      });
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={(route) => {
          setActiveRoute(route);
          if (route !== 'editor') setInitialEditorSectionId(null);
        }}
        settings={settings}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Clean SaaS Top Header */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline">Workspace</span>
              <span className="hidden text-slate-300 sm:inline dark:text-slate-600">/</span>
              <span className="truncate font-display font-semibold text-slate-900 dark:text-white">
                {ROUTE_TITLES[activeRoute]}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} mode`}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {activeRoute !== 'new' && (
              <button
                type="button"
                onClick={() => setActiveRoute('new')}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-800"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                New Doc
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Main Viewport */}
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1360px]">
            {activeRoute === 'dashboard' && (
              <DashboardPage
                data={dashboard}
                loading={loading}
                onNavigate={setActiveRoute}
                onOpenDocument={handleOpenDocument}
                onUseTemplate={handleUseTemplate}
              />
            )}

            {activeRoute === 'new' && (
              <NewDocPage
                templates={templates}
                settings={settings}
                preselectedTemplateId={preselectedTemplateId}
                onCreated={handleCreated}
                onNotify={notify}
              />
            )}

            {activeRoute === 'generator' && (
              <GeneratorPage
                documents={documents}
                activeDocument={activeDocument}
                onSelectDocument={(doc) => setActiveDocId(doc.id)}
                onDocumentUpdated={handleDocumentUpdated}
                onNavigate={setActiveRoute}
                onNotify={notify}
              />
            )}

            {activeRoute === 'editor' && (
              <EditorPage
                documents={documents}
                activeDocument={activeDocument}
                initialSectionId={initialEditorSectionId}
                autoSaveEnabled={settings.autoSaveEnabled}
                onSelectDocument={(doc) => {
                  setActiveDocId(doc.id);
                  setInitialEditorSectionId(null);
                }}
                onDocumentUpdated={handleDocumentUpdated}
                onNavigate={setActiveRoute}
                onNotify={notify}
              />
            )}

            {activeRoute === 'templates' && (
              <TemplatesPage
                templates={templates}
                onUseTemplate={handleUseTemplate}
                onTemplatesChanged={loadAll}
                onNotify={notify}
              />
            )}

            {activeRoute === 'documents' && (
              <DocumentsPage
                documents={documents}
                onOpenDocument={handleOpenDocument}
                onRefresh={loadAll}
                onNavigate={setActiveRoute}
                onNotify={notify}
              />
            )}

            {activeRoute === 'checker' && (
              <QualityCheckerPage
                documents={documents}
                activeDocument={activeDocument}
                onSelectDocument={(doc) => setActiveDocId(doc.id)}
                onJumpToSection={handleJumpToSection}
                onScoreUpdated={loadAll}
                onNotify={notify}
              />
            )}

            {activeRoute === 'about' && <AboutPage />}

            {activeRoute === 'settings' && (
              <SettingsPage
                settings={settings}
                templates={templates}
                onSaveSettings={handleSaveSettings}
                onWorkspaceRestored={loadAll}
                onNotify={notify}
              />
            )}
          </div>
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
