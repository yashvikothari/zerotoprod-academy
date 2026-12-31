import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { AlertTriangle, Moon, Search, Sun, X } from 'lucide-react';
import { TRACKS } from '../content/registry';
import { useAppStore } from '../store';
import { useRuntimeStore } from '../store/runtime';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { PageSkeleton } from '../ui/Skeleton';
import { TrackIcon, trackColor } from '../ui/icons';
import { cn } from '../ui/cn';
import { SearchDialog } from '../features/search/SearchDialog';
import { BOTTOM_TABS, SIDEBAR_NAV } from './nav';

function Logo() {
  return (
    <Link to="/" className="flex min-h-11 items-center gap-2 font-bold tracking-tight">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" style={{ fill: 'var(--surface-2)' }} />
        <path
          d="M8 10h12L8 22h16"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ stroke: 'var(--accent)' }}
        />
      </svg>
      <span>
        ZeroToProd <span className="text-accent">Academy</span>
      </span>
    </Link>
  );
}

function ThemeToggle() {
  const theme = useAppStore((s) => s.settings.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} theme`}
      className="inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-surface-2"
    >
      {theme === 'dark' ? (
        <Sun size={20} aria-hidden="true" />
      ) : (
        <Moon size={20} aria-hidden="true" />
      )}
    </button>
  );
}

function StorageBanners() {
  const unavailable = useRuntimeStore((s) => s.storageUnavailable);
  const backupKey = useRuntimeStore((s) => s.corruptBackupKey);
  const clearBackup = useRuntimeStore((s) => s.setCorruptBackupKey);
  if (!unavailable && !backupKey) return null;
  return (
    <div className="space-y-2 px-4 pt-3 lg:px-8">
      {unavailable && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-warning bg-surface p-3 text-sm"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
          <p>
            Your browser is blocking local storage, or it is full. Progress works for this visit but
            will not be saved. Use{' '}
            <Link className="text-accent underline" to="/me">
              Me → Export
            </Link>{' '}
            to keep a copy.
          </p>
        </div>
      )}
      {backupKey && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-warning bg-surface p-3 text-sm"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
          <p className="flex-1">
            Saved progress could not be read, so the app started fresh. The old data was kept in
            browser storage under <code>{backupKey}</code>.
          </p>
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded hover:bg-surface-2"
            aria-label="Dismiss notice"
            onClick={() => clearBackup(null)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export function AppShell() {
  const location = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const reducedMotion = useAppStore((s) => s.settings.reducedMotion);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reducedMotion === 'on');
  }, [reducedMotion]);

  useEffect(() => {
    if (!location.hash) window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="min-h-dvh">
      <a
        href="#content"
        className="sr-only-focusable fixed left-2 top-2 z-[60] rounded-lg bg-accent px-4 py-2 text-on-accent"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto border-r border-border bg-surface px-3 py-4 lg:flex">
        <div className="px-2">
          <Logo />
        </div>
        <nav aria-label="Main" className="mt-6 flex-1">
          <ul className="space-y-1">
            {SIDEBAR_NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium',
                      isActive ? 'bg-surface-2 text-accent' : 'text-text hover:bg-surface-2',
                    )
                  }
                >
                  <item.icon size={18} aria-hidden="true" />
                  {item.label}
                </NavLink>
                {item.to === '/tracks' && (
                  <ul className="ml-6 mt-1 space-y-0.5 border-l border-border pl-2">
                    {TRACKS.map((t) => (
                      <li key={t.id}>
                        <NavLink
                          to={`/tracks/${t.id}`}
                          className={({ isActive }) =>
                            cn(
                              'flex min-h-9 items-center gap-2 rounded-md px-2 text-sm',
                              isActive ? 'bg-surface-2 text-text' : 'text-muted hover:text-text',
                            )
                          }
                        >
                          <TrackIcon name={t.icon} size={14} style={{ color: trackColor(t.id) }} />
                          {t.shortTitle}
                          {t.status === 'planned' && <span className="ml-auto text-xs">Soon</span>}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <p className="px-3 text-xs text-muted">All progress stays in this browser.</p>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-border bg-bg/95 px-4 backdrop-blur lg:px-8">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-muted hover:bg-surface-2"
              aria-label="Search lessons, terms and tools"
            >
              <Search size={20} aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded border border-border px-1.5 text-xs lg:inline">/</kbd>
            </button>
            <ThemeToggle />
          </div>
        </header>

        <StorageBanners />

        <main
          id="content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 outline-none lg:px-8 lg:pb-12"
        >
          <ErrorBoundary key={location.pathname} label="This page">
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-safe lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {BOTTOM_TABS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                    isActive ? 'text-accent' : 'text-muted',
                  )
                }
              >
                <item.icon size={20} aria-hidden="true" />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
