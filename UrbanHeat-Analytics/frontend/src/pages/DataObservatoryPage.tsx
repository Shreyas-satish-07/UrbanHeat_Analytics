import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Download, Loader2, Search, Sparkles } from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { PlotlyChart } from '../components/PlotlyChart';
import { fetchPaginatedRecords, type EngineMode } from '../lib/api';

interface DataObservatoryPageProps {
  summary: any;
  validation: any;
  theme: 'dark' | 'light';
  engineMode: EngineMode;
}

export function DataObservatoryPage({ summary, validation, theme, engineMode }: DataObservatoryPageProps) {
  const isDark = theme === 'dark';

  // Raw explorer state
  const [dataset, setDataset] = useState<'global' | 'bengaluru'>('global');
  const [city, setCity] = useState('ALL');
  const [year, setYear] = useState('');
  const [surface, setSurface] = useState<'all' | 'land' | 'water'>('all');
  const [heatTier, setHeatTier] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('LST_C');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [tableData, setTableData] = useState<any>(null);
  const [tableLoading, setTableLoading] = useState<boolean>(true);
  const [tableError, setTableError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);

  // Interactive binning selector
  const [binMode, setBinMode] = useState<'equal_width' | 'equal_frequency'>('equal_width');

  useEffect(() => {
    let active = true;
    setTableLoading(true);
    setTableError(null);
    fetchPaginatedRecords({
      dataset,
      city: dataset === 'bengaluru' ? 'ALL' : city,
      year: year || 0,
      surface,
      heat_tier: heatTier,
      search,
      sort_by: sortBy,
      sort_dir: sortDir,
      page,
      page_size: 15,
    })
      .then((res) => {
        if (active) {
          setTableData(res);
          setTableLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setTableData(null);
          setTableError(err.message);
          setTableLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [dataset, city, year, surface, heatTier, search, sortBy, sortDir, page]);

  const EXPORT_LIMIT = 10000;

  const handleExportCsv = async () => {
    setExporting(true);
    setExportStatus(null);
    try {
      const qs = new URLSearchParams({
        dataset,
        city: dataset === 'bengaluru' ? 'ALL' : city,
        year: year || '0',
        surface,
        heat_tier: heatTier,
        search,
        sort_by: sortBy,
        sort_dir: sortDir,
        limit: String(EXPORT_LIMIT),
      });
      const res = await fetch(`/api/data/export?${qs.toString()}`);
      if (!res.ok) throw new Error('CSV export failed.');
      const exportedRows = res.headers.get('X-Exported-Rows');
      const totalMatching = res.headers.get('X-Total-Matching-Rows');
      const limitHeader = res.headers.get('X-Export-Limit') ?? String(EXPORT_LIMIT);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `urbanheat_${dataset}_${dataset === 'bengaluru' ? 'study' : city}_${year || 'all'}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportStatus(
        `Exported ${Number(exportedRows ?? 0).toLocaleString()} of ${Number(totalMatching ?? 0).toLocaleString()} matching rows (limit ${Number(limitHeader).toLocaleString()}).`
      );
    } catch (e: any) {
      setExportStatus(e.message ?? 'Export requires live FastAPI backend.');
    } finally {
      setExporting(false);
    }
  };

  const gFiles = validation?.global_dataset?.files ?? [];
  const blrFiles = validation?.bengaluru_case_study?.files ?? [];
  const dict = summary?.variable_dictionary ?? [];
  const mle = summary?.transformations_and_mle?.mle_normal;
  const binsData =
    binMode === 'equal_width'
      ? summary?.transformations_and_mle?.equal_width_bins ?? []
      : summary?.transformations_and_mle?.equal_frequency_bins ?? [];
  const impSandbox = summary?.transformations_and_mle?.imputation_sandbox ?? [];
  const globalStats = summary?.global_descriptive_stats ?? {};

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Data Observatory &amp; Preprocessing Lab</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Schema audit, DEV Unit 1 measurement scales, Unit 2 deduplication/binning/MLE/imputation, and live 537k-row explorer.
          </p>
        </div>
        {engineMode === 'live' && (
          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300 text-xs font-medium hover:bg-amber-500/20 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {exporting
                  ? 'Preparing CSV...'
                  : `Download Filtered CSV (max ${EXPORT_LIMIT.toLocaleString()} rows)`}
              </span>
            </button>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              {exportStatus ??
                (tableData
                  ? `Will export ${Math.min(EXPORT_LIMIT, tableData.total).toLocaleString()} of ${tableData.total.toLocaleString()} sorted matching rows`
                  : 'Respects dataset, city, year, surface, heat tier, search & sort')}
            </span>
          </div>
        )}
      </div>

      {/* Dataset Integrity Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-mono text-emerald-500">
            <CheckCircle2 className="w-4 h-4" /> GLOBAL PANEL INTEGRITY
          </div>
          <div className="text-xl font-bold font-mono tabular-nums">
            {(validation?.global_dataset?.total_rows ?? 0).toLocaleString()} rows × {validation?.global_dataset?.total_columns_raw ?? 11} cols
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {validation?.global_dataset?.missing_values ?? 0} missing values · {validation?.global_dataset?.exact_duplicates ?? 0} exact duplicates · Test export (<code className="font-mono">{validation?.global_dataset?.test_file_verification?.file}</code>, {(validation?.global_dataset?.test_file_verification?.rows ?? 0).toLocaleString()} rows) verified 100% identical to Bengaluru 2015 and excluded.
          </p>
        </div>

        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-mono text-amber-500">
            <Sparkles className="w-4 h-4" /> BENGALURU CASE STUDY CLEANING
          </div>
          <div className="text-xl font-bold font-mono tabular-nums">
            {(validation?.bengaluru_case_study?.raw_total_rows ?? 0).toLocaleString()} &rarr; {(validation?.bengaluru_case_study?.clean_total_rows ?? 0).toLocaleString()} rows
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Removed <strong>{validation?.bengaluru_case_study?.duplicates_removed_total ?? 0} coordinate duplicates</strong> (91 in 2015, 91 in 2020, 51 in 2025) and stripped GEE export columns (<code className="font-mono">system:index</code>, <code className="font-mono">.geo</code>). Kept separate (25 km vs 15 km radius).
          </p>
        </div>

        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-mono text-sky-400">
            <AlertCircle className="w-4 h-4" /> WHY OUTLIERS ARE RETAINED
          </div>
          <div className="text-xl font-bold font-mono tabular-nums">
            {(globalStats?.LST_C?.iqr_outliers ?? 0).toLocaleString()} LST IQR flags
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Statistical IQR/Z-score flags represent real physical extremes (cool London winter medians vs hot Dubai desert, or 892 m Bengaluru elevation vs sea-level cities). Automatically deleting outliers would erase real climate diversity.
          </p>
        </div>
      </div>

      {/* Unit 1 Variable Dictionary & Measurement Scales */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-daylight-border dark:border-orbital-border">
          <h2 className="font-display text-base font-semibold">Variable Dictionary &amp; Unit 1 Measurement Scales</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-orbital-elevated text-slate-500 dark:text-slate-400 font-mono text-[11px] uppercase">
              <tr>
                <th className="px-4 py-2">Variable</th>
                <th className="px-4 py-2">Pandas Type</th>
                <th className="px-4 py-2">Data Kind</th>
                <th className="px-4 py-2">Measurement Scale</th>
                <th className="px-4 py-2">Unit</th>
                <th className="px-4 py-2">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-daylight-border dark:divide-orbital-border">
              {dict.map((v: any) => (
                <tr key={v.name}>
                  <td className="px-4 py-2 font-mono font-semibold text-amber-500">{v.name}</td>
                  <td className="px-4 py-2 font-mono">{v.dtype}</td>
                  <td className="px-4 py-2">{v.kind}</td>
                  <td className="px-4 py-2">
                    <span className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-600 dark:text-sky-300 font-mono text-[11px]">
                      {v.scale}
                    </span>
                  </td>
                  <td className="px-4 py-2 font-mono">{v.unit}</td>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{v.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Unit 2: MLE Normal Fit & Discretization Binning Lab */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {mle && (
          <ChartCard
            title="Maximum Likelihood Estimation (MLE) — Normal Fit on LST_C"
            subtitle={`Estimated parameters: μ̂ = ${mle.mu_hat} °C, σ̂ = ${mle.sigma_hat} °C (n = ${mle.sample_size.toLocaleString()})`}
            badge="DEV Unit 2"
            guide={{
              represents: `Empirical density histogram of all ${(mle.sample_size ?? 0).toLocaleString()} LST_C readings overlaid with the Maximum Likelihood Normal curve.`,
              whySelected: 'Demonstrates Unit 2 MLE parameter estimation visually by comparing real data shape against the best-fitting Normal distribution.',
              variables: 'LST_C (Interval, Continuous)',
              howToInterpret: 'Bars show actual observed temperature proportions; the orange curve is the Normal distribution using sample mean μ̂ and MLE standard deviation σ̂.',
              finding: `Global LST_C has μ̂ = ${mle.mu_hat} °C and σ̂ = ${mle.sigma_hat} °C across all ten study cities.`,
              syllabusConcept: 'Unit 2: Maximum Likelihood Estimation (MLE)',
            }}
          >
            <PlotlyChart
              isDark={isDark}
              height={320}
              data={[
                {
                  type: 'bar',
                  name: 'Empirical Density',
                  x: mle.histogram_bins,
                  y: mle.empirical_density,
                  marker: { color: 'rgba(56, 189, 248, 0.55)' },
                },
                {
                  type: 'scatter',
                  mode: 'lines',
                  name: `MLE Normal N(${mle.mu_hat}, ${mle.sigma_hat}²)`,
                  x: mle.histogram_bins,
                  y: mle.mle_normal_pdf,
                  line: { color: '#F97316', width: 2.5 },
                },
              ]}
              layout={{
                xaxis: { title: 'Land Surface Temperature (°C)' },
                yaxis: { title: 'Probability Density' },
                bargap: 0.05,
                legend: { orientation: 'h', y: 1.12 },
              }}
            />
          </ChartCard>
        )}

        <ChartCard
          title="Discretization & Binning Laboratory"
          subtitle="Compare Equal-Width (pd.cut) vs Equal-Frequency (pd.qcut) temperature tiers"
          badge="DEV Unit 2"
          actions={
            <div className="inline-flex rounded border border-daylight-border dark:border-orbital-border overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setBinMode('equal_width')}
                className={`px-2.5 py-1 ${binMode === 'equal_width' ? 'bg-amber-500 text-slate-950 font-semibold' : ''}`}
              >
                Equal-Width
              </button>
              <button
                type="button"
                onClick={() => setBinMode('equal_frequency')}
                className={`px-2.5 py-1 ${binMode === 'equal_frequency' ? 'bg-amber-500 text-slate-950 font-semibold' : ''}`}
              >
                Equal-Frequency
              </button>
            </div>
          }
          guide={{
            represents: 'Observation counts across four ordinal temperature tiers created by Equal-Width vs Equal-Frequency binning.',
            whySelected: 'Shows how discretization method dramatically alters group sizes while converting continuous LST_C into an ordinal scale.',
            variables: 'LST_C -> heat_tier_ew / heat_tier_ef (Ordinal)',
            howToInterpret: `Equal-Width divides the observed temperature span (${globalStats?.LST_C?.min?.toFixed(1)}–${globalStats?.LST_C?.max?.toFixed(1)} °C) into 4 equal °C intervals (Low, Moderate, High, Extreme); Equal-Frequency (quartiles) places 25% of rows into each tier.`,
            finding: `Equal-Width concentrates observations in Moderate/High tiers, whereas Equal-Frequency creates balanced ~${Math.round((globalStats?.LST_C?.count ?? 0) / 4).toLocaleString()}-row quartiles.`,
            syllabusConcept: 'Unit 2: Discretization & Binning',
          }}
        >
          <PlotlyChart
            isDark={isDark}
            height={320}
            data={[
              {
                type: 'bar',
                x: binsData.map((b: any) => b.tier),
                y: binsData.map((b: any) => b.count),
                text: binsData.map((b: any) => `${b.min.toFixed(1)}–${b.max.toFixed(1)} °C`),
                textposition: 'auto',
                marker: { color: ['#38BDF8', '#22C55E', '#F59E0B', '#EF4444'] },
              },
            ]}
            layout={{
              xaxis: { title: binMode === 'equal_width' ? 'Equal-Width Tier (pd.cut)' : 'Equal-Frequency Quartile (pd.qcut)' },
              yaxis: { title: 'Observation Count' },
            }}
          />
        </ChartCard>
      </div>

      {/* Isolated Imputation Demonstration Sandbox */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-3">
        <div>
          <h2 className="font-display text-base font-semibold">
            Isolated Missing-Value &amp; Imputation Sandbox (Non-Destructive Demo)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Because the production dataset has 0 missing values, we mask 5%, 10%, and 20% of a separate 5,000-row copy to compare Mean vs Median imputation errors without altering original observations.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left font-mono tabular-nums">
            <thead className="bg-slate-50 dark:bg-orbital-elevated text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-2">Simulated Missing %</th>
                <th className="px-4 py-2 text-right">Masked Rows</th>
                <th className="px-4 py-2 text-right">Mean Fill (°C)</th>
                <th className="px-4 py-2 text-right">Median Fill (°C)</th>
                <th className="px-4 py-2 text-right">Mean MAE</th>
                <th className="px-4 py-2 text-right">Median MAE</th>
                <th className="px-4 py-2 text-right">Mean RMSE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-daylight-border dark:divide-orbital-border">
              {impSandbox.map((r: any) => (
                <tr key={r.missing_rate_pct}>
                  <td className="px-4 py-2 font-semibold">{r.missing_rate_pct}%</td>
                  <td className="px-4 py-2 text-right">{r.masked_count}</td>
                  <td className="px-4 py-2 text-right">{r.mean_imputed_value}</td>
                  <td className="px-4 py-2 text-right">{r.median_imputed_value}</td>
                  <td className="px-4 py-2 text-right text-amber-500">{r.mean_imputation_mae} °C</td>
                  <td className="px-4 py-2 text-right text-emerald-500">{r.median_imputation_mae} °C</td>
                  <td className="px-4 py-2 text-right">{r.mean_imputation_rmse} °C</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* File Inventory */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-daylight-border dark:border-orbital-border">
          <h2 className="font-display text-base font-semibold">Source CSV Inventory (10 Global + 3 Bengaluru Study Files)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left font-mono tabular-nums">
            <thead className="bg-slate-50 dark:bg-orbital-elevated text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-2">File Name</th>
                <th className="px-4 py-2">Dataset</th>
                <th className="px-4 py-2 text-right">Size (MB)</th>
                <th className="px-4 py-2 text-right">Raw Rows</th>
                <th className="px-4 py-2 text-right">Clean Rows</th>
                <th className="px-4 py-2 text-right">Missing</th>
                <th className="px-4 py-2 text-right">Dups Removed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-daylight-border dark:divide-orbital-border">
              {gFiles.map((f: any) => (
                <tr key={f.file}>
                  <td className="px-4 py-2 text-slate-800 dark:text-slate-200">{f.file}</td>
                  <td className="px-4 py-2 font-sans">Global (15 km)</td>
                  <td className="px-4 py-2 text-right">{(f.size_bytes / (1024 * 1024)).toFixed(2)}</td>
                  <td className="px-4 py-2 text-right">{f.rows.toLocaleString()}</td>
                  <td className="px-4 py-2 text-right text-emerald-500">{f.rows.toLocaleString()}</td>
                  <td className="px-4 py-2 text-right">0</td>
                  <td className="px-4 py-2 text-right">0</td>
                </tr>
              ))}
              {blrFiles.map((f: any) => (
                <tr key={f.file} className="bg-amber-500/5">
                  <td className="px-4 py-2 text-slate-800 dark:text-slate-200">{f.file}</td>
                  <td className="px-4 py-2 font-sans text-amber-500">Bengaluru Case Study (25 km)</td>
                  <td className="px-4 py-2 text-right">{(f.size_bytes / (1024 * 1024)).toFixed(2)}</td>
                  <td className="px-4 py-2 text-right">{f.raw_rows.toLocaleString()}</td>
                  <td className="px-4 py-2 text-right text-emerald-500">{f.clean_rows.toLocaleString()}</td>
                  <td className="px-4 py-2 text-right">0</td>
                  <td className="px-4 py-2 text-right text-amber-500">{f.coordinate_duplicates_removed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Paginated Raw Data Explorer */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-daylight-border dark:border-orbital-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold">Interactive Dataset Explorer</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Server-side filtered &amp; paginated browsing across 537,714 global records or 54,767 Bengaluru study records.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={dataset}
              onChange={(e) => { setDataset(e.target.value as 'global' | 'bengaluru'); setPage(1); }}
              className="px-2.5 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
            >
              <option value="global">Global (537,714)</option>
              <option value="bengaluru">Bengaluru Study (54,767)</option>
            </select>
            {dataset === 'global' && (
              <select
                value={city}
                onChange={(e) => { setCity(e.target.value); setPage(1); }}
                className="px-2.5 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
              >
                <option value="ALL">All Cities</option>
                {(summary?.city_comparisons?.cities ?? []).map((c: any) => (
                  <option key={c.city} value={c.city}>{c.city_display}</option>
                ))}
              </select>
            )}
            <select
              value={year}
              onChange={(e) => { setYear(e.target.value); setPage(1); }}
              className="px-2.5 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
            >
              <option value="">All Years</option>
              {(dataset === 'global' ? [2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025] : [2015,2020,2025]).map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select
              aria-label="Filter explorer by surface"
              value={surface}
              onChange={(e) => { setSurface(e.target.value as 'all' | 'land' | 'water'); setPage(1); }}
              className="px-2.5 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
            >
              <option value="all">All Surfaces</option>
              <option value="land">Land Only (NDWI &le; 0)</option>
              <option value="water">Water Only (NDWI &gt; 0)</option>
            </select>
            <select
              aria-label="Filter explorer by heat tier"
              value={heatTier}
              onChange={(e) => { setHeatTier(e.target.value); setPage(1); }}
              className="px-2.5 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
            >
              <option value="ALL">All Heat Tiers</option>
              <option value="Low">Low</option>
              <option value="Moderate">Moderate</option>
              <option value="High">High</option>
              <option value="Extreme">Extreme</option>
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search city/tier..."
                className="pl-7 pr-2.5 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated w-36"
              />
            </div>
          </div>
        </div>

        {tableLoading ? (
          <div className="p-6 flex items-center gap-2 text-xs font-mono text-amber-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Querying Parquet dataset...</span>
          </div>
        ) : tableError ? (
          <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
            Live row-by-row pagination requires the local FastAPI backend (<code className="font-mono">uvicorn backend.app.main:app</code>). All summary charts above work in both modes.
          </div>
        ) : tableData && tableData.records.length === 0 ? (
          <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
            No records match the active filter combination. Try clearing search or resetting Heat Tier / Surface filters.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead className="bg-slate-50 dark:bg-orbital-elevated text-slate-500 dark:text-slate-400 uppercase text-[11px]">
                  <tr>
                    {[
                      ['city_display', 'City'],
                      ['year', 'Year'],
                      ['latitude', 'Lat'],
                      ['longitude', 'Lon'],
                      ['LST_C', 'LST (°C)'],
                      ['NDVI', 'NDVI'],
                      ['NDBI', 'NDBI'],
                      ['NDWI', 'NDWI'],
                      ['elevation_m', 'Elev (m)'],
                    ].map(([col, label]) => (
                      <th
                        key={col}
                        onClick={() => {
                          if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                          else { setSortBy(col); setSortDir('desc'); }
                        }}
                        className="px-3 py-2 cursor-pointer hover:text-amber-500 select-none"
                      >
                        {label} {sortBy === col ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </th>
                    ))}
                    <th className="px-3 py-2">Surface</th>
                    <th className="px-3 py-2">Heat Tier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-daylight-border dark:divide-orbital-border">
                  {(tableData?.records ?? []).map((r: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-orbital-elevated/40">
                      <td className="px-3 py-2 font-sans font-medium">{r.city_display}</td>
                      <td className="px-3 py-2">{r.year}</td>
                      <td className="px-3 py-2">{r.latitude}</td>
                      <td className="px-3 py-2">{r.longitude}</td>
                      <td className="px-3 py-2 text-amber-500 font-semibold">{r.LST_C}</td>
                      <td className="px-3 py-2 text-emerald-500">{r.NDVI}</td>
                      <td className="px-3 py-2">{r.NDBI}</td>
                      <td className="px-3 py-2 text-sky-400">{r.NDWI}</td>
                      <td className="px-3 py-2">{r.elevation_m}</td>
                      <td className="px-3 py-2 font-sans text-[11px]">{r.surface_class}</td>
                      <td className="px-3 py-2 font-sans text-[11px]">{r.heat_tier_ew}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {tableData && (
              <div className="px-4 py-2.5 border-t border-daylight-border dark:border-orbital-border flex items-center justify-between text-xs font-mono">
                <span>
                  Showing page {tableData.page} of {tableData.total_pages.toLocaleString()} ({tableData.total.toLocaleString()} matching records)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded border border-daylight-border dark:border-orbital-border disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= tableData.total_pages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-2.5 py-1 rounded border border-daylight-border dark:border-orbital-border disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </motion.div>
  );
}
