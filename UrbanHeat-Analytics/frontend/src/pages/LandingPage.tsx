import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import L from 'leaflet';
import {
  ArrowRight,
  Compass,
  Droplets,
  Flame,
  Globe2,
  Layers,
  Satellite,
  Sprout,
  Trees,
} from 'lucide-react';
import { attachBasemapLayer } from '../lib/basemap';
import type { CitySummary } from '../types/analytics';

interface LandingPageProps {
  summary: any;
  validation: any;
  theme: 'dark' | 'light';
}

const CITY_COORDS: Record<string, [number, number]> = {
  Bengaluru: [12.9716, 77.5946],
  Chennai: [13.0827, 80.2707],
  Delhi: [28.6139, 77.209],
  Dubai: [25.2048, 55.2708],
  Hyderabad: [17.385, 78.4867],
  London: [51.5072, -0.1276],
  Mumbai: [19.076, 72.8777],
  New_York: [40.7128, -74.006],
  Singapore: [1.3521, 103.8198],
  Tokyo: [35.6895, 139.6917],
};

function AnimatedCounter({ target, suffix = '', decimals = 0 }: { target: number; suffix?: string; decimals?: number }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let start = 0;
    const steps = 28;
    const inc = target / steps;
    const timer = setInterval(() => {
      start += inc;
      if (start >= target) {
        setVal(target);
        clearInterval(timer);
      } else {
        setVal(start);
      }
    }, 22);
    return () => clearInterval(timer);
  }, [target]);

  return (
    <span className="tabular-nums font-mono">
      {val.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}

export function LandingPage({ summary, validation, theme }: LandingPageProps) {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [selectedCity, setSelectedCity] = useState<CitySummary | null>(null);

  const cities: CitySummary[] = summary?.city_comparisons?.cities ?? [];
  const waterRows = summary?.correlations_and_water_filter?.city_water_filtering_comparison ?? [];
  const mumbaiWater = waterRows.find((r: any) => r.city === 'Mumbai');

  useEffect(() => {
    if (!cities.length) return;
    setSelectedCity((prev) => prev ?? cities[0]);
  }, [cities]);

  useEffect(() => {
    const el = mapElRef.current;
    if (!el || !cities.length) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(el, {
      center: [23, 52],
      zoom: 2,
      minZoom: 2,
      maxZoom: 8,
      worldCopyJump: true,
    });
    mapRef.current = map;

    attachBasemapLayer(map, theme);

    cities.forEach((c) => {
      const coords = CITY_COORDS[c.city];
      if (!coords) return;
      const color =
        c.lst_mean >= 37 ? '#EF4444' : c.lst_mean >= 33 ? '#F97316' : c.lst_mean >= 28 ? '#FACC15' : '#38BDF8';
      const marker = L.circleMarker(coords, {
        radius: 9,
        color: '#FFFFFF',
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.9,
      }).addTo(map);

      marker.bindTooltip(
        `<strong>${c.city_display}</strong> (${c.country})<br/>Mean LST: ${c.lst_mean.toFixed(2)} °C · Obs: ${c.observations.toLocaleString()}`,
        { direction: 'top' }
      );
      marker.on('click', () => setSelectedCity(c));
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [cities, theme]);

  const gStats = summary?.global_descriptive_stats?.LST_C;
  const totalObs = validation?.global_dataset?.total_rows ?? 537714;
  const uniqueLocs = validation?.global_dataset?.unique_locations ?? 49698;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      {/* Hero Banner */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-5 sm:p-7">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
          <div className="xl:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300 text-xs font-mono">
              <Satellite className="w-3.5 h-3.5" />
              <span>LANDSAT 8 COLLECTION 2 + NASA SRTM · 2015–2025</span>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              Spatio-Temporal Analysis and Machine Learning of Urban Surface Heat
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              An interactive environmental data observatory exploring how vegetation (<code className="font-mono text-emerald-500">NDVI</code>),
              built-up density (<code className="font-mono text-amber-500">NDBI</code>), surface water (<code className="font-mono text-sky-500">NDWI</code>),
              and elevation relate to Land Surface Temperature (<code className="font-mono text-red-400">LST_C</code>) across ten Indian and global cities.
            </p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                to="/atlas"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs sm:text-sm transition-colors"
              >
                <Globe2 className="w-4 h-4" />
                <span>Open Global Heat Atlas</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/relationships"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-daylight-border dark:border-orbital-border hover:bg-slate-100 dark:hover:bg-orbital-elevated text-xs sm:text-sm font-medium transition-colors"
              >
                <Droplets className="w-4 h-4 text-sky-400" />
                <span>Water-Filtering Discovery</span>
              </Link>
              <Link
                to="/ml-lab"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-daylight-border dark:border-orbital-border hover:bg-slate-100 dark:hover:bg-orbital-elevated text-xs sm:text-sm font-medium transition-colors"
              >
                <span>Launch ML Lab</span>
              </Link>
            </div>
          </div>

          {/* Interactive Global Study Map */}
          <div className="xl:col-span-5 space-y-2.5">
            <div className="rounded-md overflow-hidden border border-daylight-border dark:border-orbital-border">
              <div ref={mapElRef} className="h-[260px] sm:h-[300px] w-full" />
            </div>
            {selectedCity && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded border border-daylight-border dark:border-orbital-border bg-slate-50 dark:bg-orbital-elevated text-xs">
                <div>
                  <span className="font-display font-semibold">{selectedCity.city_display}</span>
                  <span className="text-slate-500 dark:text-slate-400"> · {selectedCity.climate_zone}</span>
                </div>
                <div className="font-mono tabular-nums flex items-center gap-3">
                  <span className="text-amber-500">Mean {selectedCity.lst_mean.toFixed(2)} °C</span>
                  <span className="text-sky-400">Water {selectedCity.water_pct}%</span>
                  <span>{selectedCity.observations.toLocaleString()} obs</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Animated Dataset KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4">
          <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">Global Observations</div>
          <div className="text-2xl sm:text-3xl font-bold mt-1 text-slate-900 dark:text-white">
            <AnimatedCounter target={totalObs} />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">10 cities × 11 years (2015–2025)</div>
        </div>
        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4">
          <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">Sampled Locations</div>
          <div className="text-2xl sm:text-3xl font-bold mt-1 text-amber-500">
            <AnimatedCounter target={uniqueLocs} />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">45,855 tracked in all 11 years</div>
        </div>
        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4">
          <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">Global Mean LST</div>
          <div className="text-2xl sm:text-3xl font-bold mt-1 text-orange-500">
            <AnimatedCounter target={gStats?.mean ?? 33.17} decimals={2} suffix=" °C" />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Range {gStats?.min?.toFixed(1)} °C – {gStats?.max?.toFixed(1)} °C
          </div>
        </div>
        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4">
          <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">Bengaluru Study</div>
          <div className="text-2xl sm:text-3xl font-bold mt-1 text-emerald-500">
            <AnimatedCounter target={validation?.bengaluru_case_study?.clean_total_rows ?? 54767} />
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Separate 25 km grid (2015/20/25)</div>
        </div>
      </section>

      {/* Core Research Question, SDG Alignment & Key Discovery */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-500">
            <Compass className="w-4 h-4" />
            <span>CORE RESEARCH QUESTION</span>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            How are vegetation, built-up areas, water presence, and elevation associated with land surface temperatures
            across cities and over time, and how effectively can interpretable machine learning models estimate these temperatures?
          </p>
        </div>

        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-500">
            <Trees className="w-4 h-4" />
            <span>SDG ALIGNMENT</span>
          </div>
          <ul className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-1.5">
            <li><strong className="text-slate-900 dark:text-white">Primary — SDG 11:</strong> Sustainable Cities &amp; Communities</li>
            <li><strong className="text-slate-900 dark:text-white">Supporting — SDG 13:</strong> Climate Action</li>
            <li><strong className="text-slate-900 dark:text-white">Supporting — SDG 15:</strong> Life on Land</li>
          </ul>
        </div>

        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-sky-400">
            <Droplets className="w-4 h-4" />
            <span>KEY DISCOVERY FROM REAL DATA</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            In coastal cities like Mumbai ({mumbaiWater ? `${mumbaiWater.water_pct}%` : '37.9%'} water), pooling all pixels
            flips NDVI–LST correlation to <strong className="font-mono text-amber-500">r = {mumbaiWater?.pearson_ndvi_lst_all ?? '+0.610'}</strong>.
            Filtering out approximate water pixels (<code className="font-mono">NDWI &lt;= 0</code>) reveals the true cooling link:{' '}
            <strong className="font-mono text-emerald-500">r = {mumbaiWater?.pearson_ndvi_lst_land ?? '-0.644'}</strong>.
          </p>
        </div>
      </section>

      {/* Ten Cities Overview Grid */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-daylight-border dark:border-orbital-border flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold">Ten Study Cities Overview (2015–2025)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Consistent 15 km radius, 100 m UTM grid, annual median Landsat 8 composites (minimum 3 clear observations/yr)
            </p>
          </div>
          <Link to="/cities" className="text-xs font-medium text-amber-500 hover:underline">
            Compare Cities &rarr;
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-orbital-elevated text-slate-500 dark:text-slate-400 font-mono uppercase text-[11px]">
              <tr>
                <th className="px-4 py-2.5">City</th>
                <th className="px-4 py-2.5">Climate Zone</th>
                <th className="px-4 py-2.5 text-right">Obs.</th>
                <th className="px-4 py-2.5 text-right">Mean LST</th>
                <th className="px-4 py-2.5 text-right">Mean NDVI</th>
                <th className="px-4 py-2.5 text-right">Mean NDBI</th>
                <th className="px-4 py-2.5 text-right">Water (NDWI&gt;0)</th>
                <th className="px-4 py-2.5 text-right">Elev. (m)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-daylight-border dark:divide-orbital-border font-mono tabular-nums">
              {cities.map((c) => (
                <tr key={c.city} className="hover:bg-slate-50/80 dark:hover:bg-orbital-elevated/50">
                  <td className="px-4 py-2.5 font-sans font-medium text-slate-900 dark:text-slate-100">
                    {c.city_display} <span className="text-slate-400 font-normal">({c.country})</span>
                  </td>
                  <td className="px-4 py-2.5 font-sans text-slate-600 dark:text-slate-300">{c.climate_zone}</td>
                  <td className="px-4 py-2.5 text-right">{c.observations.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-right text-amber-500 font-semibold">{c.lst_mean.toFixed(2)} °C</td>
                  <td className="px-4 py-2.5 text-right text-emerald-500">{c.ndvi_mean.toFixed(3)}</td>
                  <td className="px-4 py-2.5 text-right">{c.ndbi_mean.toFixed(3)}</td>
                  <td className="px-4 py-2.5 text-right text-sky-400">{c.water_pct.toFixed(1)}%</td>
                  <td className="px-4 py-2.5 text-right">{c.elevation_mean.toFixed(0)} m</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Satellite Methodology Strip */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4">
        <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400 mb-3">
          <Layers className="w-4 h-4 text-amber-500" />
          <span>SATELLITE EXTRACTION METHODOLOGY &amp; SCIENTIFIC LIMITATIONS</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="p-3 rounded bg-slate-50 dark:bg-orbital-elevated border border-daylight-border dark:border-orbital-border">
            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 mb-1">
              <Flame className="w-3.5 h-3.5 text-red-400" /> Surface vs Air Temp
            </div>
            Landsat 8 ST_B10 captures skin <strong>Land Surface Temperature (LST)</strong> during clear-sky ~10:30 AM overpasses, not meteorological air temperature.
          </div>
          <div className="p-3 rounded bg-slate-50 dark:bg-orbital-elevated border border-daylight-border dark:border-orbital-border">
            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 mb-1">
              <Sprout className="w-3.5 h-3.5 text-emerald-400" /> Annual Median Composite
            </div>
            Cloud/shadow pixels are masked via QA_PIXEL; locations require at least 3 clear scenes per year. Cloudy cities (e.g., Singapore) have fewer scenes.
          </div>
          <div className="p-3 rounded bg-slate-50 dark:bg-orbital-elevated border border-daylight-border dark:border-orbital-border">
            <div className="font-semibold text-slate-900 dark:text-white mb-1">15 km Fixed Circular Buffer</div>
            Sampled on a 100 m UTM grid around each city center rather than administrative borders, which includes ocean/bay water in coastal cities.
          </div>
          <div className="p-3 rounded bg-slate-50 dark:bg-orbital-elevated border border-daylight-border dark:border-orbital-border">
            <div className="font-semibold text-slate-900 dark:text-white mb-1">Correlation ≠ Causation</div>
            Spectral indices (NDVI, NDBI, NDWI) show statistical associations with LST across space and time, not controlled causal experiments.
          </div>
        </div>
      </section>
    </motion.div>
  );
}
