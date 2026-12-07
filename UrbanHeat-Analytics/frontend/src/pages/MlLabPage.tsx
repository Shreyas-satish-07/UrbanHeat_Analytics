import { useState } from 'react';
import { motion } from 'framer-motion';
import { BrainCircuit, Loader2, Play, Sliders, Sparkles } from 'lucide-react';
import { ChartCard } from '../components/ChartCard';
import { PlotlyChart } from '../components/PlotlyChart';
import { predictTemperature, runTrainingExperiment, type EngineMode } from '../lib/api';
import type { ModelEntry } from '../types/analytics';

interface MlLabPageProps {
  mlReport: any;
  theme: 'dark' | 'light';
  engineMode: EngineMode;
}

export function MlLabPage({ mlReport, theme, engineMode }: MlLabPageProps) {
  const isDark = theme === 'dark';

  const [protocol, setProtocol] = useState<'location_grouped' | 'temporal_holdout' | 'random_split'>('location_grouped');
  const [diagModel, setDiagModel] = useState<'random_forest' | 'decision_tree' | 'linear_regression'>('random_forest');

  // Predictor state
  const [predModel, setPredModel] = useState<'random_forest' | 'decision_tree' | 'linear_regression'>('random_forest');
  const [ndvi, setNdvi] = useState(0.28);
  const [ndbi, setNdbi] = useState(0.05);
  const [ndwi, setNdwi] = useState(-0.32);
  const [elev, setElev] = useState(300);
  const [predLoading, setPredLoading] = useState(false);
  const [predResult, setPredResult] = useState<any>(null);
  const [predError, setPredError] = useState<string | null>(null);

  // Live training experiment state
  const [expModel, setExpModel] = useState<'linear_regression' | 'decision_tree' | 'random_forest'>('decision_tree');
  const [expFeatures, setExpFeatures] = useState<string[]>(['NDVI', 'NDBI', 'NDWI', 'elevation_m']);
  const [expSplit, setExpSplit] = useState<'location_grouped' | 'temporal_holdout' | 'random'>('location_grouped');
  const [expSurface, setExpSurface] = useState<'all' | 'land_only'>('all');
  const [expSample, setExpSample] = useState(25000);
  const [expDepth, setExpDepth] = useState(8);
  const [expTrees, setExpTrees] = useState(40);
  const [expLoading, setExpLoading] = useState(false);
  const [expResult, setExpResult] = useState<any>(null);
  const [expError, setExpError] = useState<string | null>(null);

  const protoObj = mlReport?.protocols?.[protocol];
  const models: ModelEntry[] = protoObj?.models ?? [];
  const diagnostics = mlReport?.protocols?.location_grouped?.diagnostics?.[diagModel];
  const activeModelObj = models.find((m) => m.model_key === diagModel) ?? models[0];
  const kmeans = mlReport?.kmeans_clustering;

  const rfModel = models.find((m) => m.model_key === 'random_forest');
  const lrModel = models.find((m) => m.model_key === 'linear_regression');

  const handlePredict = async () => {
    setPredLoading(true);
    setPredError(null);
    setPredResult(null);
    try {
      const res = await predictTemperature({
        model_key: predModel,
        NDVI: ndvi,
        NDBI: ndbi,
        NDWI: ndwi,
        elevation_m: elev,
      });
      setPredResult(res);
    } catch (e: any) {
      setPredError(e.message);
    } finally {
      setPredLoading(false);
    }
  };

  const toggleFeature = (feat: string) => {
    setExpFeatures((prev) =>
      prev.includes(feat) ? (prev.length > 1 ? prev.filter((f) => f !== feat) : prev) : [...prev, feat]
    );
  };

  const handleTrainExperiment = async () => {
    setExpLoading(true);
    setExpError(null);
    try {
      const res = await runTrainingExperiment({
        model_key: expModel,
        features: expFeatures,
        split_strategy: expSplit,
        surface_filter: expSurface,
        sample_size: expSample,
        max_depth: expDepth,
        n_estimators: expTrees,
      });
      setExpResult(res);
    } catch (e: any) {
      setExpError(e.message);
    } finally {
      setExpLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Machine Learning &amp; Prediction Laboratory</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Comparing Multiple Linear Regression, Decision Tree, and Random Forest using leakage-safe spatial and temporal splits.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-1 gap-1 text-xs">
          {[
            ['location_grouped', 'Location-Grouped Split (Primary)'],
            ['temporal_holdout', 'Later-Year Test (2024–2025)'],
            ['random_split', 'Random Split (Leaky Comparison)'],
          ].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setProtocol(k as any)}
              className={`px-3 py-1.5 rounded font-medium ${
                protocol === k ? 'bg-amber-500 text-slate-950 font-semibold' : ''
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Model Comparison Table */}
      <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-daylight-border dark:border-orbital-border flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold">{protoObj?.protocol}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Train rows: {protoObj?.train_rows?.toLocaleString()} · Test rows: {protoObj?.test_rows?.toLocaleString()} · Features: NDVI, NDBI, NDWI, elevation_m (valid_observations excluded as sampling artifact)
            </p>
          </div>
          <span className="px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 text-xs font-mono">
            Best Model: {mlReport?.best_model_name}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left font-mono tabular-nums">
            <thead className="bg-slate-50 dark:bg-orbital-elevated text-slate-500 dark:text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-2.5">Model</th>
                <th className="px-4 py-2.5 text-right">Train R²</th>
                <th className="px-4 py-2.5 text-right">Test R²</th>
                <th className="px-4 py-2.5 text-right">Test RMSE (°C)</th>
                <th className="px-4 py-2.5 text-right">Test MAE (°C)</th>
                <th className="px-4 py-2.5 text-right">Test MSE</th>
                <th className="px-4 py-2.5 text-right">Train Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-daylight-border dark:divide-orbital-border">
              {models.map((m) => (
                <tr key={m.model_key} className="hover:bg-slate-50/70 dark:hover:bg-orbital-elevated/40">
                  <td className="px-4 py-2.5 font-sans font-semibold">{m.model_name}</td>
                  <td className="px-4 py-2.5 text-right">{m.train_metrics.r2.toFixed(4)}</td>
                  <td className="px-4 py-2.5 text-right text-amber-500 font-bold">{m.test_metrics.r2.toFixed(4)}</td>
                  <td className="px-4 py-2.5 text-right">{m.test_metrics.rmse.toFixed(3)}</td>
                  <td className="px-4 py-2.5 text-right">{m.test_metrics.mae.toFixed(3)}</td>
                  <td className="px-4 py-2.5 text-right">{m.test_metrics.mse.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right">{m.train_time_sec}s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Diagnostics Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold">Held-Out Test Diagnostics (Location-Grouped Split)</h2>
        <div className="inline-flex rounded border border-daylight-border dark:border-orbital-border overflow-hidden text-xs">
          {[
            ['random_forest', 'Random Forest'],
            ['decision_tree', 'Decision Tree'],
            ['linear_regression', 'Linear Regression'],
          ].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setDiagModel(k as any)}
              className={`px-3 py-1.5 ${diagModel === k ? 'bg-amber-500 text-slate-950 font-semibold' : ''}`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {diagnostics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartCard
            title={`Actual vs Predicted LST_C (${activeModelObj?.model_name})`}
            subtitle="1,500 sampled unseen-location test predictions vs 1:1 ideal diagonal"
            badge="Regression Fit (Sampled)"
            guide={{
              represents: 'True satellite LST_C plotted against predicted LST_C on 1,500 sampled locations never seen during training.',
              whySelected: 'Shows how closely predictions follow the y = x reference line and where under/over-prediction occurs.',
              variables: 'Actual LST_C (X) vs Predicted LST_C (Y)',
              howToInterpret: 'Points tighter around the dashed diagonal mean lower RMSE and higher R².',
              finding: rfModel && lrModel
                ? `Under ${protoObj?.protocol ?? 'held-out evaluation'}, Random Forest achieves R² = ${rfModel.test_metrics.r2.toFixed(3)} vs Linear Regression R² = ${lrModel.test_metrics.r2.toFixed(3)}.`
                : 'Non-linear tree ensembles outperform linear regression on mixed land/water/elevation surfaces.',
              syllabusConcept: 'Supervised Regression Evaluation',
            }}
          >
            <PlotlyChart
              isDark={isDark}
              height={320}
              data={[
                {
                  type: 'scattergl',
                  mode: 'markers',
                  name: 'Test Predictions',
                  x: diagnostics.actual_vs_predicted_sample.actual,
                  y: diagnostics.actual_vs_predicted_sample.predicted,
                  text: diagnostics.actual_vs_predicted_sample.city,
                  marker: { color: '#F59E0B', size: 5, opacity: 0.55 },
                },
                {
                  type: 'scatter',
                  mode: 'lines',
                  name: 'Ideal (y = x)',
                  x: [10, 55],
                  y: [10, 55],
                  line: { color: '#38BDF8', dash: 'dash', width: 2 },
                },
              ]}
              layout={{
                xaxis: { title: 'Actual LST_C (°C)' },
                yaxis: { title: 'Predicted LST_C (°C)' },
                legend: { orientation: 'h', y: 1.12 },
              }}
            />
          </ChartCard>

          <ChartCard
            title={`Feature Importance & Prediction Residuals (${activeModelObj?.model_name})`}
            subtitle={`Residual Mean = ${diagnostics.residual_histogram.mean_residual} °C, SD = ${diagnostics.residual_histogram.std_residual} °C`}
            badge="Explainability"
            guide={{
              represents: 'Relative contribution of NDVI, NDBI, NDWI, and elevation_m inside the fitted model.',
              whySelected: 'Makes the model transparent for viva explanation instead of treating ML as a black box.',
              variables: 'Input Features vs Normalized Importance',
              howToInterpret: 'Longer bars indicate stronger predictive split importance or standardized coefficient magnitude.',
              finding: 'NDWI and elevation_m carry high importance because they separate cool water bodies and plateau cities (Bengaluru/Hyderabad) from sea-level cities.',
              syllabusConcept: 'Feature Importance & Error Distribution',
            }}
          >
            <PlotlyChart
              isDark={isDark}
              height={320}
              data={[
                {
                  type: 'bar',
                  orientation: 'h',
                  x: (activeModelObj?.feature_importance ?? []).map((f) => f.importance),
                  y: (activeModelObj?.feature_importance ?? []).map((f) => f.feature),
                  marker: { color: ['#22C55E', '#F97316', '#38BDF8', '#A78BFA'] },
                },
              ]}
              layout={{
                xaxis: { title: 'Normalized Feature Importance' },
                yaxis: { automargin: true },
              }}
            />
          </ChartCard>
        </div>
      )}

      {/* Interactive Temperature Predictor + Live Training Experiment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* What-If Predictor */}
        <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-500" />
              <h2 className="font-display text-base font-semibold">Interactive Temperature Estimator</h2>
            </div>
            <select
              value={predModel}
              onChange={(e) => setPredModel(e.target.value as any)}
              className="px-2.5 py-1 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated text-xs"
            >
              <option value="random_forest">Random Forest (Saved Model)</option>
              <option value="decision_tree">Decision Tree (Saved Model)</option>
              <option value="linear_regression">Multiple Linear Regression</option>
            </select>
          </div>

          <div className="space-y-3 text-xs font-mono">
            {[
              ['NDVI (Vegetation)', ndvi, setNdvi, -0.6, 0.85, 0.02],
              ['NDBI (Built-Up)', ndbi, setNdbi, -0.5, 0.5, 0.02],
              ['NDWI (Water)', ndwi, setNdwi, -0.75, 0.85, 0.02],
              ['Elevation (m)', elev, setElev, 0, 950, 10],
            ].map(([label, val, setter, min, max, step]: any) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between">
                  <span>{label}</span>
                  <span className="text-amber-500 font-semibold">{val}</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={val}
                  onChange={(e) => setter(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={predLoading}
            onClick={handlePredict}
            className="w-full py-2 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {predLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BrainCircuit className="w-4 h-4" />}
            <span>{predLoading ? 'Running Model Inference...' : 'Predict LST_C Using Trained Model'}</span>
          </button>

          {predError && (
            <div className="p-3 rounded border border-sky-500/30 bg-sky-500/10 text-xs text-sky-300">
              {predError} Start the backend with <code className="font-mono">uvicorn backend.app.main:app</code> for live joblib model inference.
            </div>
          )}

          {predResult && (
            <div className="p-3.5 rounded border border-emerald-500/30 bg-emerald-500/10 space-y-1.5 text-xs">
              <div className="flex items-baseline justify-between">
                <span className="text-slate-600 dark:text-slate-300">Estimated Land Surface Temp:</span>
                <span className="text-2xl font-bold font-mono text-amber-500">{predResult.predicted_lst_c} °C</span>
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                Model: {predResult.model_name} (Test RMSE: {predResult.model_test_rmse} °C · Δ vs Global Mean: {predResult.delta_vs_global_mean > 0 ? '+' : ''}{predResult.delta_vs_global_mean} °C)
              </div>
              {predResult.warnings?.length > 0 && (
                <ul className="list-disc pl-4 text-amber-500 text-[11px] pt-1">
                  {predResult.warnings.map((w: string, i: number) => <li key={i}>{w}</li>)}
                </ul>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">{predResult.note}</p>
            </div>
          )}
        </section>

        {/* Interactive Training Experiment */}
        <section className="rounded-md border border-daylight-border dark:border-orbital-border bg-daylight-surface dark:bg-orbital-surface p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-400" />
            <h2 className="font-display text-base font-semibold">Live Model Training Experiment</h2>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Algorithm</label>
              <select
                value={expModel}
                onChange={(e) => setExpModel(e.target.value as any)}
                className="w-full px-2.5 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
              >
                <option value="linear_regression">Multiple Linear Regression</option>
                <option value="decision_tree">Decision Tree Regression</option>
                <option value="random_forest">Random Forest Regression</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Evaluation Split</label>
              <select
                value={expSplit}
                onChange={(e) => setExpSplit(e.target.value as any)}
                className="w-full px-2.5 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
              >
                <option value="location_grouped">Location-Grouped (No Leakage)</option>
                <option value="temporal_holdout">Later-Year Holdout (2024–25)</option>
                <option value="random">Random 80/20 Split</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Surface Scope</label>
              <select
                value={expSurface}
                onChange={(e) => setExpSurface(e.target.value as any)}
                className="w-full px-2.5 py-1.5 rounded border border-daylight-border dark:border-orbital-border bg-daylight-bg dark:bg-orbital-elevated"
              >
                <option value="all">All Pixels</option>
                <option value="land_only">Land Only (NDWI &le; 0)</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Sample Size: {expSample.toLocaleString()}</label>
              <input
                type="range"
                min={5000}
                max={50000}
                step={5000}
                value={expSample}
                onChange={(e) => setExpSample(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>
          </div>

          {expModel !== 'linear_regression' && (
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div>
                <label className="block text-slate-500 mb-1">max_depth: {expDepth}</label>
                <input
                  type="range"
                  min={2}
                  max={16}
                  value={expDepth}
                  onChange={(e) => setExpDepth(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
              {expModel === 'random_forest' && (
                <div>
                  <label className="block text-slate-500 mb-1">n_estimators: {expTrees}</label>
                  <input
                    type="range"
                    min={10}
                    max={80}
                    step={10}
                    value={expTrees}
                    onChange={(e) => setExpTrees(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2 text-xs">
            {['NDVI', 'NDBI', 'NDWI', 'elevation_m'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => toggleFeature(f)}
                className={`px-2.5 py-1 rounded font-mono border ${
                  expFeatures.includes(f)
                    ? 'bg-sky-500/15 text-sky-400 border-sky-500/40'
                    : 'border-daylight-border dark:border-orbital-border text-slate-500'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={expLoading}
            onClick={handleTrainExperiment}
            className="w-full py-2 rounded bg-sky-500 hover:bg-sky-600 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{expLoading ? 'Training Real Scikit-Learn Pipeline...' : 'Run Live Training Experiment'}</span>
          </button>

          {expError && (
            <div className="p-3 rounded border border-sky-500/30 bg-sky-500/10 text-xs text-sky-300">
              {expError} ({engineMode === 'static' ? 'Currently in Static Mode' : ''})
            </div>
          )}

          {expResult && (
            <div className="p-3.5 rounded border border-daylight-border dark:border-orbital-border bg-slate-50 dark:bg-orbital-elevated space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span>Train Time: <strong>{expResult.train_time_sec}s</strong></span>
                <span>Rows: {expResult.train_rows.toLocaleString()} / {expResult.test_rows.toLocaleString()}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>Train R²: <strong>{expResult.train_metrics.r2}</strong> (RMSE {expResult.train_metrics.rmse})</div>
                <div className="text-amber-500">Test R²: <strong>{expResult.test_metrics.r2}</strong> (RMSE {expResult.test_metrics.rmse})</div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Optional K-Means Thermal Profiling Enhancement */}
      {kmeans && (
        <ChartCard
          title="Optional Enhancement: K-Means Thermal & Land-Cover Profiles (K = 4)"
          subtitle={`Unsupervised clustering on standardized [LST_C, NDVI, NDBI, NDWI, elevation_m] (n = ${kmeans.sample_size.toLocaleString()} sample)`}
          badge="Unsupervised K-Means"
          guide={{
            represents: 'Four natural surface profiles discovered by K-Means without using city labels, alongside the K=2..6 Elbow curve.',
            whySelected: 'Easy-to-explain unsupervised check verifying that water, vegetated highlands, mixed urban, and hot arid zones cluster cleanly.',
            variables: 'Standardized LST_C, NDVI, NDBI, NDWI, elevation_m',
            howToInterpret: 'Compare mean LST, NDVI, NDBI, and NDWI across the four sorted thermal clusters.',
            finding: 'K-Means cleanly separates cool water bodies from vegetated highlands and hot dense/arid zones.',
            syllabusConcept: 'Standardization + K-Means Elbow & Profiling',
          }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5">
              <PlotlyChart
                isDark={isDark}
                height={250}
                data={[
                  {
                    type: 'scatter',
                    mode: 'lines+markers',
                    x: kmeans.elbow_curve.map((e: any) => e.k),
                    y: kmeans.elbow_curve.map((e: any) => e.inertia),
                    line: { color: '#38BDF8', width: 2.5 },
                    marker: { size: 8, color: '#F59E0B' },
                  },
                ]}
                layout={{
                  xaxis: { title: 'Number of Clusters (K)', dtick: 1 },
                  yaxis: { title: 'Inertia (WCSS)' },
                }}
              />
            </div>
            <div className="lg:col-span-7 overflow-x-auto">
              <table className="w-full text-xs text-left font-mono tabular-nums">
                <thead className="bg-slate-50 dark:bg-orbital-elevated text-slate-500 uppercase text-[11px]">
                  <tr>
                    <th className="px-3 py-2">Cluster Profile</th>
                    <th className="px-3 py-2 text-right">Share</th>
                    <th className="px-3 py-2 text-right">LST</th>
                    <th className="px-3 py-2 text-right">NDVI</th>
                    <th className="px-3 py-2 text-right">NDBI</th>
                    <th className="px-3 py-2 text-right">NDWI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-daylight-border dark:divide-orbital-border">
                  {kmeans.cluster_profiles.map((p: any) => (
                    <tr key={p.cluster_id}>
                      <td className="px-3 py-2 font-sans font-medium">{p.profile_name}</td>
                      <td className="px-3 py-2 text-right">{p.share_pct}%</td>
                      <td className="px-3 py-2 text-right text-amber-500">{p.lst_mean} °C</td>
                      <td className="px-3 py-2 text-right text-emerald-500">{p.ndvi_mean}</td>
                      <td className="px-3 py-2 text-right">{p.ndbi_mean}</td>
                      <td className="px-3 py-2 text-right text-sky-400">{p.ndwi_mean}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </ChartCard>
      )}
    </motion.div>
  );
}
