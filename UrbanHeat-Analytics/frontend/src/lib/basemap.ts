import L from 'leaflet';

export type BasemapProvider = 'carto' | 'openstreetmap';

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const CARTO_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

const PLACEHOLDER_KEYS = new Set([
  '',
  'your_carto_api_key',
  'your_carto_api_key_here',
  'changeme',
]);

export function getCartoApiKey(): string | null {
  const raw = import.meta.env.VITE_CARTO_API_KEY;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || PLACEHOLDER_KEYS.has(trimmed.toLowerCase())) {
    return null;
  }
  return trimmed;
}

export function getBasemapConfig(
  theme: 'dark' | 'light',
  forceOsmFallback = false
): {
  provider: BasemapProvider;
  url: string;
  attribution: string;
  useDarkOsmFilter: boolean;
} {
  const apiKey = forceOsmFallback ? null : getCartoApiKey();
  if (apiKey) {
    const style = theme === 'dark' ? 'dark_all' : 'light_all';
    return {
      provider: 'carto',
      url: `https://{s}.basemaps.cartocdn.com/${style}/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(apiKey)}`,
      attribution: CARTO_ATTRIBUTION,
      useDarkOsmFilter: false,
    };
  }

  return {
    provider: 'openstreetmap',
    url: OSM_TILE_URL,
    attribution: OSM_ATTRIBUTION,
    useDarkOsmFilter: theme === 'dark',
  };
}

function clearTileLayers(map: L.Map) {
  map.eachLayer((layer) => {
    if (layer instanceof L.TileLayer) {
      map.removeLayer(layer);
    }
  });
}

/**
 * Attach CARTO dark/light basemap when VITE_CARTO_API_KEY is configured,
 * falling back automatically to OpenStreetMap when the key is missing
 * or when CARTO tile requests fail.
 */
export function attachBasemapLayer(
  map: L.Map,
  theme: 'dark' | 'light',
  onProviderChange?: (provider: BasemapProvider) => void
): L.TileLayer {
  clearTileLayers(map);

  const attachLayer = (forceFallback: boolean): L.TileLayer => {
    const cfg = getBasemapConfig(theme, forceFallback);
    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19,
      className: cfg.useDarkOsmFilter ? 'uh-osm-dark-tiles' : '',
    });

    if (cfg.provider === 'carto') {
      let fallbackTriggered = false;
      layer.on('tileerror', () => {
        if (fallbackTriggered) return;
        fallbackTriggered = true;
        clearTileLayers(map);
        attachLayer(true);
        onProviderChange?.('openstreetmap');
      });
    }

    layer.addTo(map);
    onProviderChange?.(cfg.provider);
    return layer;
  };

  return attachLayer(false);
}
