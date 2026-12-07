import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import L from 'leaflet';
import { AlertCircle, Layers, Loader2, Pause, Play, SplitSquareHorizontal } from 'lucide-react';
import { attachBasemapLayer } from '../lib/basemap';
import { loadSpatialPack } from '../lib/api';
import { interpolateLayerColor } from '../lib/theme';
import type { SpatialPack } from '../types/analytics';

interface GlobalHeatAtlasPageProps {
  summary: any;
  theme: 'dark' | 'light';
}

type LayerKey = 'lst' | 'ndvi' | 'ndbi' | 'ndwi' | 'elev';

const LAYER_META: Record<LayerKey, { label: string; unit: string; min: number; max: number }> = {
  lst: { label: 'Land Surface Temperature', unit: '°C', min: 18, max: 50 },
  ndvi: { label: 'Vegetation Index (NDVI)', unit: '', min: -0.5, max: 0.75 },
  ndbi: { label: 'Built-Up Index (NDBI)', unit: '', min: -0.35, max: 0.35 },
  ndwi: { label: 'Water Index (NDWI)', unit: '', min: -0.6, max: 0.6 },
  elev: { label: 'Elevation (SRTM)', unit: 'm', min: 0, max: 950 },
};

const CITY_CENTERS: Record<string, [number, number]> = {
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

function LeafletPointCanvas({
  city,
  pack,
  layer,
  theme,
  onlyHotspots,
  onSelectPoint,
}: {
  city: string;
  pack: SpatialPack | null;
  layer: LayerKey;
  theme: 'dark' | 'light';
  onlyHotspots: boolean;
  onSelectPoint: (pt: any) => void;
}) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const center = CITY_CENTERS[city] ?? [12.9716, 77.5946];
    if (!mapRef.current) {
      mapRef.current = L.map(el, {
        center,
        zoom: 11,
        preferCanvas: true,
      });
      layerGroupRef.current = L.layerGroup().addTo(mapRef.current);
    } else {
      mapRef.current.setView(center, 11);
    }
  }, [city]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    attachBasemapLayer(map, theme);
  }, [theme]);

  useEffect(() => {
    const grp = layerGroupRef.current;
    if (!grp || !pack) return;
    grp.clearLayers();

    const meta = LAYER_META[layer];
    const arr = pack[layer];
    const sortedLst = [...pack.lst].sort((a, b) => a - b);
    const p90Lst = sortedLst[Math.floor(sortedLst.length * 0.9)] ?? 40;

    // Render all sampled points cleanly using Leaflet Canvas renderer
    const canvasRenderer = L.canvas({ padding: 0.5 });
    for (let i = 0; i < pack.lat.length; i++) {
      if (onlyHotspots && pack.lst[i] < p90Lst) continue;
      const val = arr[i];
      const color = interpolateLayerColor(layer, val, meta.min, meta.max);
      const circle = L.circleMarker([pack.lat[i], pack.lon[i]], {
        renderer: canvasRenderer,
        radius: onlyHotspots ? 4 : 3,
        stroke: false,
        fillColor: color,
        fillOpacity: 0.78,
      });
      circle.on('click', () => {
        onSelectPoint({
          lat: pack.lat[i],
          lon: pack.lon[i],
          lst: pack.lst[i],
          ndvi: pack.ndvi[i],
          ndbi: pack.ndbi[i],
          ndwi: pack.ndwi[i],
          elev: pack.elev[i],
          obs: pack.obs?.[i],
        });
      });
      circle.addTo(grp);
    }
  }, [pack, layer, onlyHotspots, onSelectPoint]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return <div ref={elRef} className="h-[420px] sm:h-[480px] w-full rounded-md" />;
}

