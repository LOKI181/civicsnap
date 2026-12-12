import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowUpRight,
  Database,
  Home,
  List,
  Plus,
  ShieldCheck,
  X,
  Moon,
  Sun,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { isDemoMode } from '@/lib/env';
import { repositoryMode } from '@/lib/repository';
import { buttonStyles } from './ui';
import { ThemeToggle } from './ThemeToggle';
import { InstallAppButton, OfflineBanner } from './PwaWidgets';
import { useTheme } from '@/context/ThemeContext';

const DEMO_BANNER_KEY = 'civicsnap.demo.banner.dismissed';

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-grid size-9 place-items-center rounded-xl border-2 border-ink bg-teal shadow-stamp-sm',
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 32 32" className="size-6" fill="none">
        <path
          d="M16 3.5c-5.9 0-10.7 4.6-10.7 10.4 0 7.4 10.7 14.6 10.7 14.6s10.7-7.2 10.7-14.6C26.7 8.1 21.9 3.5 16 3.5Z"
          fill="#F6F3EA"
          stroke="#12201D"
          strokeWidth="1.6"
        />
        <circle cx="16" cy="13.8" r="4.4" fill="#0E7C6B" stroke="#12201D" strokeWidth="1.4" />
        <circle cx="16" cy="13.8" r="1.7" fill="#F6F3EA" />
      </svg>
    </span>
  );
}

function DemoBanner() {
  const [visible, setVisible] = useState(() => {
    if (!isDemoMode) return false;
    try {
      return sessionStorage.getItem(DEMO_BANNER_KEY) !== '1';
    } catch {
      return true;
    }
  });

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(DEMO_BANNER_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className="border-b border-ink/15 bg-amber-soft">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-xs text-ink">
        <Database className="size-3.5 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1">
          <span className="font-semibold">Demo mode.</span>{' '}
          <span className="text-ink-soft">
            Reports stay in this browser. Connect Supabase for live sync.
          </span>
        </p>
        <Link
          to="/admin"
          className="hidden shrink-0 font-semibold underline decoration-2 underline-offset-2 sm:inline"
        >
          Reset data
        </Link>
        <button
          type="button"
          onClick={dismiss}
          className="rounded-full p-1 hover:bg-ink/10"
          aria-label="Dismiss demo notice"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-full px-3 py-2 text-sm font-medium transition-colors',
    isActive
      ? 'bg-ink text-paper'
      : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
  );

function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex items-center gap-2.5" aria-label="CivicSnap home">
          <Logo />
          <span className="flex flex-col leading-none">
            <span className="font-display text-lg font-bold tracking-tight">CivicSnap</span>
            <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.28em] text-ink-soft">
              Civic signal
            </span>
          </span>
          <span className="ml-1 hidden rounded-full border border-ink/15 bg-white px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-soft sm:inline">
            {repositoryMode === 'demo' ? 'Demo' : 'Live'}
          </span>
        </Link>

        <nav className="hidden items-center gap-1 sm:flex" aria-label="Primary">
          <NavLink to="/feed" className={navLinkClass}>
            Public feed
          </NavLink>
          <NavLink to="/admin" className={navLinkClass}>
            Reviewer
          </NavLink>
          <Link
            to="/report"
            className={buttonStyles('primary', 'sm', 'ml-2')}
          >
            <Plus className="size-4" aria-hidden />
            Report an issue
          </Link>
        </nav>

        <div className="hidden sm:flex items-center gap-2">
          <ThemeToggle />
        </div>

        <Link
          to="/report"
          className={buttonStyles('primary', 'sm', 'sm:hidden')}
        >
          <Plus className="size-4" aria-hidden />
          Report
        </Link>
      </div>
    </header>
  );
}

const bottomItems = [
  { to: '/', label: 'Home', icon: Home, end: true, raised: false },
  { to: '/feed', label: 'Feed', icon: List, end: false, raised: false },
  { to: '/report', label: 'Report', icon: Plus, end: false, raised: true },
  { to: '/admin', label: 'Reviewer', icon: ShieldCheck, end: false, raised: false },
] as const;

