import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { PlotlyChart } from '../components/PlotlyChart';
import type { CitySummary } from '../types/analytics';

interface CityComparisonPageProps {
  summary: any;
  theme: 'dark' | 'light';
}

export function CityComparisonPage({ summary, theme }: CityComparisonPageProps) {
  const isDark = theme === 'dark';
  const allCities: CitySummary[] = summary?.city_comparisons?.cities ?? [];
  const crosstab = summary?.city_comparisons?.crosstab_city_heat_tier ?? [];

  const [selected, setSelected] = useState<string[]>([
    'Bengaluru',
    'Chennai',
    'Delhi',
    'Dubai',
    'London',
    'Mumbai',
    'Singapore',
  ]);

  const toggleCity = (c: string) => {
    setSelected((prev) =>
      prev.includes(c) ? (prev.length > 2 ? prev.filter((x) => x !== c) : prev) : [...prev, c]
    );
  };

  const filteredCities = useMemo(
    () => allCities.filter((c) => selected.includes(c.city)),
    [allCities, selected]
  );

  const filteredCrosstab = useMemo(() => {
    const names = new Set(filteredCities.map((c) => c.city_display));
    return crosstab.filter((r: any) => names.has(r.city_display));
  }, [crosstab, filteredCities]);

  const obsWeightedMean = useMemo(() => {
    const totObs = filteredCities.reduce((s, c) => s + c.observations, 0) || 1;
    return filteredCities.reduce((s, c) => s + c.lst_mean * c.observations, 0) / totObs;
  }, [filteredCities]);

  const equalWeightedMean = useMemo(() => {
    return (
      filteredCities.reduce((s, c) => s + c.lst_mean, 0) / (filteredCities.length || 1)
    );
  }, [filteredCities]);

  const byCity = useMemo(
    () => Object.fromEntries(allCities.map((c) => [c.city, c])),
    [allCities]
  );
  const dubai = byCity.Dubai;
  const london = byCity.London;
  const mumbai = byCity.Mumbai;
  const singapore = byCity.Singapore;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-5"
    >
      <div>
        <h1 className="font-display text-2xl font-bold">Cross-City Comparison</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Compare surface temperatures, land-only vs all-pixel averages, heat-tier proportions, and climate contexts across selected cities.
        </p>
      </div>

      {/* Scientific Caveat Banner */}
      <div className="rounded-md border border-amber-500/35 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <strong>Important Interpretation Guardrail:</strong> A city with higher absolute <code className="font-mono">LST_C</code> (e.g., desert Dubai at {dubai ? `${dubai.lst_mean.toFixed(2)} °C` : 'high mean'} vs temperate London at {london ? `${london.lst_mean.toFixed(2)} °C` : 'low mean'}) reflects background regional climate and solar insolation—<strong>not</strong> a stronger Urban Heat Island (UHI) effect. UHI requires comparing urban vs local rural reference temperatures.
        </div>
      </div>

      {/* City Selector Chips */}
      <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-3.5 space-y-2.5">
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
          SELECT CITIES TO COMPARE (MINIMUM 2):
        </div>
        <div className="flex flex-wrap gap-2">
          {allCities.map((c) => {
            const active = selected.includes(c.city);
            return (
              <button
                key={c.city}
                type="button"
                onClick={() => toggleCity(c.city)}
                className={`px-3 py-1 rounded text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                    : 'border-daylight-border dark:border-orbital-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-orbital-elevated'
                }`}
              >
                {c.city_display}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-6 pt-1 text-xs font-mono tabular-nums">
          <span>
            Observation-Weighted Mean:{' '}
            <strong className="text-amber-500">{obsWeightedMean.toFixed(2)} °C</strong>
          </span>
          <span>
            City-Equal-Weighted Mean:{' '}
            <strong className="text-sky-400">{equalWeightedMean.toFixed(2)} °C</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Grouped Bar Chart: All-Pixels vs Land-Only Mean LST"
          subtitle="Adjusting for coastal water coverage (NDWI > 0) reveals true land heating"
          badge="Unit 4: Grouped Bar"
          guide={{
            represents: 'Side-by-side comparison of city mean LST across all pixels vs land-only pixels (NDWI <= 0).',
            whySelected: 'Coastal cities contain up to 40.7% cool water inside their 15 km circles, pulling down raw city averages.',
            variables: 'city_display vs Mean LST_C (All vs Land-Only)',
            howToInterpret: 'Notice how Mumbai, Chennai, and Dubai jump sharply warmer when cool water pixels are separated from land.',
            finding: dubai && mumbai
              ? `Dubai land-only mean reaches ${dubai.land_lst_mean.toFixed(2)} °C vs ${dubai.lst_mean.toFixed(2)} °C pooled, and Mumbai rises from ${mumbai.lst_mean.toFixed(2)} °C to ${mumbai.land_lst_mean.toFixed(2)} °C on land.`
              : 'Removing cool coastal water pixels reveals higher terrestrial surface temperatures.',
            syllabusConcept: 'Unit 4: Grouped Bar Chart',
          }}
        >
          <PlotlyChart
            isDark={isDark}
            height={330}
            data={[
              {
                type: 'bar',
                name: 'All Pixels (Incl. Water)',
                x: filteredCities.map((c) => c.city_display),
                y: filteredCities.map((c) => c.lst_mean),
                marker: { color: '#38BDF8' },
              },
              {
                type: 'bar',
                name: 'Land-Only (NDWI <= 0)',
                x: filteredCities.map((c) => c.city_display),
                y: filteredCities.map((c) => c.land_lst_mean),
                marker: { color: '#F97316' },
              },
            ]}
            layout={{
              barmode: 'group',
              xaxis: { title: 'City' },
              yaxis: { title: 'Mean LST (°C)' },
              legend: { orientation: 'h', y: 1.12 },
            }}
          />
        </ChartCard>

        <ChartCard
          title="Stacked Bar Chart: Cross-Tabulation of City × Heat Tier"
          subtitle="Percentage of observations falling into Low, Moderate, High, and Extreme thermal bands"
          badge="Unit 3 & 4: Stacked Bar"
          guide={{
            represents: 'Row-normalized cross-tabulation (pd.crosstab) of city vs equal-width heat category.',
            whySelected: 'Shows thermal composition rather than just a single city average.',
            variables: 'city_display × heat_tier_ew (%)',
            howToInterpret: 'Each bar sums to 100%; red segments show Extreme (>43.1 °C) observations.',
            finding: 'Dubai has the largest Extreme tier share, while London has almost zero High/Extreme observations.',
            syllabusConcept: 'Unit 3: Cross-Tabulation · Unit 4: Stacked Bar',
          }}
        >
          <PlotlyChart
            isDark={isDark}
            height={330}
            data={['Low', 'Moderate', 'High', 'Extreme'].map((tier, idx) => ({
              type: 'bar',
              name: tier,
              x: filteredCrosstab.map((r: any) => r.city_display),
              y: filteredCrosstab.map((r: any) => r.percentages[tier] ?? 0),
              marker: { color: ['#38BDF8', '#22C55E', '#F59E0B', '#EF4444'][idx] },
            }))}
            layout={{
              barmode: 'stack',
              xaxis: { title: 'City' },
              yaxis: { title: 'Share of Observations (%)' },
              legend: { orientation: 'h', y: 1.12 },
            }}
          />
        </ChartCard>
      </div>

      {/* Parallel Coordinates Multivariate Comparison */}
      <ChartCard
        title="Parallel Coordinates: Multi-Factor City Profile Comparison"
        subtitle="Comparing LST, NDVI, NDBI, NDWI, Elevation, and Satellite Observation Count simultaneously"
        badge="Unit 4: Parallel Coordinates"
        guide={{
          represents: 'Each polyline represents one city’s 11-year average profile across six normalized dimensions.',
          whySelected: 'Reveals multi-attribute trade-offs (e.g., Bengaluru high elevation + greenness vs Dubai low NDVI + high clear-sky observations).',
          variables: 'LST_C, NDVI, NDBI, NDWI, elevation_m, valid_observations',
          howToInterpret: 'Trace a colored line left-to-right to see how hotter cities (red/orange) differ on vegetation, water, and elevation.',
          finding: singapore
            ? `Singapore combines high NDVI (${singapore.ndvi_mean.toFixed(2)}) with warm tropical LST (${singapore.lst_mean.toFixed(2)} °C) and lowest clear-sky count (${singapore.valid_obs_mean.toFixed(1)} obs/yr).`
            : 'Parallel coordinates highlight multi-factor differences across climate zones.',
          syllabusConcept: 'Unit 4: Parallel Coordinates Plot',
        }}
      >
        <PlotlyChart
          isDark={isDark}
          height={340}
          data={[
            {
              type: 'parcoords',
              line: {
                color: filteredCities.map((c) => c.lst_mean),
                colorscale: 'YlOrRd',
                showscale: true,
                colorbar: { title: { text: 'LST °C' } },
              },
              dimensions: [
                { label: 'Mean LST (°C)', values: filteredCities.map((c) => c.lst_mean) },
                { label: 'Mean NDVI', values: filteredCities.map((c) => c.ndvi_mean) },
                { label: 'Mean NDBI', values: filteredCities.map((c) => c.ndbi_mean) },
                { label: 'Water (%)', values: filteredCities.map((c) => c.water_pct) },
                { label: 'Elevation (m)', values: filteredCities.map((c) => c.elevation_mean) },
                { label: 'Valid Obs/Yr', values: filteredCities.map((c) => c.valid_obs_mean) },
              ],
            } as any,
          ]}
          layout={{ margin: { t: 45, b: 25, l: 55, r: 55 } }}
        />
      </ChartCard>
    </motion.div>
  );
}
