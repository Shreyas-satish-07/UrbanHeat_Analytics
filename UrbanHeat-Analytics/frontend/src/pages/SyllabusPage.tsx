import { useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpenCheck, ChevronDown, ChevronUp, Code2 } from 'lucide-react';

const SYLLABUS_MATRIX = [
  {
    unit: 'Unit 1 — Introduction to EDA',
    topics: 'Steps in EDA; Numerical (Discrete/Continuous) & Categorical data; Nominal, Ordinal, Interval, Ratio scales; EDA vs Classical vs Bayesian; Software tools',
    module: 'Observatory & Data Observatory (/data)',
    implementation: 'Variable Dictionary classifying all 12 columns + Python/Pandas/SciPy/Plotly/Leaflet toolchain.',
  },
  {
    unit: 'Unit 2 — Transformation Techniques',
    topics: 'Deduplication; replacing invalid values; type casting; Equal-width & Equal-frequency binning; missing data & Mean/Median imputation; IQR/Z-score outliers; MLE',
    module: 'Data Observatory (/data)',
    implementation: 'Removed 233 Bengaluru coordinate duplicates, stripped .geo/system:index, pd.cut/pd.qcut Binning Lab, Normal MLE curve fit, and isolated Imputation Sandbox.',
  },
  {
    unit: 'Unit 3 — Descriptive Statistics & TSA',
    topics: 'Mean, median, mode, range, variance, std, quartiles, IQR, skewness, kurtosis; groupby(), aggregation, pivot_table, crosstab; Pearson & Spearman; Corr != Causation; Uni/Bi/Multivariate; TSA indexing, grouping, resampling',
    module: 'Statistics Studio (/explore), City Comparison (/cities), Heat Through Time (/timeline)',
    implementation: 'City×Year pivot table, City×Heat Tier crosstab, Before/After NDWI correlations, 3-yr rolling averages, YoY deltas, and 3-period resampling.',
  },
  {
    unit: 'Unit 4 — Visualizing Data',
    topics: 'Mapping aesthetics, scales, coordinates; Bar, Grouped/Stacked bar, Histogram, KDE, Box, Violin, ECDF, Q-Q, Scatter, Bubble, Pair plot, Heatmap, Line, Area, Donut, Error bar, 2D density, Parallel coordinates, Geo maps',
    module: 'Atlas (/atlas), Studio (/explore), Cities (/cities), Timeline (/timeline), Drivers (/relationships)',
    implementation: 'All interactive Plotly & Leaflet Canvas visualizations with physical units, 6-part student explanations, and semantic thermal ramps.',
  },
  {
    unit: 'Unit 5 — Pandas & Data Wrangling',
    topics: 'NumPy vectorized arrays; Series/DataFrames; CSV & Parquet formats; describe(), isnull(), fillna(), cut(), astype(), str manipulation; MultiIndex, concat, merge, melt, pivot_table; GEE API script',
    module: 'backend/pipeline/data_engineering.py & Data Observatory (/data)',
    implementation: 'pd.concat() across 10 city CSVs, string cleanup on New_York, ZSTD Parquet persistence, FastAPI REST endpoints, and GEE Landsat 8 extraction script.',
  },
];

const VIVA_QA = [
  {
    q: 'Why does Mumbai or Chennai show a positive correlation between NDVI and temperature when all pixels are pooled?',
    a: 'About 38% of Mumbai’s 15 km study circle and 41% of Chennai’s circle is coastal ocean/bay water. Water has negative NDVI and cool surface temperatures. Mixing cool water with warm land makes NDVI and LST appear positively correlated. Filtering approximate water pixels (NDWI <= 0) reveals the true negative cooling relationship (-0.644 in Mumbai, -0.374 in Chennai).',
  },
  {
    q: 'Why did you NOT delete statistical outliers identified by the IQR or Z-score rules?',
    a: 'Because those statistical flags are genuine physical values. For example, Bengaluru sits at ~892 m elevation while coastal cities sit near 0 m, flagging 80,546 elevation "outliers". Deleting them would erase real geography.',
  },
  {
    q: 'Why did you use a Location-Grouped split instead of only a random 80/20 split in Machine Learning?',
    a: 'The global dataset tracks the same 49,698 coordinates across up to 11 years. A standard random split puts the same coordinate in both training and testing (for different years), causing spatial leakage and artificially inflated R². Location-Grouped splitting tests the model on completely unseen locations.',
  },
  {
    q: 'Can we say Dubai has a stronger Urban Heat Island (UHI) than London because its mean LST is 41.37 °C vs 24.76 °C?',
    a: 'No. Absolute Land Surface Temperature reflects regional desert vs temperate climate and solar radiation. Measuring UHI intensity requires comparing urban surface temperature against a local rural baseline outside each city.',
  },
  {
    q: 'Why did you keep the 2015, 2020, and 2025 Bengaluru files separate from the global dataset?',
    a: 'Validation showed they span a ~25 km radius around Bengaluru (with 0 shared coordinates against the 15 km global Bengaluru file), lack valid_observations, and originally contained 233 duplicate coordinates.',
  },
];

