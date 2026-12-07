# UrbanHeat Analytics

**Spatio-Temporal Analysis and Machine Learning of Urban Surface Heat Across Indian and Global Cities (2015–2025)**

- **Primary SDG:** SDG 11 — Sustainable Cities and Communities
- **Supporting SDGs:** SDG 13 — Climate Action · SDG 15 — Life on Land
- **Domain:** Data Exploration and Visualization (DEV) AAT Project

---

## Key Highlights

- **537,714 Global Observations** across 10 cities (`Bengaluru`, `Chennai`, `Delhi`, `Dubai`, `Hyderabad`, `London`, `Mumbai`, `New York`, `Singapore`, `Tokyo`) and 11 years (`2015–2025`), extracted consistently from USGS Landsat 8 Collection 2 Level 2 and NASA SRTM.
- **Separate 25 km Bengaluru Case Study** (`55,000` raw → `54,767` deduplicated observations across `2015`, `2020`, `2025`) with `14,949` matched locations.
- **Water-Filtering Confounder Discovery:** Demonstrates with simple scatter plots and Pearson/Spearman correlations how approximate coastal water filtering (`NDWI <= 0`) reverses apparent positive `NDVI–LST` correlations in coastal cities (`Mumbai`: `+0.610` → `-0.644`).
- **Leakage-Safe Machine Learning:** Compares Multiple Linear Regression, Decision Tree, and Random Forest (`LST_C` target) under **Location-Grouped** (`Test R² = 0.526`, `RMSE = 4.90 °C`) and **Later-Year Temporal** splits, plus an interactive Prediction & Live Training Lab.
- **Complete DEV Syllabus Coverage (Units 1–5):** Dedicated Observatory, Binning & MLE Lab, Isolated Imputation Sandbox, 20+ interactive Plotly & Leaflet Canvas visualizations, and a Viva Guide.

---

## Project Structure

```text
UrbanHeat-Analytics/
├── data/                    # Original untouched CSV datasets (global + bengaluru)
├── reference/               # DEV syllabus, proposal & benchmark reference
├── script/                  # Google Earth Engine extraction script (script.txt)
├── data_processed/          # Generated Parquet, JSON analytics, spatial packs & joblib models
├── backend/
│   ├── pipeline/            # Phase 2–4 reproducible Python scripts
│   ├── app/                 # FastAPI REST API (main.py)
│   └── requirements.txt
├── frontend/                # React + TypeScript + Vite + Tailwind + Plotly + Leaflet UI
├── tests/                   # Automated pytest validation & API tests
└── docs/                    # Classroom & Viva guide
```

---

## Quick Windows Setup & Run Guide

### 1. Prerequisites & Exact Windows Setup

- **Python:** `3.15` (64-bit) — or any Python `3.11+` if re-training models locally.
- **Node.js:** `v24.20.0` (or `v20+` LTS).
- **Exact ML Model Compatibility Versions:** The saved `.joblib` models in `data_processed/models/` were serialized with:
  - `scikit-learn==1.9.1`
  - `joblib==1.6.0`
  - `numpy==2.5.5`
  - `scipy==1.18.1`
  - `pandas==3.1.2`
  - `pyarrow==26.0.1`
  - `fastapi==0.165.2` / `uvicorn==0.55.0`

Install exact pinned versions on another Windows laptop using `backend\requirements-lock.txt` (or use `backend\requirements.txt` and re-run `python -m backend.pipeline.ml_training` if installing on a different Python version):

```powershell
cd D:\projects\dev\UrbanHeat-Analytics
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements-lock.txt

# Optional: Re-run Phase 2–4 pipelines from raw CSVs (required only if rebuilding data/models)
python -m backend.pipeline.data_engineering
python -m backend.pipeline.analytics_engine
python -m backend.pipeline.ml_training
```

> **PowerShell Tip on Windows:** If `npm` is blocked by Windows Execution Policy (`npm.ps1 cannot be loaded`), run `npm.cmd` (for example, `npm.cmd install` and `npm.cmd run dev`).

### 2. Start the FastAPI backend
```powershell
uvicorn backend.app.main:app --reload --port 8000
```

### 3. Start the React frontend (new terminal)
```powershell
cd D:\projects\dev\UrbanHeat-Analytics\frontend
npm.cmd install
npm.cmd run dev
```
Open **http://localhost:5173** in your browser.

### 4. Basemap Configuration (CARTO API Key & OpenStreetMap Fallback)
All interactive Leaflet maps (Observatory Overview, Global Heat Atlas, and Bengaluru Case Study) work **out of the box without any API key** using OpenStreetMap tiles (`tile.openstreetmap.org`) with dark-mode tile styling in Orbital Dark mode and standard tiles in Daylight mode.

To optionally enable CARTO Dark Matter (`dark_all`) and Positron (`light_all`) basemaps:
1. Copy `frontend/.env.example` to `frontend/.env.local`:
   ```powershell
   Copy-Item frontend\.env.example frontend\.env.local
   ```
2. Set `VITE_CARTO_API_KEY=your_actual_carto_key` inside `frontend/.env.local` (`.gitignore` excludes `frontend/.env.local` and `.env.*.local` so your key is never committed to GitHub).
3. **Restrict your CARTO key:** Because Vite embeds `VITE_*` variables into client-side browser bundles, restrict your CARTO API key in the CARTO dashboard by **HTTP Referrer / Allowed Domains** (e.g., `http://localhost:5173/*`, `http://127.0.0.1:5173/*`, and your public deployment domain) and limit permissions strictly to Basemaps/Maps.
4. Restart `npm.cmd run dev`. If the key is missing or CARTO tile requests fail, maps fall back to OpenStreetMap automatically.

---

## Deployment Notes (Zero Recurring Cost)

- **Static Public Deployment (Vercel / Netlify / Cloudflare Pages / GitHub Pages):** `frontend/dist` includes precomputed JSON summaries and all 110 city-year spatial packs in `public/data/`, so **Observatory, Data Summaries, Global Heat Atlas, City Comparison, Timeline, Water-Filtering Explorer, Bengaluru Case Study, Model Benchmarks, and Syllabus Matrix** run with **zero backend cost**.
- **Live Python Backend Features:** Arbitrary row-by-row pagination (`/data`), custom live distribution slicing (`/explore`), live `joblib` prediction, and live Scikit-learn model training (`/ml-lab`) require the FastAPI server (`uvicorn backend.app.main:app`).

---

## Running Automated Tests
```powershell
cd D:\projects\dev\UrbanHeat-Analytics
.\.venv\Scripts\pytest.exe -v
```