export function GlobalHeatAtlasPage({ summary, theme }: GlobalHeatAtlasPageProps) {
  const cities = summary?.city_comparisons?.cities ?? [];
  const [city, setCity] = useState('Bengaluru');
  const [year, setYear] = useState(2025);
  const [compareYear, setCompareYear] = useState(2015);
  const [splitMode, setSplitMode] = useState(false);
  const [layer, setLayer] = useState<LayerKey>('lst');
  const [onlyHotspots, setOnlyHotspots] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [pack, setPack] = useState<SpatialPack | null>(null);
  const [packLoading, setPackLoading] = useState(true);
  const [packError, setPackError] = useState<string | null>(null);
  const [comparePack, setComparePack] = useState<SpatialPack | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<any>(null);

  useEffect(() => {
    let active = true;
    setPackLoading(true);
    setPackError(null);
    setPack(null);
    setSelectedPoint(null);
    loadSpatialPack(city, year)
      .then((d) => {
        if (active) {
          setPack(d);
          setPackLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setPackError(err.message ?? 'Failed to load spatial dataset.');
          setPackLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [city, year]);

  useEffect(() => {
    if (!splitMode) {
      setComparePack(null);
      setCompareError(null);
      return;
    }
    let active = true;
    setCompareLoading(true);
    setCompareError(null);
    loadSpatialPack(city, compareYear)
      .then((d) => {
        if (active) {
          setComparePack(d);
          setCompareLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setCompareError(err.message ?? 'Failed to load baseline spatial pack.');
          setCompareLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [city, compareYear, splitMode]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setYear((y) => (y >= 2025 ? 2015 : y + 1));
    }, 1200);
    return () => clearInterval(timer);
  }, [playing]);

  const packSummary = useMemo(() => {
    if (!pack) return null;
    const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / (arr.length || 1);
    const min = Math.min(...pack.lst);
    const max = Math.max(...pack.lst);
    return {
      count: pack.count,
      meanLst: mean(pack.lst).toFixed(2),
      minLst: min.toFixed(2),
      maxLst: max.toFixed(2),
      meanNdvi: mean(pack.ndvi).toFixed(3),
      meanNdbi: mean(pack.ndbi).toFixed(3),
      waterPct: ((pack.ndwi.filter((v) => v > 0).length / pack.count) * 100).toFixed(1),
    };
  }, [pack]);

  const meta = LAYER_META[layer];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Global Heat Atlas</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Interactive geospatial explorer of actual 100 m sampled Landsat 8 pixels (15 km city buffers, 2015–2025).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-3 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface font-medium"
          >
            {cities.map((c: any) => (
              <option key={c.city} value={c.city}>
                {c.city_display} ({c.country})
              </option>
            ))}
          </select>

          <select
            value={layer}
            onChange={(e) => setLayer(e.target.value as LayerKey)}
            className="px-3 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface font-medium"
          >
            <option value="lst">Layer: Land Surface Temp (°C)</option>
            <option value="ndvi">Layer: Vegetation (NDVI)</option>
            <option value="ndbi">Layer: Built-Up (NDBI)</option>
            <option value="ndwi">Layer: Water Index (NDWI)</option>
            <option value="elev">Layer: Elevation (m)</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyHotspots((v) => !v)}
            className={`px-3 py-1.5 rounded border text-xs font-medium ${
              onlyHotspots
                ? 'bg-red-500/15 border-red-500/40 text-red-400'
                : 'border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface'
            }`}
          >
            {onlyHotspots ? 'Showing Top 10% Hotspots' : 'Top 10% Hotspots Only'}
          </button>

          <button
            type="button"
            onClick={() => setSplitMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-medium ${
              splitMode
                ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                : 'border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface'
            }`}
          >
            <SplitSquareHorizontal className="w-3.5 h-3.5" />
            <span>Compare Years</span>
          </button>
        </div>
      </div>

      {/* Timeline Scrubber */}
      <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface px-4 py-3 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-semibold"
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{playing ? 'Pause' : 'Play 2015–2025'}</span>
        </button>

        <div className="flex-1 min-w-[220px] flex items-center gap-3">
          <span className="font-mono text-xs text-slate-500">2015</span>
          <input
            type="range"
            min={2015}
            max={2025}
            step={1}
            value={year}
            onChange={(e) => {
              setPlaying(false);
              setYear(Number(e.target.value));
            }}
            className="w-full accent-amber-500"
          />
          <span className="font-mono text-sm font-bold text-amber-500 tabular-nums">{year}</span>
        </div>

        {splitMode && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">Baseline Year:</span>
            <select
              value={compareYear}
              onChange={(e) => setCompareYear(Number(e.target.value))}
              className="px-2.5 py-1 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated font-mono"
            >
              {[2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Map Viewport(s) */}
      <div className={`grid gap-4 ${splitMode ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-2.5 space-y-2">
          <div className="flex items-center justify-between px-1 text-xs font-mono">
            <span className="font-semibold text-amber-500">
              {city.replace('_', ' ')} · {year} · {meta.label}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {packLoading ? (
                <span className="inline-flex items-center gap-1 text-amber-500">
                  <Loader2 className="w-3 h-3 animate-spin" /> Loading points...
                </span>
              ) : pack ? (
                `${pack.count.toLocaleString()} sampled points`
              ) : (
                'Unavailable'
              )}
            </span>
          </div>
          {packError && (
            <div className="px-3 py-2 rounded border border-red-500/40 bg-red-500/10 text-xs text-red-400 flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{packError}</span>
            </div>
          )}
          <LeafletPointCanvas
            city={city}
            pack={pack}
            layer={layer}
            theme={theme}
            onlyHotspots={onlyHotspots}
            onSelectPoint={setSelectedPoint}
          />
        </div>

        {splitMode && (
          <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-2.5 space-y-2">
            <div className="flex items-center justify-between px-1 text-xs font-mono">
              <span className="font-semibold text-sky-400">
                Comparison Baseline · {city.replace('_', ' ')} · {compareYear}
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {compareLoading ? (
                  <span className="inline-flex items-center gap-1 text-sky-400">
                    <Loader2 className="w-3 h-3 animate-spin" /> Loading...
                  </span>
                ) : comparePack ? (
                  `${comparePack.count.toLocaleString()} sampled points`
                ) : (
                  'Unavailable'
                )}
              </span>
            </div>
            {compareError && (
              <div className="px-3 py-2 rounded border border-red-500/40 bg-red-500/10 text-xs text-red-400 flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{compareError}</span>
              </div>
            )}
            <LeafletPointCanvas
              city={city}
              pack={comparePack}
              layer={layer}
              theme={theme}
              onlyHotspots={onlyHotspots}
              onSelectPoint={setSelectedPoint}
            />
          </div>
        )}
      </div>

      {/* Telemetry & Point Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-500">
            <Layers className="w-4 h-4" />
            <span>SELECTED CITY-YEAR TELEMETRY ({city.replace('_', ' ')} · {year})</span>
          </div>
          {packSummary ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 font-mono tabular-nums text-xs">
              <div>
                <div className="text-slate-500">Mean LST</div>
                <div className="text-lg font-bold text-amber-500">{packSummary.meanLst} °C</div>
              </div>
              <div>
                <div className="text-slate-500">Min / Max LST</div>
                <div className="text-sm font-semibold">{packSummary.minLst} – {packSummary.maxLst} °C</div>
              </div>
              <div>
                <div className="text-slate-500">Mean NDVI / NDBI</div>
                <div className="text-sm font-semibold text-emerald-500">{packSummary.meanNdvi} / {packSummary.meanNdbi}</div>
              </div>
              <div>
                <div className="text-slate-500">Water Share (NDWI&gt;0)</div>
                <div className="text-sm font-semibold text-sky-400">{packSummary.waterPct}%</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500">Loading city-year pack...</div>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
            Note: Points represent discrete 100 m Landsat 8 sample centroids inside the 15 km buffer, not interpolated continuous surface polygons.
          </p>
        </div>

        <div className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-2">
          <div className="text-xs font-mono text-sky-400">POINT INSPECTOR (CLICK ANY MAP DOT)</div>
          {selectedPoint ? (
            <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
              <div>Lat / Lon:</div>
              <div>{selectedPoint.lat}, {selectedPoint.lon}</div>
              <div>LST:</div>
              <div className="text-amber-500 font-bold">{selectedPoint.lst} °C</div>
              <div>NDVI / NDBI:</div>
              <div>{selectedPoint.ndvi} / {selectedPoint.ndbi}</div>
              <div>NDWI / Elev:</div>
              <div>{selectedPoint.ndwi} / {selectedPoint.elev} m</div>
              {selectedPoint.obs !== undefined && (
                <>
                  <div>Valid Obs:</div>
                  <div>{selectedPoint.obs} scenes</div>
                </>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any sampled point on the map to inspect its exact satellite measurements (`LST_C`, `NDVI`, `NDBI`, `NDWI`, `elevation_m`).
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
