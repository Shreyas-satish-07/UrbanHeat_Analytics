import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Droplets, Info } from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { PlotlyChart } from '../components/PlotlyChart';
import type { WaterFilterComparison } from '../types/analytics';

interface RelationshipsPageProps {
  summary: any;
  theme: 'dark' | 'light';
}

export function RelationshipsPage({ summary, theme }: RelationshipsPageProps) {
  const isDark = theme === 'dark';
  const rows: WaterFilterComparison[] =
    summary?.correlations_and_water_filter?.city_water_filtering_comparison ?? [];
  const scatterSamples = summary?.correlations_and_water_filter?.scatter_samples ?? {};
  const globalAll = summary?.correlations_and_water_filter?.global_all;
  const globalLand = summary?.correlations_and_water_filter?.global_land_only;

  const [selectedCity, setSelectedCity] = useState('Mumbai');
  const [corrMethod, setCorrMethod] = useState<'pearson' | 'spearman'>('pearson');

  const cityRow = useMemo(() => rows.find((r) => r.city === selectedCity), [rows, selectedCity]);
  const sample = scatterSamples[selectedCity];

  const allScatter = useMemo(() => {
    if (!sample) return { xLand: [], yLand: [], xWater: [], yWater: [] };
    const xLand: number[] = [];
    const yLand: number[] = [];
    const xWater: number[] = [];
    const yWater: number[] = [];
    for (let i = 0; i < sample.ndvi.length; i++) {
      if (sample.is_water[i]) {
        xWater.push(sample.ndvi[i]);
        yWater.push(sample.lst[i]);
      } else {
        xLand.push(sample.ndvi[i]);
        yLand.push(sample.lst[i]);
      }
    }
    return { xLand, yLand, xWater, yWater };
  }, [sample]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">
            Environmental Drivers &amp; Water-Filtering Comparison
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Comparing vegetation, built-up density, water presence, and elevation associations with LST—before and after approximate NDWI water filtering.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="px-3 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface font-medium"
          >
            {rows.map((r) => (
              <option key={r.city} value={r.city}>
                {r.city_display} ({r.water_pct}% water)
              </option>
            ))}
          </select>

          <div className="inline-flex rounded border border-daylight-border dark:border-orbital-border overflow-hidden">
            <button
              type="button"
              onClick={() => setCorrMethod('pearson')}
              className={`px-3 py-1.5 ${corrMethod === 'pearson' ? 'bg-amber-500 text-slate-950 font-semibold' : ''}`}
            >
              Pearson (r)
            </button>
            <button
              type="button"
              onClick={() => setCorrMethod('spearman')}
              className={`px-3 py-1.5 ${corrMethod === 'spearman' ? 'bg-amber-500 text-slate-950 font-semibold' : ''}`}
            >
              Spearman (ρ)
            </button>
          </div>
        </div>
      </div>

      {/* Approximate NDWI Disclaimer */}
      <div className="rounded-md border border-sky-500/35 bg-sky-500/10 p-3.5 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
        <Droplets className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <div>
          <strong>Why Water Filtering Matters (and Its Approximation):</strong> Water pixels have negative <code className="font-mono">NDVI</code> and cool surface temperatures. When pooled with land pixels inside a 15 km coastal circle, they create an artificial positive correlation between vegetation and heat! Filtering with <code className="font-mono">NDWI &le; 0</code> is an <strong>approximate</strong> spectral water mask (wet soil or shallow shadows may also vary), yet it cleanly separates ocean/river cooling from terrestrial vegetation cooling. <strong>Correlation ≠ Causation.</strong>
        </div>
      </div>

      {/* City Before vs After KPIs */}
      {cityRow && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums text-xs">
          <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3.5">
            <div className="text-[10px] text-slate-500 uppercase">All-Pixels Sample</div>
            <div className="text-xl font-bold mt-0.5">{cityRow.n_all.toLocaleString()}</div>
            <div className="text-slate-500 mt-1">Water share: {cityRow.water_pct}% ({cityRow.n_water.toLocaleString()})</div>
          </div>
          <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3.5">
            <div className="text-[10px] text-slate-500 uppercase">Land-Only Sample (NDWI &le; 0)</div>
            <div className="text-xl font-bold mt-0.5 text-emerald-500">{cityRow.n_land.toLocaleString()}</div>
            <div className="text-slate-500 mt-1">Mean Land LST: {cityRow.mean_lst_land} °C</div>
          </div>
          <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3.5">
            <div className="text-[10px] text-slate-500 uppercase">NDVI–LST Before Filter</div>
            <div className={`text-xl font-bold mt-0.5 ${cityRow.pearson_ndvi_lst_all > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
              r = {corrMethod === 'pearson' ? cityRow.pearson_ndvi_lst_all : cityRow.spearman_ndvi_lst_all}
            </div>
            <div className="text-slate-500 mt-1">Pooled land + water pixels</div>
          </div>
          <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3.5">
            <div className="text-[10px] text-slate-500 uppercase">NDVI–LST After Water Filter</div>
            <div className="text-xl font-bold mt-0.5 text-emerald-500">
              r = {corrMethod === 'pearson' ? cityRow.pearson_ndvi_lst_land : cityRow.spearman_ndvi_lst_land}
            </div>
            <div className="text-slate-500 mt-1">True terrestrial vegetation link</div>
          </div>
        </div>
      )}

      {/* Side-by-Side Scatter Comparison + Bar Flip Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title={`${selectedCity.replace('_', ' ')}: NDVI vs LST Scatter (Land vs Water Pixels)`}
          subtitle={`Representative sample (n = ${sample ? sample.ndvi.length.toLocaleString() : 0} pts) · Blue = approx. water (NDWI > 0); Amber = land (NDWI <= 0)`}
          badge="Signature Comparison (Sampled)"
          guide={{
            represents: `Scatter relationship between vegetation (NDVI) and temperature (LST_C) in ${selectedCity.replace('_', ' ')}, separating water from land.`,
            whySelected: 'Visually proves why pooled correlations in coastal cities flip sign without needing complex statistics.',
            variables: 'NDVI (X), LST_C (Y), Approximate Water Flag (NDWI > 0)',
            howToInterpret: 'Blue water dots sit at low NDVI (< 0) and cool LST. Look only at the warm/land cluster to see the negative vegetation-cooling slope.',
            finding: cityRow
              ? `Removing ${cityRow.n_water.toLocaleString()} water points flips ${cityRow.city_display} NDVI–LST correlation from ${cityRow.pearson_ndvi_lst_all} to ${cityRow.pearson_ndvi_lst_land}.`
              : 'Filtering water consistently reveals a negative NDVI–LST association.',
            syllabusConcept: 'Unit 3: Pearson & Spearman · Unit 4: Grouped Scatter Plot',
          }}
        >
          <PlotlyChart
            isDark={isDark}
            height={340}
            data={[
              {
                type: 'scattergl',
                mode: 'markers',
                name: 'Land (NDWI <= 0)',
                x: allScatter.xLand,
                y: allScatter.yLand,
                marker: { color: '#F59E0B', size: 5, opacity: 0.65 },
              },
              {
                type: 'scattergl',
                mode: 'markers',
                name: 'Approx. Water (NDWI > 0)',
                x: allScatter.xWater,
                y: allScatter.yWater,
                marker: { color: '#38BDF8', size: 5, opacity: 0.7 },
              },
            ]}
            layout={{
              xaxis: { title: 'NDVI (Vegetation Greenness)' },
              yaxis: { title: 'LST_C (°C)' },
              legend: { orientation: 'h', y: 1.12 },
            }}
          />
        </ChartCard>

        <ChartCard
          title="Before vs After NDWI Water Filtering Across All 10 Cities"
          subtitle={`Comparing ${corrMethod === 'pearson' ? 'Pearson r' : 'Spearman ρ'} between NDVI and LST_C`}
          badge="10-City Confounder Audit"
          guide={{
            represents: 'Correlation between NDVI and LST_C before (blue) vs after (green) excluding approximate water pixels (NDWI > 0).',
            whySelected: 'Shows that the sign reversal is systematic across every coastal city (Mumbai, Chennai, Dubai, New York, Singapore, Tokyo).',
            variables: 'city_display vs NDVI–LST Correlation',
            howToInterpret: 'After filtering water (green bars), every single city has a negative NDVI–LST correlation.',
            finding: (() => {
              const mum = rows.find((r) => r.city === 'Mumbai');
              const che = rows.find((r) => r.city === 'Chennai');
              if (!mum || !che) return 'Filtering water pixels consistently reveals negative NDVI–LST correlation across all cities.';
              const dMum = (mum.pearson_ndvi_lst_land - mum.pearson_ndvi_lst_all).toFixed(3);
              const dChe = (che.pearson_ndvi_lst_land - che.pearson_ndvi_lst_all).toFixed(3);
              return `Mumbai shifts by ${dMum} (${mum.pearson_ndvi_lst_all} to ${mum.pearson_ndvi_lst_land}); Chennai shifts by ${dChe} (${che.pearson_ndvi_lst_all} to ${che.pearson_ndvi_lst_land}).`;
            })(),
            syllabusConcept: 'Unit 3: Confounding & Correlation · Unit 4: Grouped Bar Chart',
          }}
        >
          <PlotlyChart
            isDark={isDark}
            height={340}
            data={[
              {
                type: 'bar',
                name: 'Before Filter (All Pixels)',
                x: rows.map((r) => r.city_display),
                y: rows.map((r) => (corrMethod === 'pearson' ? r.pearson_ndvi_lst_all : r.spearman_ndvi_lst_all)),
                marker: { color: '#38BDF8' },
              },
              {
                type: 'bar',
                name: 'After Filter (Land Only)',
                x: rows.map((r) => r.city_display),
                y: rows.map((r) => (corrMethod === 'pearson' ? r.pearson_ndvi_lst_land : r.spearman_ndvi_lst_land)),
                marker: { color: '#22C55E' },
              },
            ]}
            layout={{
              barmode: 'group',
              xaxis: { title: 'City' },
              yaxis: { title: `${corrMethod === 'pearson' ? 'Pearson r' : 'Spearman ρ'} (NDVI vs LST)`, range: [-0.8, 0.8] },
              legend: { orientation: 'h', y: 1.12 },
            }}
          />
        </ChartCard>
      </div>

      {/* Global All vs Land-Only Correlation Matrix Comparison */}
      {globalAll && globalLand && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartCard
            title={`Global Correlation Matrix — All Pixels (n = ${globalAll.n.toLocaleString()})`}
            subtitle="Pooled across land and coastal water bodies"
            badge="Unit 3: Correlation Matrix"
            guide={{
              represents: 'Pairwise Pearson/Spearman correlation matrix on the unfiltered global dataset.',
              whySelected: 'Baseline global correlation structure before water stratification.',
              variables: 'LST_C, NDVI, NDBI, NDWI, elevation_m, valid_observations',
              howToInterpret: 'Compare the LST_C row here against the Land-Only matrix on the right.',
              finding: `Note valid_observations has r = ${globalAll.pearson.LST_C.valid_observations} with LST_C because sunny desert Dubai gets more clear-sky satellite passes than cloudy Singapore.`,
              syllabusConcept: 'Unit 3: Correlation Heatmap',
            }}
          >
            <PlotlyChart
              isDark={isDark}
              height={320}
              data={[
                {
                  type: 'heatmap',
                  z: Object.keys(globalAll[corrMethod]).map((r) =>
                    Object.keys(globalAll[corrMethod]).map((c) => globalAll[corrMethod][r][c])
                  ),
                  x: Object.keys(globalAll[corrMethod]),
                  y: Object.keys(globalAll[corrMethod]),
                  colorscale: 'RdBu',
                  zmin: -1,
                  zmax: 1,
                  texttemplate: '%{z:.2f}',
                } as any,
              ]}
              layout={{ margin: { l: 110, b: 80, t: 15, r: 15 } }}
            />
          </ChartCard>

          <ChartCard
            title={`Global Correlation Matrix — Land Only (n = ${globalLand.n.toLocaleString()})`}
            subtitle="After excluding approximate water pixels (NDWI > 0)"
            badge="Unit 3: Stratified Matrix"
            guide={{
              represents: 'Same correlation matrix computed strictly on terrestrial land observations (NDWI <= 0).',
              whySelected: 'Isolates urban land drivers from open water bodies.',
              variables: 'LST_C, NDVI, NDBI, NDWI, elevation_m, valid_observations',
              howToInterpret: 'Look at NDBI vs LST_C and NDVI vs LST_C after removing ocean/river pixels.',
              finding: `Built-up NDBI correlation strengthens on land, though cross-city climate differences still remain a background factor.`,
              syllabusConcept: 'Unit 3: Correlation != Causation & Confounders',
            }}
          >
            <PlotlyChart
              isDark={isDark}
              height={320}
              data={[
                {
                  type: 'heatmap',
                  z: Object.keys(globalLand[corrMethod]).map((r) =>
                    Object.keys(globalLand[corrMethod]).map((c) => globalLand[corrMethod][r][c])
                  ),
                  x: Object.keys(globalLand[corrMethod]),
                  y: Object.keys(globalLand[corrMethod]),
                  colorscale: 'RdBu',
                  zmin: -1,
                  zmax: 1,
                  texttemplate: '%{z:.2f}',
                } as any,
              ]}
              layout={{ margin: { l: 110, b: 80, t: 15, r: 15 } }}
            />
          </ChartCard>
        </div>
      )}

      <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <strong>Classroom Note on Confounders:</strong> Even after removing water pixels, arid Dubai has low vegetation (NDVI ≈ 0.07) and high heat (41 °C) due to desert climate, whereas elevated Bengaluru (~892 m) sits on the Deccan plateau. Comparing within-city correlations alongside cross-city plots prevents mistaking regional climate for local land-cover effects.
        </div>
      </div>
    </motion.div>
  );
}
