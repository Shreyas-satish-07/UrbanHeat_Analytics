import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpenCheck,
  BrainCircuit,
  Clock,
  Compass,
  Database,
  Globe2,
  GitCompare,
  MapPin,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import type { EngineMode } from '../lib/api';

interface LayoutProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  engineMode: EngineMode;
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Observatory', icon: Compass },
  { to: '/data', label: 'Data Observatory', icon: Database },
  { to: '/atlas', label: 'Global Heat Atlas', icon: Globe2 },
  { to: '/explore', label: 'Statistics Studio', icon: BarChart3 },
  { to: '/cities', label: 'City Comparison', icon: GitCompare },
  { to: '/timeline', label: 'Heat Through Time', icon: Clock },
  { to: '/relationships', label: 'Env. Drivers & Water', icon: Activity },
  { to: '/bengaluru', label: 'Bengaluru Case Study', icon: MapPin },
  { to: '/ml-lab', label: 'ML Prediction Lab', icon: BrainCircuit },
  { to: '/syllabus', label: 'DEV Syllabus & Viva', icon: BookOpenCheck },
];

export function Layout({ theme, onToggleTheme, engineMode, children }: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderLinks = (onClick?: () => void) => (
    <nav className="space-y-1 px-2.5 py-3">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onClick}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-orbital-elevated hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-daylight-bg dark:bg-orbital-bg text-slate-900 dark:text-slate-100">
      {/* Desktop Left Telemetry Rail */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-r border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface z-30">
        <div className="px-4 py-4 border-b border-daylight-border dark:border-orbital-border">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded bg-gradient-to-br from-amber-500 to-red-500 flex items-center justify-center text-white font-display font-bold text-xs">
              UH
            </div>
            <div>
              <div className="font-display font-bold text-sm leading-tight">UrbanHeat</div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Orbital Telemetry
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">{renderLinks()}</div>

        <div className="p-3 border-t border-daylight-border dark:border-orbital-border text-[11px] space-y-1.5 text-slate-500 dark:text-slate-400">
          <div className="flex items-center justify-between font-mono">
            <span>SDG 11 · 13 · 15</span>
            <span>2015–2025</span>
          </div>
          <div className="text-[10px] leading-snug">
            Landsat 8 LST + SRTM · 537,714 global obs · 10 cities
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-daylight-surface dark:bg-orbital-surface border-r border-daylight-border dark:border-orbital-border flex flex-col z-10">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-daylight-border dark:border-orbital-border">
              <span className="font-display font-bold text-sm">UrbanHeat Analytics</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-orbital-elevated"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderLinks(() => setMobileOpen(false))}</div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-13 px-4 py-2.5 flex items-center justify-between gap-3 border-b border-daylight-border dark:border-orbital-border bg-daylight-surface/95 dark:bg-orbital-surface/95 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded border border-daylight-border dark:border-orbital-border"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs font-mono truncate text-slate-600 dark:text-slate-300">
              SPATIO-TEMPORAL URBAN SURFACE HEAT · DEV AAT
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono border ${
                engineMode === 'live'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30'
              }`}
              title={
                engineMode === 'live'
                  ? 'Connected to live FastAPI + Scikit-learn backend'
                  : 'Running from precomputed static analytical snapshots'
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  engineMode === 'live' ? 'bg-emerald-500' : 'bg-sky-500'
                }`}
              />
              {engineMode === 'live' ? 'LIVE PYTHON API' : 'STATIC SNAPSHOT'}
            </span>

            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium border border-daylight-border dark:border-orbital-border hover:bg-slate-100 dark:hover:bg-orbital-elevated transition-colors"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Daylight</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-700" />
                  <span className="hidden sm:inline">Orbital Dark</span>
                </>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>

        <footer className="px-4 sm:px-6 py-4 border-t border-daylight-border dark:border-orbital-border text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>
            UrbanHeat Analytics · Measures satellite-derived <strong>Land Surface Temperature (LST)</strong>, not air temperature or UHI intensity.
          </span>
          <span className="font-mono text-[11px]">
            Correlation ≠ Causation · USGS Landsat 8 + NASA SRTM
          </span>
        </footer>
      </div>
    </div>
  );
}
