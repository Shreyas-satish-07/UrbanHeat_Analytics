import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import L from 'leaflet';
import { AlertCircle } from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { PlotlyChart } from '../components/PlotlyChart';
import { attachBasemapLayer } from '../lib/basemap';
import { interpolateLayerColor } from '../lib/theme';

interface BengaluruDeepDivePageProps {
  summary: any;
  validation: any;
  theme: 'dark' | 'light';
}

export function BengaluruDeepDivePage({ summary, validation, theme }: BengaluruDeepDivePageProps) {
  const isDark = theme === 'dark';
  const blr = summary?.bengaluru_case_study;
  const blrVal = validation?.bengaluru_case_study;
  const yearSummaries = blr?.year_summaries ?? [];
  const deltas = blr?.matched_2015_to_2025_deltas;
  const spatialSamples = blr?.spatial_samples ?? {};

  const [year, setYear] = useState<'2015' | '2020' | '2025'>('2025');
  const [layer, setLayer] = useState<'lst' | 'ndvi' | 'ndbi' | 'ndwi'>('lst');
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const grpRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const el = mapElRef.current;
    if (!el) return;
    if (!mapRef.current) {
      mapRef.current = L.map(el, {
        center: [12.9716, 77.5946],
        zoom: 10,
        preferCanvas: true,
      });
      grpRef.current = L.layerGroup().addTo(mapRef.current);
    }
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    attachBasemapLayer(map, theme);
  }, [theme]);

  useEffect(() => {
    const grp = grpRef.current;
    const pack = spatialSamples[year];
    if (!grp || !pack) return;
    grp.clearLayers();

    const bounds: Record<string, [number, number]> = {
      lst: [25, 44],
      ndvi: [-0.1, 0.7],
      ndbi: [-0.25, 0.25],
      ndwi: [-0.65, 0.2],
    };
    const [minV, maxV] = bounds[layer];
    const renderer = L.canvas({ padding: 0.5 });

    for (let i = 0; i < pack.lat.length; i++) {
      const val = pack[layer][i];
      L.circleMarker([pack.lat[i], pack.lon[i]], {
        renderer,
        radius: 2.6,
        stroke: false,
        fillColor: interpolateLayerColor(layer, val, minV, maxV),
        fillOpacity: 0.78,
      })
        .bindTooltip(
          `BLR ${year}<br/>LST: ${pack.lst[i]} °C | NDVI: ${pack.ndvi[i]} | NDBI: ${pack.ndbi[i]}`,
          { direction: 'top' }
        )
        .addTo(grp);
    }
  }, [spatialSamples, year, layer]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  const currentYearRow = useMemo(
    () => yearSummaries.find((r: any) => String(r.year) === year),
    [yearSummaries, year]
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Bengaluru Detailed Case Study (2015, 2020, 2025)</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            High-density 25 km radius local analysis kept strictly separate from the 15 km global dataset.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <div className="inline-flex rounded border border-daylight-border dark:border-orbital-border overflow-hidden font-mono">
            {(['2015', '2020', '2025'] as const).map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setYear(y)}
                className={`px-3 py-1.5 ${year === y ? 'bg-amber-500 text-slate-950 font-semibold' : ''}`}
              >
                {y}
              </button>
            ))}
          </div>

          <select
            value={layer}
            onChange={(e) => setLayer(e.target.value as any)}
            className="px-3 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface"
          >
            <option value="lst">LST (°C)</option>
            <option value="ndvi">NDVI (Vegetation)</option>
            <option value="ndbi">NDBI (Built-Up)</option>
            <option value="ndwi">NDWI (Water)</option>
          </select>
        </div>
      </div>

      {/* Separation & Provenance Banner */}
      <div className="rounded-md border border-amber-500/35 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
        <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <strong>Separate Case-Study Provenance:</strong> These three CSVs span a <strong>~25 km radius</strong> around Bengaluru (708–1003 m elevation) with 0 shared coordinates against the 15 km global Bengaluru series, and originally contained <strong>{blrVal?.duplicates_removed_total ?? 233} duplicate coordinates</strong> (91 in 2015, 91 in 2020, 51 in 2025). After deduplication, <strong>{blr?.matched_locations_count?.toLocaleString() ?? '14,949'} exact coordinates</strong> appear across all three years.
        </div>
      </div>

      {/* Matched-Location 2015 -> 2025 KPIs */}
      {deltas && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums text-xs">
          <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3.5">
            <div className="text-[10px] text-slate-500 uppercase">Clean Deduplicated Rows</div>
            <div className="text-xl font-bold mt-0.5">{blrVal?.clean_total_rows?.toLocaleString()}</div>
            <div className="text-slate-500 mt-1">19,909 (2015/20) · 14,949 (2025)</div>
          </div>
          <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3.5">
            <div className="text-[10px] text-slate-500 uppercase">Matched-Site ΔLST (2015→2025)</div>
            <div className="text-xl font-bold mt-0.5 text-amber-500">
              {deltas.mean_lst_change > 0 ? '+' : ''}{deltas.mean_lst_change} °C
            </div>
            <div className="text-slate-500 mt-1">{deltas.pct_locations_warmer_in_2025}% of sites warmer in 2025</div>
          </div>
          <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3.5">
            <div className="text-[10px] text-slate-500 uppercase">Matched-Site ΔNDVI</div>
            <div className="text-xl font-bold mt-0.5 text-emerald-500">
              {deltas.mean_ndvi_change > 0 ? '+' : ''}{deltas.mean_ndvi_change}
            </div>
            <div className="text-slate-500 mt-1">14,949 identical points</div>
          </div>
          <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3.5">
            <div className="text-[10px] text-slate-500 uppercase">Selected Snapshot ({year})</div>
            <div className="text-xl font-bold mt-0.5 text-sky-400">{currentYearRow?.lst_mean.toFixed(2)} °C</div>
            <div className="text-slate-500 mt-1">r(NDBI, LST) = {currentYearRow?.pearson_ndbi_lst}</div>
          </div>
        </div>
      )}

      {/* Map + 3-Snapshot Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-semibold text-amber-500">
              Bengaluru 25 km Grid · {year} · {layer.toUpperCase()}
            </span>
            <span className="text-slate-500">5,000-pt spatial display sample</span>
          </div>
          <div ref={mapElRef} className="h-[380px] w-full rounded-md" />
        </div>

        <div className="lg:col-span-6">
          <ChartCard
            title="Bengaluru 2015 vs 2020 vs 2025: Environmental & Correlation Shift"
            subtitle="Comparing mean LST_C and predictor correlations across the three snapshots"
            badge="Case Study Trends"
            guide={{
              represents: 'Changes in mean LST_C alongside NDVI–LST and NDBI–LST Pearson correlations across 2015, 2020, and 2025.',
              whySelected: 'Highlights how built-up surface correlation with LST strengthened from 2015 to 2025 across the 25 km Bengaluru metro region.',
              variables: 'year (2015, 2020, 2025), Pearson r(NDVI, LST), Pearson r(NDBI, LST)',
              howToInterpret: 'Positive orange bars show how strongly built-up areas track higher surface heat; negative green bars show vegetation cooling.',
              finding: 'NDBI–LST correlation increased monotonically across the three snapshots (from +0.57 in 2015 to +0.64 in 2020 and +0.68 in 2025).',
              syllabusConcept: 'Unit 2: Deduplication · Unit 3: Grouped Comparison',
            }}
          >
            <PlotlyChart
              isDark={isDark}
              height={325}
              data={[
                {
                  type: 'bar',
                  name: 'r(NDBI, LST)',
                  x: yearSummaries.map((r: any) => String(r.year)),
                  y: yearSummaries.map((r: any) => r.pearson_ndbi_lst),
                  marker: { color: '#F97316' },
                },
                {
                  type: 'bar',
                  name: 'r(NDVI, LST) Land',
                  x: yearSummaries.map((r: any) => String(r.year)),
                  y: yearSummaries.map((r: any) => r.pearson_ndvi_lst_land),
                  marker: { color: '#22C55E' },
                },
              ]}
              layout={{
                barmode: 'group',
                xaxis: { title: 'Snapshot Year' },
                yaxis: { title: 'Pearson Correlation (r)', range: [-0.6, 0.85] },
                legend: { orientation: 'h', y: 1.12 },
              }}
            />
          </ChartCard>
        </div>
      </div>
    </motion.div>
  );
}
