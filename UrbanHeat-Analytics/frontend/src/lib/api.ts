import type { SpatialPack } from '../types/analytics';

export type EngineMode = 'live' | 'static';

async function fetchJsonWithFallback<T>(apiUrl: string, staticUrl: string): Promise<{ data: T; mode: EngineMode }> {
  try {
    const res = await fetch(apiUrl);
    if (res.ok) {
      const data = (await res.json()) as T;
      return { data, mode: 'live' };
    }
  } catch {
    // Fall back to precomputed static snapshot
  }
  const fallback = await fetch(staticUrl);
  if (!fallback.ok) {
    throw new Error(`Failed to fetch ${apiUrl} and fallback ${staticUrl}`);
  }
  const data = (await fallback.json()) as T;
  return { data, mode: 'static' };
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const res = await fetch('/api/health');
    return res.ok;
  } catch {
    return false;
  }
}

export async function loadSummaryBundle() {
  return fetchJsonWithFallback<any>('/api/analytics/summary', '/data/summary_bundle.json');
}

export async function loadValidationReport() {
  return fetchJsonWithFallback<any>('/api/analytics/validation', '/data/validation_report.json');
}

export async function loadMlReport() {
  return fetchJsonWithFallback<any>('/api/ml/report', '/data/ml_report.json');
}

export async function loadSpatialPack(city: string, year: number): Promise<SpatialPack> {
  const { data } = await fetchJsonWithFallback<SpatialPack>(
    `/api/spatial/${city}/${year}`,
    `/data/spatial/${city}_${year}.json`
  );
  return data;
}

export async function fetchPaginatedRecords(params: Record<string, string | number>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== '' && v !== null && v !== undefined) qs.set(k, String(v));
  });
  const res = await fetch(`/api/data/records?${qs.toString()}`);
  if (!res.ok) throw new Error('Paginated query requires the live FastAPI backend.');
  return res.json();
}

export async function fetchExploreDistribution(params: Record<string, string | number>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => qs.set(k, String(v)));
  const res = await fetch(`/api/explore/distribution?${qs.toString()}`);
  if (!res.ok) throw new Error('Custom distribution filtering requires the live FastAPI backend.');
  return res.json();
}

export async function predictTemperature(payload: {
  model_key: string;
  NDVI: number;
  NDBI: number;
  NDWI: number;
  elevation_m: number;
}) {
  const res = await fetch('/api/ml/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Live model prediction requires the FastAPI backend.');
  return res.json();
}

export async function runTrainingExperiment(payload: {
  model_key: string;
  features: string[];
  split_strategy: string;
  surface_filter: string;
  sample_size: number;
  max_depth: number;
  n_estimators: number;
}) {
  const res = await fetch('/api/ml/train-experiment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Live model training requires the FastAPI backend.');
  return res.json();
}
