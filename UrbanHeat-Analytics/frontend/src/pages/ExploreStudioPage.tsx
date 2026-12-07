import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { PlotlyChart } from '../components/PlotlyChart';
import { fetchExploreDistribution, type EngineMode } from '../lib/api';

interface ExploreStudioPageProps {
  summary: any;
  theme: 'dark' | 'light';
  engineMode: EngineMode;
}

export function ExploreStudioPage({ summary, theme, engineMode }: ExploreStudioPageProps) {
  const isDark = theme === 'dark';
  const [tab, setTab] = useState<'univariate' | 'bivariate' | 'multivariate' | 'proportions'>('univariate');
  const [city, setCity] = useState('ALL');
  const [year, setYear] = useState(0);
  const [variable, setVariable] = useState<'LST_C' | 'NDVI' | 'NDBI' | 'NDWI' | 'elevation_m'>('LST_C');
  const [surface, setSurface] = useState<'all' | 'land' | 'water'>('all');
  const [bins, setBins] = useState(25);
  const [xVar, setXVar] = useState<'NDVI' | 'NDBI' | 'NDWI' | 'elevation_m'>('NDVI');
  const [scaleMode, setScaleMode] = useState<'linear' | 'log'>('linear');

  const [distData, setDistData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [liveError, setLiveError] = useState<string | null>(null);

  const isUnfilteredGlobal =
    city === 'ALL' && year === 0 && variable === 'LST_C' && surface === 'all';

  useEffect(() => {
    let active = true;
    // Clear stale results immediately when filters change
    setLoading(true);
    setDistData(null);
    setLiveError(null);

    fetchExploreDistribution({ dataset: 'global', city, year, variable, surface, bins })
      .then((res) => {
        if (!active) return;
        setDistData(res);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setDistData(null);
        setLiveError(err.message);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [city, year, variable, surface, bins]);

  const cities = summary?.city_comparisons?.cities ?? [];
  const mle = summary?.transformations_and_mle?.mle_normal;
  const ewBins = summary?.transformations_and_mle?.equal_width_bins ?? [];
  const crosstab = summary?.city_comparisons?.crosstab_city_heat_tier ?? [];
  const globalLstStats = summary?.global_descriptive_stats?.LST_C;
  const globalCorrAll = summary?.correlations_and_water_filter?.global_all?.pearson;
  const staticViolin = summary?.city_comparisons?.city_violin_samples ?? {};

  // Exact Equal-Width tier bounds from real data
  const tierMeaningText = useMemo(() => {
    if (!ewBins.length) return 'Equal-width quartiles across observed LST_C range.';
    const order = ['Low', 'Moderate', 'High', 'Extreme'];
    return order
      .map((name) => {
        const b = ewBins.find((x: any) => x.tier === name);
        return b ? `${name}: ${b.min.toFixed(1)}–${b.max.toFixed(1)} °C` : null;
      })
      .filter(Boolean)
      .join(' · ');
  }, [ewBins]);

  // Global unfiltered tier totals (used ONLY when isUnfilteredGlobal and live API is offline)
  const globalTierTotals = useMemo(() => {
    const totals: Record<string, number> = { Low: 0, Moderate: 0, High: 0, Extreme: 0 };
    crosstab.forEach((row: any) => {
      Object.entries(row.counts).forEach(([k, v]) => {
        totals[k] = (totals[k] || 0) + Number(v);
      });
    });
    return totals;
  }, [crosstab]);

  const activeTierCounts: Record<string, number> | null = distData && !distData.insufficient
    ? distData.tier_counts
    : isUnfilteredGlobal
    ? globalTierTotals
    : null;

  const activeCorrMatrix = distData && !distData.insufficient
    ? distData.corr_matrix
    : isUnfilteredGlobal
    ? globalCorrAll
    : null;

  const activeBoxCities = distData && !distData.insufficient
    ? distData.box_by_city ?? []
    : isUnfilteredGlobal
    ? cities.map((c: any) => ({
        city_display: c.city_display,
        count: c.observations,
        mean: c.lst_mean,
        std: c.lst_std,
        min: c.lst_min,
        q1: c.lst_q1,
        median: c.lst_median,
        q3: c.lst_q3,
        whisker_low: c.lst_whisker_low,
        whisker_high: c.lst_whisker_high,
        max: c.lst_max,
      }))
    : [];

  const activeViolinMap: Record<string, number[]> | null = distData && !distData.insufficient
    ? distData.violin_by_city ?? null
    : isUnfilteredGlobal
    ? staticViolin
    : null;

  const scat = distData && !distData.insufficient ? distData.scatter_sample : null;

  // Dynamic findings (zero hardcoded statistical guesses)
  const ndviNdwiCorr = activeCorrMatrix?.NDVI?.NDWI;
  const ndviLstCorr = activeCorrMatrix?.NDVI?.LST_C;
  const spreadStats = useMemo(() => {
    if (!activeBoxCities.length) return null;
    const sorted = [...activeBoxCities].sort((a, b) => b.std - a.std);
    return { widest: sorted[0], narrowest: sorted[sorted.length - 1] };
  }, [activeBoxCities]);

  const tierShareSummary = useMemo(() => {
    if (!activeTierCounts) return null;
    const total = Object.values(activeTierCounts).reduce((a, b) => a + b, 0) || 1;
    const modHigh = ((activeTierCounts.Moderate + activeTierCounts.High) / total) * 100;
    const ext = (activeTierCounts.Extreme / total) * 100;
    return { total, modHighPct: modHigh.toFixed(1), extremePct: ext.toFixed(1) };
  }, [activeTierCounts]);

  const sliceDescription = `${city === 'ALL' ? 'All 10 Cities' : city.replace('_', ' ')} · ${
    year === 0 ? '2015–2025' : year
  } · ${surface === 'all' ? 'All Pixels' : surface === 'land' ? 'Land Only (NDWI <= 0)' : 'Water Only (NDWI > 0)'} · ${variable}`;

  const showStaticFilterNotice = !loading && liveError && !isUnfilteredGlobal;
  const showInsufficient = !loading && distData?.insufficient;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Statistical Exploration Studio</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Interactive DEV Units 3 &amp; 4 laboratory covering Univariate, Bivariate, Multivariate, and Uncertainty visualizations.
          </p>
        </div>

        {/* Category Switcher */}
        <div className="inline-flex flex-wrap rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-1 gap-1 text-xs">
          {[
            ['univariate', 'Univariate & Distributions'],
            ['bivariate', 'Bivariate & 2D Density'],
            ['multivariate', 'Multivariate & Pair Plot'],
            ['proportions', 'Proportions & Uncertainty'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key as any)}
              className={`px-3 py-1.5 rounded font-medium transition-colors ${
                tab === key
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-orbital-elevated'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Filter Strip */}
      <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3 flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-slate-500">City:</span>
          <select
            aria-label="Filter by city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-2.5 py-1 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
          >
            <option value="ALL">All 10 Cities</option>
            {cities.map((c: any) => (
              <option key={c.city} value={c.city}>{c.city_display}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono text-slate-500">Year:</span>
          <select
            aria-label="Filter by year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-2.5 py-1 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
          >
            <option value={0}>All Years (2015–2025)</option>
            {[2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono text-slate-500">Variable:</span>
          <select
            aria-label="Select variable"
            value={variable}
            onChange={(e) => setVariable(e.target.value as any)}
            className="px-2.5 py-1 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
          >
            <option value="LST_C">LST_C (°C)</option>
            <option value="NDVI">NDVI (Vegetation)</option>
            <option value="NDBI">NDBI (Built-Up)</option>
            <option value="NDWI">NDWI (Water)</option>
            <option value="elevation_m">Elevation (m)</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono text-slate-500">Surface:</span>
          <select
            aria-label="Filter by surface type"
            value={surface}
            onChange={(e) => setSurface(e.target.value as any)}
            className="px-2.5 py-1 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
          >
            <option value="all">All Pixels</option>
            <option value="land">Land Only (NDWI &le; 0)</option>
            <option value="water">Water Only (NDWI &gt; 0)</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-slate-500">Bins: {bins}</span>
          <input
            aria-label="Histogram bin count"
            type="range"
            min={8}
            max={50}
            value={bins}
            onChange={(e) => setBins(Number(e.target.value))}
            className="w-24 accent-amber-500"
          />
        </div>

        {loading && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-amber-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Computing slice...
          </span>
        )}
      </div>

      {/* Explicit States: Backend Unavailable for Custom Slice / Insufficient Observations */}
      {showStaticFilterNotice && (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-4 flex items-start justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-amber-500">Live Backend Required for Custom Filter Combination</div>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                {liveError} ({engineMode === 'static' ? 'Static Snapshot Mode active' : 'API unreachable'}). We do not substitute unrelated city or global data for your selected slice (<span className="font-mono">{sliceDescription}</span>). Start FastAPI (<code className="font-mono">uvicorn backend.app.main:app</code>) or reset to the Unfiltered Global Summary.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => { setCity('ALL'); setYear(0); setVariable('LST_C'); setSurface('all'); }}
            className="shrink-0 px-3 py-1.5 rounded bg-amber-500 text-slate-950 font-semibold"
          >
            Reset to Global Summary
          </button>
        </div>
      )}

      {showInsufficient && (
        <div className="rounded-md border border-sky-500/40 bg-sky-500/10 p-4 flex items-start gap-2.5 text-xs">
          <AlertCircle className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-sky-400">Insufficient Observations ({distData.count} rows)</div>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5">
              {distData.message} Active slice: <span className="font-mono">{sliceDescription}</span>. Try switching surface to <strong>All Pixels</strong> or selecting <strong>All Years</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Descriptive Summary Strip */}
      {!loading && !showInsufficient && !showStaticFilterNotice && (distData?.stats || (isUnfilteredGlobal && globalLstStats)) && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 font-mono tabular-nums text-xs">
          {(() => {
            const st = distData?.stats ?? globalLstStats;
            const cnt = distData?.count ?? globalLstStats?.count;
            return [
              ['Count', cnt?.toLocaleString()],
              ['Mean', st.mean],
              ['Median', st.median],
              ['Std Dev', st.std],
              ['IQR', st.iqr],
              ['Skewness', st.skewness],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface px-3 py-2">
                <div className="text-[10px] uppercase text-slate-500">{k}</div>
                <div className="text-sm font-bold text-amber-500">{v}</div>
              </div>
            ));
          })()}
        </div>
      )}

      {/* TAB 1: UNIVARIATE */}
      {tab === 'univariate' && !showStaticFilterNotice && !showInsufficient && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartCard
            title={`Histogram & KDE Density — ${variable}`}
            subtitle={
              distData
                ? `${sliceDescription} · ${bins} bins · KDE estimated on ${distData.kde_sample_size?.toLocaleString()} sampled obs`
                : `Unfiltered Global Summary (All ${globalLstStats?.count?.toLocaleString() ?? '537,714'} Observations) · 30 bins`
            }
            badge="Unit 4: Distribution"
            guide={{
              represents: `Frequency distribution and smoothed KDE curve of ${variable} for ${sliceDescription}.`,
              whySelected: 'Histograms show bin counts while KDE reveals continuous multi-modal shapes without bin-edge sensitivity.',
              variables: `${variable} (Numerical Continuous)`,
              howToInterpret: 'Tall bars indicate common value ranges; KDE overlay is computed on up to 15,000 sampled rows for speed.',
              finding: distData?.stats
                ? `Selected slice (n = ${distData.count.toLocaleString()}) has Mean = ${distData.stats.mean}, Median = ${distData.stats.median}, Skewness = ${distData.stats.skewness}.`
                : `Unfiltered global LST_C has Mean = ${mle?.mu_hat} °C and MLE SD = ${mle?.sigma_hat} °C.`,
              syllabusConcept: 'Unit 4: Histograms & KDE Density Plots',
            }}
          >
            {loading ? (
              <div className="h-[320px] flex items-center justify-center text-xs font-mono text-slate-500">Loading distribution...</div>
            ) : (
              <PlotlyChart
                isDark={isDark}
                height={320}
                data={[
                  {
                    type: 'bar',
                    name: distData ? 'Histogram (Count)' : 'Empirical Density',
                    x: distData?.histogram?.centers ?? mle?.histogram_bins ?? [],
                    y: distData?.histogram?.counts ?? mle?.empirical_density ?? [],
                    marker: { color: 'rgba(245, 158, 11, 0.7)' },
                  },
                  ...(distData?.kde
                    ? [
                        {
                          type: 'scatter' as const,
                          mode: 'lines' as const,
                          name: 'KDE Density (Sampled)',
                          yaxis: 'y2',
                          x: distData.kde.x,
                          y: distData.kde.y,
                          line: { color: '#38BDF8', width: 2.5 },
                        },
                      ]
                    : []),
                ]}
                layout={{
                  xaxis: { title: variable },
                  yaxis: { title: distData ? 'Count' : 'Density' },
                  yaxis2: { title: 'KDE Density', overlaying: 'y', side: 'right', showgrid: false },
                  legend: { orientation: 'h', y: 1.12 },
                }}
              />
            )}
          </ChartCard>

          <ChartCard
            title={`Approximate ECDF — ${variable}`}
            subtitle={`${sliceDescription} · 101-point percentile grid (P0 to P100)`}
            badge="Unit 4: ECDF (Quantile Grid)"
            guide={{
              represents: `Approximate Empirical Cumulative Distribution Function on a 101-point percentile grid (0% to 100%) of ${variable}.`,
              whySelected: 'Summarizes exact percentiles of large slices (up to 537,714 rows) without shipping half a million coordinates to the browser.',
              variables: `${variable} vs Cumulative Proportion`,
              howToInterpret: 'Read horizontally from 0.50 on the Y-axis for the median (P50), or 0.90 for the 90th percentile (P90).',
              finding: distData?.stats
                ? `50% of matching observations fall at or below ${distData.stats.median}, and 90% fall at or below ${distData.stats.p90}.`
                : `Across all 537,714 global observations, 50% fall below ${globalLstStats?.median} °C and 90% fall below ${globalLstStats?.p90} °C.`,
              syllabusConcept: 'Unit 4: ECDF Plots',
            }}
          >
            {loading ? (
              <div className="h-[320px] flex items-center justify-center text-xs font-mono text-slate-500">Computing quantiles...</div>
            ) : distData?.ecdf ? (
              <PlotlyChart
                isDark={isDark}
                height={320}
                data={[
                  {
                    type: 'scatter',
                    mode: 'lines',
                    x: distData.ecdf.x,
                    y: distData.ecdf.y,
                    line: { color: '#22C55E', width: 2.5, shape: 'hv' },
                    name: 'Approximate ECDF (101 quantiles)',
                  },
                ]}
                layout={{
                  xaxis: { title: variable },
                  yaxis: { title: 'Cumulative Proportion', range: [0, 1.02] },
                }}
              />
            ) : (
              <div className="h-[320px] flex items-center justify-center text-xs text-slate-500 px-6 text-center">
                Connect the live FastAPI backend to render the 101-point ECDF grid for any filtered slice.
              </div>
            )}
          </ChartCard>

          <ChartCard
            title={`Approximate Normal Q-Q Plot — ${variable}`}
            subtitle={`${sliceDescription} · 99-point percentile grid (P1 to P99)`}
            badge="Unit 4: Q-Q Plot (Quantile Grid)"
            guide={{
              represents: `Observed P1–P99 sample quantiles of ${variable} plotted against standard Normal theoretical Z-quantiles.`,
              whySelected: 'Tests whether the filtered slice approximates a Normal bell curve or displays skewness/multi-city tails.',
              variables: 'Theoretical Normal Z-Quantiles vs Sample Quantiles (P1–P99)',
              howToInterpret: 'Points hugging a straight diagonal line indicate Normality; S-bends indicate skewness or mixed climate regimes.',
              finding: distData?.stats
                ? `Selected slice skewness = ${distData.stats.skewness}, kurtosis = ${distData.stats.kurtosis}.`
                : 'Connect live FastAPI backend to inspect P1–P99 Q-Q quantiles for the selected filter.',
              syllabusConcept: 'Unit 4: Q-Q Plots',
            }}
          >
            {loading ? (
              <div className="h-[320px] flex items-center justify-center text-xs font-mono text-slate-500">Computing Q-Q grid...</div>
            ) : distData?.qq ? (
              <PlotlyChart
                isDark={isDark}
                height={320}
                data={[
                  {
                    type: 'scatter',
                    mode: 'markers',
                    name: 'Sample Quantiles (P1–P99)',
                    x: distData.qq.theoretical,
                    y: distData.qq.sample,
                    marker: { color: '#F97316', size: 5 },
                  },
                ]}
                layout={{
                  xaxis: { title: 'Theoretical Normal Quantiles (Z)' },
                  yaxis: { title: `Observed ${variable} Quantiles` },
                }}
              />
            ) : (
              <div className="h-[320px] flex items-center justify-center text-xs text-slate-500 px-6 text-center">
                Connect the live FastAPI backend to compute the 99-point Normal Q-Q grid for this slice.
              </div>
            )}
          </ChartCard>

          <ChartCard
            title={`Box Plot (Exact Quartiles & 1.5×IQR Whiskers) — ${variable}`}
            subtitle={
              distData
                ? `Filtered exact Pandas Q1, Median, Q3, and Tukey 1.5×IQR whiskers (${sliceDescription})`
                : `Unfiltered Global Summary (Exact Pandas Q1, Median, Q3 & Tukey 1.5×IQR whiskers)`
            }
            badge="Unit 4: Box Plot"
            guide={{
              represents: `Exact Pandas 25th (Q1), 50th (Median), and 75th (Q3) percentiles with Tukey 1.5×IQR whiskers per city for ${variable}.`,
              whySelected: 'Shows true asymmetric quartiles (unlike symmetric mean ± SD) and highlights skewed cities accurately.',
              variables: `city_display (Nominal) vs ${variable}`,
              howToInterpret: 'Box spans Q1 to Q3 (IQR); center line is median; whiskers extend to min/max within 1.5×IQR of the box.',
              finding: spreadStats
                ? `${spreadStats.widest.city_display} has the widest spread (SD = ${spreadStats.widest.std}), while ${spreadStats.narrowest.city_display} is tightest (SD = ${spreadStats.narrowest.std}).`
                : 'Select a slice with multiple cities to compare spreads.',
              syllabusConcept: 'Unit 3: Quartiles & IQR · Unit 4: Box Plot',
            }}
          >
            {loading ? (
              <div className="h-[320px] flex items-center justify-center text-xs font-mono text-slate-500">Loading quartiles...</div>
            ) : (
              <PlotlyChart
                isDark={isDark}
                height={320}
                data={[
                  {
                    type: 'box',
                    name: variable,
                    x: activeBoxCities.map((c: any) => c.city_display),
                    lowerfence: activeBoxCities.map((c: any) => c.whisker_low),
                    q1: activeBoxCities.map((c: any) => c.q1),
                    median: activeBoxCities.map((c: any) => c.median),
                    q3: activeBoxCities.map((c: any) => c.q3),
                    upperfence: activeBoxCities.map((c: any) => c.whisker_high),
                    marker: { color: '#F59E0B' },
                  } as any,
                ]}
                layout={{
                  xaxis: { title: 'City' },
                  yaxis: { title: variable },
                }}
              />
            )}
          </ChartCard>

          <div className="lg:col-span-2">
            <ChartCard
              title={`Violin Plot (Sampled Distribution Shapes) — ${variable}`}
              subtitle={
                distData
                  ? `Genuine kernel-smoothed violin plot (up to 250 sampled pts/city · ${sliceDescription})`
                  : 'Unfiltered Global Summary — Genuine violin plot (300 sampled pts/city)'
              }
              badge="Unit 4: Violin Plot (Sampled)"
              guide={{
                represents: `Full distribution density profile per city using a sampled violin plot of ${variable}.`,
                whySelected: 'Reveals bimodal shapes (such as cool ocean water + hot desert land inside Dubai or Mumbai) that box plots hide.',
                variables: `city_display vs Sampled ${variable}`,
                howToInterpret: 'Wider violin bulges show where observations concentrate; inner box and dashed mean line show quartiles and average.',
                finding: 'Coastal cities like Dubai, Mumbai, and Chennai display bimodal/skewed shapes separating cool coastal water from warm urban land.',
                syllabusConcept: 'Unit 4: Violin Plot & Multiple Distributions',
              }}
            >
              {loading ? (
                <div className="h-[340px] flex items-center justify-center text-xs font-mono text-slate-500">Rendering violin densities...</div>
              ) : activeViolinMap ? (
                <PlotlyChart
                  isDark={isDark}
                  height={340}
                  data={Object.entries(activeViolinMap).map(([cname, vals]) => ({
                    type: 'violin',
                    name: cname,
                    y: vals,
                    box: { visible: true },
                    meanline: { visible: true },
                    points: false,
                  }))}
                  layout={{
                    xaxis: { title: 'City' },
                    yaxis: { title: variable },
                    showlegend: false,
                  }}
                />
              ) : (
                <div className="h-[260px] flex items-center justify-center text-xs text-slate-500">
                  No violin samples available for this filter.
                </div>
              )}
            </ChartCard>
          </div>
        </div>
      )}

      {/* TAB 2: BIVARIATE */}
      {tab === 'bivariate' && !showStaticFilterNotice && !showInsufficient && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-mono text-slate-500">X-Axis Predictor:</span>
            <select
              value={xVar}
              onChange={(e) => setXVar(e.target.value as any)}
              className="px-2.5 py-1 rounded border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface"
            >
              <option value="NDVI">NDVI (Vegetation)</option>
              <option value="NDBI">NDBI (Built-Up)</option>
              <option value="NDWI">NDWI (Water)</option>
              <option value="elevation_m">Elevation (m)</option>
            </select>
            {xVar === 'elevation_m' && (
              <button
                type="button"
                onClick={() => setScaleMode((m) => (m === 'linear' ? 'log' : 'linear'))}
                className="px-2.5 py-1 rounded border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface font-mono"
              >
                X Scale: {scaleMode.toUpperCase()} (toggle)
              </button>
            )}
          </div>

          {!scat ? (
            <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-6 text-xs text-slate-500">
              {loading
                ? 'Loading sampled bivariate observations...'
                : 'Start the FastAPI backend to render dynamically filtered bivariate scatter and 2D density plots.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <ChartCard
                title={`Sampled Scatter Plot: ${xVar} vs LST_C`}
                subtitle={`${sliceDescription} · Random sample of ${distData.scatter_sample_size?.toLocaleString()} observations`}
                badge="Unit 4: Scatter (Sampled)"
                guide={{
                  represents: `Joint scatter of ${xVar} vs Land Surface Temperature (LST_C) across ${distData.scatter_sample_size} sampled points.`,
                  whySelected: 'Scatter plots expose linear trends, surface clusters, and water-body separation.',
                  variables: `${xVar} (X) vs LST_C (Y)`,
                  howToInterpret: 'Warmer colors represent higher LST_C. Notice how NDWI > 0 water pixels form cool lower-NDVI clusters unless Land-Only is selected.',
                  finding: ndviLstCorr !== undefined && ndviLstCorr !== null
                    ? `In this filtered slice, Pearson r(NDVI, LST_C) = ${ndviLstCorr}.`
                    : 'Scatter reveals distinct land vs water regimes.',
                  syllabusConcept: 'Unit 4: Scatter & Regression Plots',
                }}
              >
                <PlotlyChart
                  isDark={isDark}
                  height={340}
                  data={[
                    {
                      type: 'scattergl',
                      mode: 'markers',
                      x: scat[xVar],
                      y: scat.LST_C,
                      text: scat.city,
                      marker: {
                        size: 5,
                        opacity: 0.65,
                        color: scat.LST_C,
                        colorscale: 'YlOrRd',
                        showscale: true,
                        colorbar: { title: { text: 'LST °C' }, thickness: 12 },
                      },
                    },
                  ]}
                  layout={{
                    xaxis: { title: xVar, type: xVar === 'elevation_m' && scaleMode === 'log' ? 'log' : 'linear' },
                    yaxis: { title: 'LST_C (°C)' },
                  }}
                />
              </ChartCard>

              <ChartCard
                title={`2D Density Contour (Sampled): ${xVar} vs LST_C`}
                subtitle={`${sliceDescription} · Density contours over ${distData.scatter_sample_size?.toLocaleString()} sampled points`}
                badge="Unit 4: 2D Density (Sampled)"
                guide={{
                  represents: 'Two-dimensional density contours highlighting where sampled observations concentrate.',
                  whySelected: 'Avoids overplotting and shows high-density regimes clearly.',
                  variables: `${xVar} (X), LST_C (Y), Sample Point Density`,
                  howToInterpret: 'Tighter yellow/orange contour rings indicate the densest cluster of matching pixels.',
                  finding: 'Dense contours separate primary urban land concentrations from coastal water tails.',
                  syllabusConcept: 'Unit 4: Hexbin / 2D Density Plots',
                }}
              >
                <PlotlyChart
                  isDark={isDark}
                  height={340}
                  data={[
                    {
                      type: 'histogram2dcontour',
                      x: scat[xVar],
                      y: scat.LST_C,
                      colorscale: 'Hot',
                      reversescale: true,
                      ncontours: 16,
                    } as any,
                  ]}
                  layout={{
                    xaxis: { title: xVar },
                    yaxis: { title: 'LST_C (°C)' },
                  }}
                />
              </ChartCard>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MULTIVARIATE */}
      {tab === 'multivariate' && !showStaticFilterNotice && !showInsufficient && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {activeCorrMatrix && (
            <ChartCard
              title={
                distData
                  ? `Filtered Pearson Correlation Heatmap (n = ${distData.count.toLocaleString()})`
                  : `Unfiltered Global Pearson Correlation Heatmap (n = ${globalLstStats?.count?.toLocaleString() ?? '537,714'})`
              }
              subtitle={sliceDescription}
              badge="Unit 3 & 4: Heatmap"
              guide={{
                represents: 'Symmetric matrix of Pearson correlation coefficients (r from -1 to +1) computed on the active slice.',
                whySelected: 'Summarizes all pairwise linear relationships at a glance.',
                variables: 'LST_C, NDVI, NDBI, NDWI, elevation_m, valid_observations',
                howToInterpret: 'Red/orange cells indicate positive r; blue cells indicate negative r. Filter to Land Only to remove coastal water confounding.',
                finding:
                  ndviNdwiCorr !== undefined && ndviNdwiCorr !== null
                    ? `In this slice, NDVI and NDWI correlate at r = ${ndviNdwiCorr}, while r(NDVI, LST_C) = ${ndviLstCorr}.`
                    : 'Correlation coefficients computed dynamically from matching observations.',
                syllabusConcept: 'Unit 3 & 4: Correlation Heatmap',
              }}
            >
              <PlotlyChart
                isDark={isDark}
                height={350}
                data={[
                  {
                    type: 'heatmap',
                    z: Object.keys(activeCorrMatrix).map((r) =>
                      Object.keys(activeCorrMatrix).map((c) => activeCorrMatrix[r][c])
                    ),
                    x: Object.keys(activeCorrMatrix),
                    y: Object.keys(activeCorrMatrix),
                    colorscale: 'RdBu',
                    zmin: -1,
                    zmax: 1,
                    texttemplate: '%{z:.2f}',
                  } as any,
                ]}
                layout={{ margin: { l: 110, b: 80, t: 20, r: 20 } }}
              />
            </ChartCard>
          )}

          <ChartCard
            title="Sampled Pair Plot (SPLOM)"
            subtitle={
              scat
                ? `First ${Math.min(500, scat.LST_C.length)} sampled observations · ${sliceDescription}`
                : 'Connect live FastAPI backend to render filtered SPLOM'
            }
            badge="Unit 4: Multivariate (Sampled)"
            guide={{
              represents: 'Scatter Plot Matrix (SPLOM) comparing four continuous variables simultaneously, colored by LST_C.',
              whySelected: 'Allows inspecting all pairwise environmental relationships in one view.',
              variables: 'LST_C, NDVI, NDBI, NDWI',
              howToInterpret: 'Each off-diagonal panel plots two variables; redder markers correspond to hotter surface temperatures.',
              finding: 'Warmer red points shift toward higher NDBI and lower NDWI.',
              syllabusConcept: 'Unit 4: Pair Plot / Multivariate Association',
            }}
          >
            {scat ? (
              <PlotlyChart
                isDark={isDark}
                height={350}
                data={[
                  {
                    type: 'splom',
                    dimensions: [
                      { label: 'LST_C', values: scat.LST_C.slice(0, 500) },
                      { label: 'NDVI', values: scat.NDVI.slice(0, 500) },
                      { label: 'NDBI', values: scat.NDBI.slice(0, 500) },
                      { label: 'NDWI', values: scat.NDWI.slice(0, 500) },
                    ],
                    marker: {
                      color: scat.LST_C.slice(0, 500),
                      colorscale: 'YlOrRd',
                      size: 4,
                      opacity: 0.7,
                    },
                  } as any,
                ]}
                layout={{ margin: { l: 55, b: 40, t: 20, r: 20 } }}
              />
            ) : (
              <div className="h-[350px] flex items-center justify-center text-xs text-slate-500">
                {loading ? 'Loading SPLOM sample...' : 'Live backend required for SPLOM.'}
              </div>
            )}
          </ChartCard>
        </div>
      )}

      {/* TAB 4: PROPORTIONS & UNCERTAINTY */}
      {tab === 'proportions' && !showStaticFilterNotice && !showInsufficient && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {activeTierCounts && (
            <ChartCard
              title={
                distData
                  ? `Donut Chart: Equal-Width Heat Tier Proportions (n = ${distData.count.toLocaleString()})`
                  : `Donut Chart: Unfiltered Global Heat Tier Proportions (n = ${tierShareSummary?.total.toLocaleString()})`
              }
              subtitle={`Equal-Width global bins — ${tierMeaningText}`}
              badge="Unit 4: Proportions"
              guide={{
                represents: 'Percentage breakdown of matching observations across the four ordinal equal-width LST_C tiers.',
                whySelected: 'Illustrates part-to-whole thermal composition using fixed °C thresholds derived from the global range.',
                variables: `heat_tier_ew (${tierMeaningText})`,
                howToInterpret: 'Hover slices to read exact observation counts and shares.',
                finding: tierShareSummary
                  ? `Moderate and High tiers represent ${tierShareSummary.modHighPct}% of matching observations, while Extreme accounts for ${tierShareSummary.extremePct}%.`
                  : 'Proportional breakdown computed from active filter.',
                syllabusConcept: 'Unit 4: Visualizing Proportions (Pie / Donut)',
              }}
            >
              <PlotlyChart
                isDark={isDark}
                height={330}
                data={[
                  {
                    type: 'pie',
                    hole: 0.48,
                    labels: Object.keys(activeTierCounts),
                    values: Object.values(activeTierCounts),
                    marker: { colors: ['#38BDF8', '#22C55E', '#F59E0B', '#EF4444'] },
                    textinfo: 'label+percent',
                  },
                ]}
              />
            </ChartCard>
          )}

          <ChartCard
            title={`Error Bar Plot: City Mean ${variable} with ±1 Standard Deviation`}
            subtitle={
              distData
                ? `${sliceDescription}`
                : 'Unfiltered Global Summary (All 10 Cities, 2015–2025)'
            }
            badge="Unit 4: Uncertainty"
            guide={{
              represents: `City-wise mean of ${variable} with error bars showing ±1 standard deviation.`,
              whySelected: 'Shows within-city variability alongside averages so spread is never hidden.',
              variables: `city_display (Nominal), ${variable} mean ± SD`,
              howToInterpret: 'Longer vertical bars indicate wider spatial/temporal spread within that city.',
              finding: spreadStats
                ? `${spreadStats.widest.city_display} shows the largest variability (SD = ${spreadStats.widest.std}) vs ${spreadStats.narrowest.city_display} (SD = ${spreadStats.narrowest.std}).`
                : 'Error bars display ±1 SD.',
              syllabusConcept: 'Unit 4: Visualizing Uncertainty (Error Bar Plot)',
            }}
          >
            <PlotlyChart
              isDark={isDark}
              height={330}
              data={[
                {
                  type: 'scatter',
                  mode: 'markers',
                  x: activeBoxCities.map((c: any) => c.city_display),
                  y: activeBoxCities.map((c: any) => c.mean),
                  error_y: {
                    type: 'data',
                    array: activeBoxCities.map((c: any) => c.std),
                    visible: true,
                    color: '#F59E0B',
                  },
                  marker: { size: 9, color: '#EF4444' },
                },
              ]}
              layout={{
                xaxis: { title: 'City' },
                yaxis: { title: `Mean ${variable} ± 1 SD` },
              }}
            />
          </ChartCard>
        </div>
      )}
    </motion.div>
  );
}
