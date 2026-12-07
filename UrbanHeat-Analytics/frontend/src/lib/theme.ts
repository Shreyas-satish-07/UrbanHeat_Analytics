import { useEffect, useState } from 'react';

export function useTheme() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('uh-theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
    localStorage.setItem('uh-theme', theme);
  }, [theme]);

  const toggle = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  return { theme, toggle };
}

export const THERMAL_COLORSCALE: [number, string][] = [
  [0.0, '#2563EB'],
  [0.25, '#38BDF8'],
  [0.5, '#FACC15'],
  [0.75, '#F97316'],
  [1.0, '#EF4444'],
];

export const VEGETATION_COLORSCALE: [number, string][] = [
  [0.0, '#78350F'],
  [0.35, '#D97706'],
  [0.65, '#4ADE80'],
  [1.0, '#15803D'],
];

export const WATER_COLORSCALE: [number, string][] = [
  [0.0, '#B45309'],
  [0.5, '#CBD5E1'],
  [0.75, '#38BDF8'],
  [1.0, '#1D4ED8'],
];

export const CITY_COLORS: Record<string, string> = {
  Bengaluru: '#F59E0B',
  Chennai: '#EF4444',
  Delhi: '#F97316',
  Dubai: '#DC2626',
  Hyderabad: '#FB923C',
  London: '#38BDF8',
  Mumbai: '#10B981',
  'New York': '#60A5FA',
  New_York: '#60A5FA',
  Singapore: '#22C55E',
  Tokyo: '#A78BFA',
};

export function interpolateThermalColor(value: number, min: number, max: number): string {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  if (t < 0.25) return '#2563EB';
  if (t < 0.45) return '#38BDF8';
  if (t < 0.65) return '#FACC15';
  if (t < 0.82) return '#F97316';
  return '#EF4444';
}

export function interpolateLayerColor(layer: string, value: number, min: number, max: number): string {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  if (layer === 'ndvi') {
    if (t < 0.25) return '#92400E';
    if (t < 0.45) return '#EAB308';
    if (t < 0.7) return '#4ADE80';
    return '#15803D';
  }
  if (layer === 'ndwi') {
    if (value > 0.2) return '#1D4ED8';
    if (value > 0.0) return '#38BDF8';
    if (t > 0.25) return '#94A3B8';
    return '#B45309';
  }
  if (layer === 'ndbi') {
    if (t < 0.3) return '#22C55E';
    if (t < 0.55) return '#94A3B8';
    if (t < 0.78) return '#F59E0B';
    return '#DC2626';
  }
  if (layer === 'elev') {
    if (t < 0.25) return '#0EA5E9';
    if (t < 0.5) return '#22C55E';
    if (t < 0.75) return '#EAB308';
    return '#A855F7';
  }
  return interpolateThermalColor(value, min, max);
}
