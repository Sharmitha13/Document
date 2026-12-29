import React, { useState } from 'react';
import {
  BookOpen,
  FileEdit,
  FilePlus2,
  Files,
  Info,
  LayoutDashboard,
  LayoutTemplate,
  Settings,
  ShieldCheck,
  Wand2,
  X,
} from 'lucide-react';
import type { AppSettings, PageRoute } from '../shared/types';

interface SidebarProps {
  activeRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  settings: AppSettings;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  route: PageRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'new', label: 'New Documentation', icon: FilePlus2 },
  { route: 'generator', label: 'AI Generator', icon: Wand2 },
  { route: 'editor', label: 'Document Editor', icon: FileEdit },
  { route: 'templates', label: 'Templates', icon: LayoutTemplate },
  { route: 'documents', label: 'My Documents', icon: Files },
  { route: 'checker', label: 'Quality Checker', icon: ShieldCheck },
  { route: 'about', label: 'About Project', icon: Info },
  { route: 'settings', label: 'Settings', icon: Settings },
];

const AVATAR_SRC = '/src/assets/images/avatar_researcher_1798530717471.jpg';

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onNavigate,
  settings,
  mobileOpen,
  onCloseMobile,
}) => {
  const [imgError, setImgError] = useState(false);

  const initials = (settings.authorName || 'SS')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const content = (
    <aside className="flex h-full w-64 shrink-0 flex-col bg-slate-900 text-slate-200">
      {/* Brand mark */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <BookOpen className="h-4 w-4" />
          </span>
          <span className="font-display text-sm font-semibold tracking-tight text-white whitespace-nowrap">
            DocStudio AI
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation links */}
      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          {NAV_ITEMS.map(({ route, label, icon: Icon }) => {
            const active = activeRoute === route;
            return (
              <button
                key={route}
                type="button"
                onClick={() => {
                  onNavigate(route);
                  onCloseMobile();
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Author profile footer */}
      <div className="border-t border-slate-800 p-4">
        <div className="flex items-center gap-3">
          {!imgError ? (
            <img
              src={AVATAR_SRC}
              alt={settings.authorName || 'Student profile'}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-9 w-9 shrink-0 rounded-full object-cover object-top ring-1 ring-slate-700"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-white">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">
              {settings.authorName || 'Sharmitha S'}
            </p>
            <p className="truncate text-xs text-slate-400 tabular-nums">
              {settings.authorCode || 'DAS017657'} · {settings.taskId || 'AI-PR-003'}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden h-full lg:block">{content}</div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
