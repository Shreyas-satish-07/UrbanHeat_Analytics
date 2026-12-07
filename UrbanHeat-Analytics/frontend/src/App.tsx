import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { loadMlReport, loadSummaryBundle, loadValidationReport, type EngineMode } from './lib/api';
import { useTheme } from './lib/theme';
import { BengaluruDeepDivePage } from './pages/BengaluruDeepDivePage';
import { CityComparisonPage } from './pages/CityComparisonPage';
import { DataObservatoryPage } from './pages/DataObservatoryPage';
import { ExploreStudioPage } from './pages/ExploreStudioPage';
import { GlobalHeatAtlasPage } from './pages/GlobalHeatAtlasPage';
import { LandingPage } from './pages/LandingPage';
import { MlLabPage } from './pages/MlLabPage';
import { RelationshipsPage } from './pages/RelationshipsPage';
import { SyllabusPage } from './pages/SyllabusPage';
import { TimelinePage } from './pages/TimelinePage';

export function App() {
  const { theme, toggle } = useTheme();
  const [summary, setSummary] = useState<any>(null);
  const [validation, setValidation] = useState<any>(null);
  const [mlReport, setMlReport] = useState<any>(null);
  const [engineMode, setEngineMode] = useState<EngineMode>('static');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([loadSummaryBundle(), loadValidationReport(), loadMlReport()])
      .then(([sRes, vRes, mRes]) => {
        if (!active) return;
        setSummary(sRes.data);
        setValidation(vRes.data);
        setMlReport(mRes.data);
        setEngineMode(sRes.mode);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-daylight-bg dark:bg-orbital-bg text-slate-500 font-mono text-xs">
        Initializing UrbanHeat Telemetry Bundles...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-daylight-bg dark:bg-orbital-bg p-6">
        <div className="max-w-md p-5 rounded-md border border-red-500/40 bg-red-500/10 text-xs space-y-2">
          <div className="font-bold text-red-400">Failed to load analytics data</div>
          <div className="font-mono">{error}</div>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Layout theme={theme} onToggleTheme={toggle} engineMode={engineMode}>
        <Routes>
          <Route path="/" element={<LandingPage summary={summary} validation={validation} theme={theme} />} />
          <Route
            path="/data"
            element={<DataObservatoryPage summary={summary} validation={validation} theme={theme} engineMode={engineMode} />}
          />
          <Route path="/atlas" element={<GlobalHeatAtlasPage summary={summary} theme={theme} />} />
          <Route path="/explore" element={<ExploreStudioPage summary={summary} theme={theme} engineMode={engineMode} />} />
          <Route path="/cities" element={<CityComparisonPage summary={summary} theme={theme} />} />
          <Route path="/timeline" element={<TimelinePage summary={summary} theme={theme} />} />
          <Route path="/relationships" element={<RelationshipsPage summary={summary} theme={theme} />} />
          <Route
            path="/bengaluru"
            element={<BengaluruDeepDivePage summary={summary} validation={validation} theme={theme} />}
          />
          <Route path="/ml-lab" element={<MlLabPage mlReport={mlReport} theme={theme} engineMode={engineMode} />} />
          <Route path="/syllabus" element={<SyllabusPage />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
