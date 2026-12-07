import { useState, type ReactNode } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';

export interface ChartGuide {
  represents: string;
  whySelected: string;
  variables: string;
  howToInterpret: string;
  finding: string;
  syllabusConcept: string;
}

interface ChartCardProps {
  title: string;
  subtitle?: string;
  badge?: string;
  guide: ChartGuide;
  actions?: ReactNode;
  children: ReactNode;
  defaultOpenGuide?: boolean;
}

export function ChartCard({
  title,
  subtitle,
  badge,
  guide,
  actions,
  children,
  defaultOpenGuide = false,
}: ChartCardProps) {
  const [showGuide, setShowGuide] = useState(defaultOpenGuide);

  return (
    <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 border-b border-daylight-border dark:border-orbital-border">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h3>
            {badge && (
              <span className="px-2 py-0.5 text-[11px] font-mono rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {actions}
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-daylight-border dark:border-orbital-border hover:bg-slate-100 dark:hover:bg-orbital-elevated text-slate-700 dark:text-slate-300 transition-colors"
            aria-expanded={showGuide}
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-500" />
            <span>Explanation</span>
            {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="p-3 sm:p-4">{children}</div>

      <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-orbital-elevated/60 border-t border-daylight-border dark:border-orbital-border text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
          <span>
            <strong className="text-amber-600 dark:text-amber-400 font-medium">Key Finding:</strong>{' '}
            {guide.finding}
          </span>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20">
            {guide.syllabusConcept}
          </span>
        </div>

        {showGuide && (
          <div className="mt-3 pt-3 border-t border-daylight-border dark:border-orbital-border grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">What it represents: </span>
              {guide.represents}
            </div>
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Why selected: </span>
              {guide.whySelected}
            </div>
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Variables used: </span>
              <span className="font-mono text-[11px]">{guide.variables}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">How to interpret: </span>
              {guide.howToInterpret}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