export function SyllabusPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div>
        <h1 className="font-display text-2xl font-bold">DEV Syllabus Coverage &amp; Viva Reference</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Complete mapping of Units 1–5, statistical formulas, EDA vs Classical vs Bayesian comparison, and viva preparation notes.
        </p>
      </div>

      {/* Syllabus Coverage Matrix */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-daylight-border dark:border-orbital-border flex items-center gap-2">
          <BookOpenCheck className="w-4 h-4 text-amber-500" />
          <h2 className="font-display text-base font-semibold">DEV Syllabus Coverage Matrix (Units 1–5)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-orbital-elevated text-slate-500 dark:text-slate-400 font-mono uppercase text-[11px]">
              <tr>
                <th className="px-4 py-2.5">Unit</th>
                <th className="px-4 py-2.5">Syllabus Topics</th>
                <th className="px-4 py-2.5">Application Module</th>
                <th className="px-4 py-2.5">Implementation Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-daylight-border dark:divide-orbital-border">
              {SYLLABUS_MATRIX.map((row) => (
                <tr key={row.unit}>
                  <td className="px-4 py-3 font-semibold text-amber-500 whitespace-nowrap">{row.unit}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{row.topics}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-sky-400">{row.module}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{row.implementation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Unit 1: EDA vs Classical vs Bayesian */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-3">
        <h2 className="font-display text-base font-semibold">Unit 1: EDA vs Classical vs Bayesian Analysis</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded bg-slate-50 dark:bg-orbital-elevated border border-daylight-border dark:border-orbital-border space-y-1">
            <div className="font-semibold text-amber-500">Exploratory Data Analysis (EDA)</div>
            <p className="text-slate-600 dark:text-slate-300">
              Lets the data suggest patterns and anomalies first using plots (histograms, boxplots, scatter plots) before imposing rigid model assumptions. Revealed our NDWI coastal water confounder!
            </p>
          </div>
          <div className="p-3 rounded bg-slate-50 dark:bg-orbital-elevated border border-daylight-border dark:border-orbital-border space-y-1">
            <div className="font-semibold text-sky-400">Classical (Frequentist) Analysis</div>
            <p className="text-slate-600 dark:text-slate-300">
              Assumes a fixed model first (e.g., Linear Regression or Normal MLE parameters μ̂, σ̂) and computes point estimates, standard errors, and R² directly from observed samples.
            </p>
          </div>
          <div className="p-3 rounded bg-slate-50 dark:bg-orbital-elevated border border-daylight-border dark:border-orbital-border space-y-1">
            <div className="font-semibold text-emerald-500">Bayesian Analysis (Conceptual)</div>
            <p className="text-slate-600 dark:text-slate-300">
              Combines prior domain beliefs (e.g., expecting vegetation to cool land) with observed likelihood to produce posterior probability distributions over parameters.
            </p>
          </div>
        </div>
      </section>

      {/* Key Formulas Reference */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-sky-400" />
          <h2 className="font-display text-base font-semibold">Essential Formulas Used (Undergraduate Reference)</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs font-mono">
          <div className="p-3 rounded bg-slate-50 dark:bg-orbital-elevated border border-daylight-border dark:border-orbital-border">
            <div className="font-sans font-semibold mb-1">NDVI / NDBI / NDWI</div>
            <div>NDVI = (NIR - Red) / (NIR + Red)</div>
            <div>NDBI = (SWIR - NIR) / (SWIR + NIR)</div>
            <div>NDWI = (Green - NIR) / (Green + NIR)</div>
          </div>
          <div className="p-3 rounded bg-slate-50 dark:bg-orbital-elevated border border-daylight-border dark:border-orbital-border">
            <div className="font-sans font-semibold mb-1">IQR Outlier Rule &amp; Z-Score</div>
            <div>IQR = Q3 - Q1</div>
            <div>Outlier if x &lt; Q1 - 1.5·IQR or x &gt; Q3 + 1.5·IQR</div>
            <div>Z = (x - μ) / σ</div>
          </div>
          <div className="p-3 rounded bg-slate-50 dark:bg-orbital-elevated border border-daylight-border dark:border-orbital-border">
            <div className="font-sans font-semibold mb-1">Normal MLE &amp; Regression Metrics</div>
            <div>μ̂ = (1/n) Σ xᵢ ; σ̂² = (1/n) Σ (xᵢ - μ̂)²</div>
            <div>RMSE = √[(1/n) Σ (yᵢ - ŷᵢ)²]</div>
            <div>R² = 1 - Σ(yᵢ - ŷᵢ)² / Σ(yᵢ - ȳ)²</div>
          </div>
        </div>
      </section>

      {/* Viva Q&A Accordion */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-daylight-border dark:border-orbital-border">
          <h2 className="font-display text-base font-semibold">Classroom Presentation &amp; Viva Q&amp;A</h2>
        </div>
        <div className="divide-y divide-daylight-border dark:divide-orbital-border">
          {VIVA_QA.map((item, idx) => {
            const open = openIdx === idx;
            return (
              <div key={idx}>
                <button
                  type="button"
                  onClick={() => setOpenIdx(open ? null : idx)}
                  className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-orbital-elevated/50 text-xs sm:text-sm font-medium"
                >
                  <span>{item.q}</span>
                  {open ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
                </button>
                {open && (
                  <div className="px-4 pb-3.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </motion.div>
  );
}
