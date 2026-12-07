import { useEffect, useRef } from 'react';
import Plotly from 'plotly.js-dist-min';

interface PlotlyChartProps {
  data: Partial<Plotly.PlotData>[];
  layout?: Partial<Plotly.Layout>;
  config?: Partial<Plotly.Config>;
  height?: number;
  isDark?: boolean;
  className?: string;
}

export function PlotlyChart({
  data,
  layout = {},
  config = {},
  height = 360,
  isDark = true,
  className = '',
}: PlotlyChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const textColor = isDark ? '#CBD5E1' : '#334155';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.1)';
    const zeroColor = isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(15, 23, 42, 0.22)';

    const mergedLayout: Partial<Plotly.Layout> = {
      autosize: true,
      height,
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      font: {
        family: 'Inter, system-ui, sans-serif',
        color: textColor,
        size: 12,
      },
      margin: { t: 28, r: 18, b: 48, l: 54, ...layout.margin },
      xaxis: {
        gridcolor: gridColor,
        zerolinecolor: zeroColor,
        tickfont: { family: 'JetBrains Mono, monospace', size: 11 },
        ...layout.xaxis,
      },
      yaxis: {
        gridcolor: gridColor,
        zerolinecolor: zeroColor,
        tickfont: { family: 'JetBrains Mono, monospace', size: 11 },
        ...layout.yaxis,
      },
      legend: {
        bgcolor: 'transparent',
        font: { size: 11, color: textColor },
        ...layout.legend,
      },
      ...layout,
    };

    // Preserve explicit axis overrides inside layout after spread
    if (layout.xaxis) {
      mergedLayout.xaxis = {
        gridcolor: gridColor,
        zerolinecolor: zeroColor,
        tickfont: { family: 'JetBrains Mono, monospace', size: 11 },
        ...layout.xaxis,
      };
    }
    if (layout.yaxis) {
      mergedLayout.yaxis = {
        gridcolor: gridColor,
        zerolinecolor: zeroColor,
        tickfont: { family: 'JetBrains Mono, monospace', size: 11 },
        ...layout.yaxis,
      };
    }

    const mergedConfig: Partial<Plotly.Config> = {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
      ...config,
    };

    Plotly.react(el, data as Plotly.Data[], mergedLayout, mergedConfig);

    const handleResize = () => {
      if (el) Plotly.Plots.resize(el);
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [data, layout, config, height, isDark]);

  useEffect(() => {
    const el = containerRef.current;
    return () => {
      if (el) Plotly.purge(el);
    };
  }, []);

  return <div ref={containerRef} className={`w-full ${className}`} />;
}
