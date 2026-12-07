import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Info } from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { PlotlyChart } from '../components/PlotlyChart';
import { CITY_COLORS } from '../lib/theme';
import type { AnnualPoint } from '../types/analytics';

interface TimelinePageProps {
  summary: any;
  theme: 'dark' | 'light';
}

export function TimelinePage({ summary, theme }: TimelinePageProps) {
  const isDark = theme === 'dark';
  const annual: AnnualPoint[] = summary?.temporal_analysis?.annual_series ?? [];
  const resampled = summary?.temporal_analysis?.period_resampled ?? [];
  const persistence = summary?.temporal_analysis?.hotspot_persistence ?? [];
  const cities = summary?.city_comparisons?.cities ?? [];

  const [focusCity, setFocusCity] = useState('Bengaluru');
  const [useRolling, setUseRolling] = useState(false);
  const [useMatched, setUseMatched] = useState(false);

  const cityNames = useMemo(() => cities.map((c: any) => c.city), [cities]);
  const focusSeries = useMemo(
    () => annual.filter((r) => r.city === focusCity).sort((a, b) => a.year - b.year),
    [annual, focusCity]
  );
  const focusPersistence = useMemo(
    () => persistence.find((p: any) => p.city === focusCity),
    [persistence, focusCity]
  );

  const anomalyBounds = useMemo(() => {
    if (!focusSeries.length) return null;
    const vals = focusSeries.map((p) => p.anomaly_vs_11yr_mean);
    return { min: Math.min(...vals).toFixed(2), max: Math.max(...vals).toFixed(2) };
  }, [focusSeries]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Heat Through Time (2015–2025)</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            DEV Unit 3 Time Series Analysis: annual trajectories, year-over-year changes, 3-year moving averages, multi-year resampling, and matched-location hotspot persistence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={focusCity}
            onChange={(e) => setFocusCity(e.target.value)}
            className="px-3 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface font-medium"
          >
            {cities.map((c: any) => (
              <option key={c.city} value={c.city}>{c.city_display}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setUseRolling((v) => !v)}
            className={`px-3 py-1.5 rounded border font-medium ${
              useRolling ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold' : 'border-daylight-border dark:border-orbital-border'
            }`}
          >
            {useRolling ? 'Showing 3-Yr Moving Avg' : 'Raw Annual Mean'}
          </button>

          <button
            type="button"
            onClick={() => setUseMatched((v) => !v)}
            className={`px-3 py-1.5 rounded border font-medium ${
              useMatched ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-semibold' : 'border-daylight-border dark:border-orbital-border'
            }`}
          >
            {useMatched ? 'Matched 11-Yr Sites (45,855)' : 'All Observations'}
          </button>
        </div>
      </div>

      {/* Scientific Limitation Banner */}
      <div className="rounded-md border border-sky-500/30 bg-sky-500/10 p-3 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
        <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <div>
          <strong>Temporal Scope Note:</strong> These are <strong>eleven annual median points (2015–2025)</strong> per city. No monthly or daily records are fabricated, and eleven annual snapshots cannot establish long-term climate change or confident multi-decade forecasts.
        </div>
      </div>

      {/* Multi-city Line Chart */}
      <ChartCard
        title="Eleven-Year Annual Land Surface Temperature Trajectories (2015–2025)"
        subtitle={
          useRolling
            ? 'Smoothed 3-year moving average across all 10 cities'
            : useMatched
            ? 'Restricted strictly to the 45,855 locations observed in every single year (2015–2025)'
            : 'Annual mean LST_C across all valid satellite observations per city'
        }
        badge="Unit 3 & 4: Time Series Line"
        guide={{
          represents: 'Annual mean LST_C from 2015 to 2025 for all ten study cities.',
          whySelected: 'Line charts reveal inter-annual weather swings, baseline separation across climate zones, and cloud-sampling effects.',
          variables: 'year (Time Index) vs LST_C (°C)',
          howToInterpret: 'Toggle "3-Yr Moving Avg" to smooth single-year anomalies, or "Matched 11-Yr Sites" to remove sampling-grid shifts in cloudy cities like Singapore.',
          finding: 'Singapore exhibits noticeable year-to-year swings partly because clear-sky sample counts vary from 2,022 (2022) to 4,622 (2025); matched-site tracking controls this sampling artifact.',
          syllabusConcept: 'Unit 3: Time Series Grouping & Moving Averages · Unit 4: Line Chart',
        }}
      >
        <PlotlyChart
          isDark={isDark}
          height={370}
          data={cityNames.map((cname: string) => {
            const pts = annual.filter((r) => r.city === cname).sort((a, b) => a.year - b.year);
            return {
              type: 'scatter',
              mode: 'lines+markers',
              name: pts[0]?.city_display ?? cname,
              x: pts.map((p) => p.year),
              y: pts.map((p) =>
                useRolling ? p.rolling_3yr_mean : useMatched ? p.matched_lst_mean : p.lst_mean
              ),
              line: {
                color: CITY_COLORS[cname] ?? '#94A3B8',
                width: cname === focusCity ? 3.5 : 1.7,
              },
              opacity: cname === focusCity ? 1 : 0.65,
            };
          })}
          layout={{
            xaxis: { title: 'Year', dtick: 1 },
            yaxis: { title: 'Mean LST (°C)' },
            legend: { orientation: 'h', y: -0.18 },
            margin: { b: 85 },
          }}
        />
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Focus City Area + Anomaly / YoY */}
        <ChartCard
          title={`${focusCity.replace('_', ' ')}: Annual Anomaly vs 11-Year Baseline & YoY Change`}
          subtitle="Deviation from 2015–2025 baseline alongside YoY delta (2015 YoY = N/A, first observation year)"
          badge="Unit 3: YoY & Anomalies"
          guide={{
            represents: `How much warmer or cooler each year was relative to ${focusCity.replace('_', ' ')}'s 11-year mean, plus YoY changes.`,
            whySelected: 'Anomalies remove absolute baseline differences so subtle inter-annual warm/cool years stand out clearly.',
            variables: 'year vs (LST_year − LST_11yr_mean) and (LST_t − LST_{t-1})',
            howToInterpret: 'Positive bars/areas above 0 °C indicate warmer years; 2015 has no prior year so its YoY change is N/A.',
            finding: anomalyBounds
              ? `In ${focusCity.replace('_', ' ')}, annual anomalies span from ${anomalyBounds.min} °C to +${anomalyBounds.max} °C around the 11-year baseline.`
              : `Annual anomalies highlight inter-annual swings around the city baseline.`,
            syllabusConcept: 'Unit 3: Annual Anomalies & YoY Differences · Unit 4: Area Chart',
          }}
        >
          <PlotlyChart
            isDark={isDark}
            height={320}
            data={[
              {
                type: 'scatter',
                mode: 'lines+markers',
                fill: 'tozeroy',
                name: 'Anomaly vs 11-Yr Mean (°C)',
                x: focusSeries.map((p) => p.year),
                y: focusSeries.map((p) => p.anomaly_vs_11yr_mean),
                line: { color: '#F97316', width: 2.5 },
              },
              {
                type: 'bar',
                name: 'YoY Delta (°C) [2015: N/A]',
                x: focusSeries.map((p) => p.year),
                y: focusSeries.map((p) => p.yoy_change),
                text: focusSeries.map((p) => (p.yoy_change === null ? 'N/A' : `${p.yoy_change > 0 ? '+' : ''}${p.yoy_change.toFixed(2)} °C`)),
                textposition: 'none',
                hovertemplate: '%{x}: %{text}<extra>YoY Delta</extra>',
                marker: { color: 'rgba(56, 189, 248, 0.6)' },
              },
            ]}
            layout={{
              xaxis: { title: 'Year', dtick: 1 },
              yaxis: { title: 'Temperature Difference (°C)' },
              legend: { orientation: 'h', y: 1.12 },
            }}
          />
          <div className="mt-2 pt-2 border-t border-daylight-border dark:border-orbital-border flex flex-wrap gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span className="font-semibold">YoY Table:</span>
            {focusSeries.map((p) => (
              <span key={p.year} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-orbital-elevated">
                {p.year}: {p.yoy_change === null ? 'N/A' : `${p.yoy_change > 0 ? '+' : ''}${p.yoy_change.toFixed(2)}°`}
              </span>
            ))}
          </div>
        </ChartCard>

        {/* Hotspot Persistence */}
        {focusPersistence && (
          <ChartCard
            title={`${focusCity.replace('_', ' ')}: Hotspot Persistence (Matched 11-Year Locations)`}
            subtitle={`How many years (0–11) each of the ${focusPersistence.matched_locations.toLocaleString()} persistent locations ranked in the top 25% hottest pixels`}
            badge="Matched-Site Persistence"
            guide={{
              represents: 'Frequency distribution of how consistently specific 100 m locations remain inside the city’s hottest quartile.',
              whySelected: 'Distinguishes permanent urban heat hotspots (persistent 9–11 years) from temporary weather noise.',
              variables: 'Years in Top 25% LST (0 to 11) vs Location Count',
              howToInterpret: 'A tall bar at 11 means thousands of exact coordinates are hotspots every single year; a tall bar at 0 means persistently cool parks or water.',
              finding: `${focusPersistence.always_hotspot_11_yrs.toLocaleString()} sites in ${focusCity.replace('_', ' ')} stayed in the top 25% hottest tier across all 11 years.`,
              syllabusConcept: 'Unit 3: Longitudinal Persistence & Histograms',
            }}
          >
            <PlotlyChart
              isDark={isDark}
              height={320}
              data={[
                {
                  type: 'bar',
                  x: Array.from({ length: 12 }, (_, i) => `${i} yrs`),
                  y: focusPersistence.histogram_0_to_11,
                  marker: {
                    color: Array.from({ length: 12 }, (_, i) =>
                      i >= 9 ? '#EF4444' : i >= 5 ? '#F59E0B' : '#38BDF8'
                    ),
                  },
                },
              ]}
              layout={{
                xaxis: { title: 'Years Ranked in City Top-25% Hottest Quartile' },
                yaxis: { title: 'Number of Persistent Locations' },
              }}
            />
          </ChartCard>
        )}
      </div>

      {/* Unit 3 Multi-Year Resampling Table */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-daylight-border dark:border-orbital-border">
          <h2 className="font-display text-base font-semibold">
            Multi-Year Period Resampling (Unit 3 Time-Series Aggregation)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Grouping the 11 annual composites into three multi-year eras (2015–2017, 2018–2021, 2022–2025) smooths single-year weather spikes.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left font-mono tabular-nums">
            <thead className="bg-slate-50 dark:bg-orbital-elevated text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-2">City</th>
                <th className="px-4 py-2">Period</th>
                <th className="px-4 py-2 text-right">Obs.</th>
                <th className="px-4 py-2 text-right">Mean LST</th>
                <th className="px-4 py-2 text-right">Median LST</th>
                <th className="px-4 py-2 text-right">Std Dev</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-daylight-border dark:divide-orbital-border">
              {resampled
                .filter((r: any) => r.city === focusCity)
                .map((r: any) => (
                  <tr key={r.period}>
                    <td className="px-4 py-2 font-sans font-medium">{r.city_display}</td>
                    <td className="px-4 py-2 text-amber-500 font-semibold">{r.period}</td>
                    <td className="px-4 py-2 text-right">{r.count.toLocaleString()}</td>
                    <td className="px-4 py-2 text-right">{r.mean.toFixed(2)} °C</td>
                    <td className="px-4 py-2 text-right">{r.median.toFixed(2)} °C</td>
                    <td className="px-4 py-2 text-right">{r.std.toFixed(2)} °C</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </motion.div>
  );
}