function BottomNav() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <nav
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink/10 bg-paper/95 backdrop-blur-md sm:hidden"
      aria-label="Mobile primary"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pb-1 pt-2">
        {bottomItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 rounded-xl px-1 py-1 text-[10px] font-semibold transition-colors',
                  isActive ? 'text-teal-deep' : 'text-ink-soft',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'grid place-items-center border-2 transition-all',
                      item.raised
                        ? '-mt-6 size-12 rounded-full border-ink bg-teal text-white shadow-stamp-sm'
                        : cn(
                            'size-8 rounded-lg border-transparent',
                            isActive ? 'bg-ink text-paper' : 'bg-transparent',
                          ),
                    )}
                  >
                    <Icon className={item.raised ? 'size-5' : 'size-4'} aria-hidden />
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          );
        })}
        <button
          type="button"
          className="flex flex-col items-center gap-1 rounded-xl px-1 py-1 text-[10px] font-semibold transition-colors text-ink-soft"
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
          aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
        >
          <span className="grid place-items-center size-8 rounded-lg border-transparent">
            {isDark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
          </span>
          <span className="text-[9px]">Theme</span>
        </button>
      </div>
    </nav>
  );
}

function SiteFooter() {
  return (
    <footer className="mt-auto border-t-2 border-ink bg-footer text-footer-ink">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <Logo className="border-footer-ink/60" />
            <span className="font-display text-lg font-bold tracking-tight">CivicSnap</span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-footer-ink/60">
            Turning everyday smartphones into smart civic infrastructure sensors. Snap it,
            triage it, deduplicate it, and track the fix with photo evidence.
          </p>
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-footer-ink/60">
            Employers Meet 2026 · Coimbatore
          </p>
          <InstallAppButton className="mt-4 border-footer-ink/30 bg-transparent text-footer-ink hover:bg-footer-ink/10" />
        </div>

        <div>
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-footer-ink/60">
            Product
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/report" className="text-footer-ink/80 hover:text-amber">
                Report an issue
              </Link>
            </li>
            <li>
              <Link to="/feed" className="text-footer-ink/80 hover:text-amber">
                Public feed
              </Link>
            </li>
            <li>
              <Link to="/admin" className="text-footer-ink/80 hover:text-amber">
                Reviewer console
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-footer-ink/60">
            Honest engineering
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-footer-ink/60">
            <li>AI draft is preliminary, never final.</li>
            <li>GPS fallback: drag the pin.</li>
            <li>Map data © OpenStreetMap contributors.</li>
          </ul>
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-amber hover:underline"
          >
            OpenStreetMap licence
            <ArrowUpRight className="size-3" aria-hidden />
          </a>
        </div>
      </div>
      {isDemoMode ? (
        <div className="border-t border-footer-ink/10">
          <p className="mx-auto max-w-6xl px-4 py-3 text-[11px] text-footer-ink/60">
            Demo build: all data is stored in this browser only. No reports are sent to any
            municipality.
          </p>
        </div>
      ) : null}
    </footer>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-ink/10 bg-paper-deep/40">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            {eyebrow ? (
              <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-teal-deep">
                {eyebrow}
              </p>
            ) : null}
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {title}
            </h1>
            {description ? (
              <p className="mt-2 text-sm leading-relaxed text-ink-soft sm:text-base">
                {description}
              </p>
            ) : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
        {children}
      </div>
    </div>
  );
}

export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[200] focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      <DemoBanner />
      <OfflineBanner />
      <SiteHeader />
      <main id="main" className="flex-1 pb-28 sm:pb-10">
        <Outlet />
      </main>
      <SiteFooter />
      <BottomNav />
    </div>
  );
}

export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}

export function MapAttributionNote() {
  return (
    <p className="text-[10px] text-ink-soft">
      Map data ©{' '}
      <a
        className="underline"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        OpenStreetMap
      </a>{' '}
      contributors. Tiles by OSM.
    </p>
  );
}
