"""
FastAPI Backend for UrbanHeat Analytics.

Serves cached Parquet datasets (537,714 global records + 54,767 Bengaluru study
records), precomputed DEV syllabus analytics, spatial map packs, dynamic
filtering/visualization endpoints, and live Scikit-learn training/prediction.
"""

from __future__ import annotations

import io
import json
import time
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from scipy import stats as scipy_stats
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeRegressor

PROJECT_ROOT = Path(__file__).resolve().parents[2]
PROCESSED_DIR = PROJECT_ROOT / "data_processed"
ANALYTICS_DIR = PROCESSED_DIR / "analytics"
SPATIAL_DIR = PROCESSED_DIR / "spatial"
MODELS_DIR = PROCESSED_DIR / "models"

app = FastAPI(
    title="UrbanHeat Analytics API",
    description="Backend analytical and machine learning API for UrbanHeat Analytics (DEV AAT Project).",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@lru_cache(maxsize=1)
def get_global_df() -> pd.DataFrame:
    return pd.read_parquet(PROCESSED_DIR / "global_clean.parquet")


@lru_cache(maxsize=1)
def get_bengaluru_df() -> pd.DataFrame:
    return pd.read_parquet(PROCESSED_DIR / "bengaluru_study.parquet")


@lru_cache(maxsize=1)
def get_summary_bundle() -> dict[str, Any]:
    return json.loads((ANALYTICS_DIR / "summary_bundle.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def get_validation_report() -> dict[str, Any]:
    return json.loads((PROCESSED_DIR / "validation_report.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def get_ml_report() -> dict[str, Any]:
    return json.loads((ANALYTICS_DIR / "ml_report.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=3)
def get_trained_model(model_key: str):
    model_path = MODELS_DIR / f"{model_key}.joblib"
    if not model_path.exists():
        raise HTTPException(status_code=404, detail=f"Model '{model_key}' not found.")
    return joblib.load(model_path)


class PredictRequest(BaseModel):
    model_key: Literal["linear_regression", "decision_tree", "random_forest"] = "random_forest"
    NDVI: float = Field(..., ge=-1.0, le=1.0)
    NDBI: float = Field(..., ge=-1.0, le=1.0)
    NDWI: float = Field(..., ge=-1.0, le=1.0)
    elevation_m: float = Field(..., ge=-100.0, le=3000.0)


class TrainExperimentRequest(BaseModel):
    model_key: Literal["linear_regression", "decision_tree", "random_forest"] = "decision_tree"
    features: list[Literal["NDVI", "NDBI", "NDWI", "elevation_m"]] = ["NDVI", "NDBI", "NDWI", "elevation_m"]
    split_strategy: Literal["location_grouped", "temporal_holdout", "random"] = "location_grouped"
    surface_filter: Literal["all", "land_only"] = "all"
    sample_size: int = Field(25000, ge=2000, le=60000)
    max_depth: int = Field(8, ge=2, le=18)
    n_estimators: int = Field(40, ge=10, le=100)


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    gdf = get_global_df()
    bdf = get_bengaluru_df()
    return {
        "status": "ok",
        "global_rows": int(len(gdf)),
        "bengaluru_rows": int(len(bdf)),
        "models_available": ["linear_regression", "decision_tree", "random_forest"],
    }


@app.get("/api/analytics/validation")
def api_validation_report() -> dict[str, Any]:
    return get_validation_report()


@app.get("/api/analytics/summary")
def api_summary_bundle() -> dict[str, Any]:
    return get_summary_bundle()


@app.get("/api/ml/report")
def api_ml_report() -> dict[str, Any]:
    return get_ml_report()


@app.get("/api/spatial/{city}/{year}")
def api_spatial_city_year(city: str, year: int) -> dict[str, Any]:
    path = SPATIAL_DIR / f"{city}_{year}.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"No spatial pack for {city} {year}")
    return json.loads(path.read_text(encoding="utf-8"))


def _filter_dataframe(
    dataset: str,
    city: str | None,
    year: int | None,
    surface: str,
    heat_tier: str | None,
    search: str | None,
) -> pd.DataFrame:
    df = get_global_df() if dataset == "global" else get_bengaluru_df()
    mask = pd.Series(True, index=df.index)
    if city and city != "ALL":
        mask &= df["city"] == city
    if year and year > 0:
        mask &= df["year"] == year
    if surface == "land":
        mask &= df["NDWI"] <= 0.0
    elif surface == "water":
        mask &= df["NDWI"] > 0.0
    if heat_tier and heat_tier != "ALL":
        mask &= df["heat_tier_ew"] == heat_tier
    if search:
        q = search.strip().lower()
        mask &= (
            df["city_display"].str.lower().str.contains(q, regex=False)
            | df["country"].str.lower().str.contains(q, regex=False)
            | df["heat_tier_ew"].str.lower().str.contains(q, regex=False)
        )
    return df.loc[mask]


def _apply_sort(df: pd.DataFrame, sort_by: str, sort_dir: str) -> pd.DataFrame:
    allowed_sort = {
        "city_display", "country", "year", "latitude", "longitude",
        "LST_C", "NDVI", "NDBI", "NDWI", "elevation_m",
    }
    if "valid_observations" in df.columns:
        allowed_sort.add("valid_observations")
    if sort_by in allowed_sort:
        return df.sort_values(sort_by, ascending=(sort_dir == "asc"))
    return df


@app.get("/api/data/records")
def api_data_records(
    dataset: Literal["global", "bengaluru"] = "global",
    city: str | None = None,
    year: int | None = None,
    surface: Literal["all", "land", "water"] = "all",
    heat_tier: str | None = None,
    search: str | None = None,
    sort_by: str = "LST_C",
    sort_dir: Literal["asc", "desc"] = "desc",
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=5, le=100),
) -> dict[str, Any]:
    filtered = _filter_dataframe(dataset, city, year, surface, heat_tier, search)
    filtered = _apply_sort(filtered, sort_by, sort_dir)

    total = int(len(filtered))
    start = (page - 1) * page_size
    end = start + page_size
    slice_df = filtered.iloc[start:end]

    cols = [
        "city_display", "country", "year", "latitude", "longitude",
        "LST_C", "NDVI", "NDBI", "NDWI", "elevation_m", "surface_class", "heat_tier_ew",
    ]
    if "valid_observations" in slice_df.columns:
        cols.append("valid_observations")

    records = slice_df[cols].round(4).to_dict(orient="records")
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
        "records": records,
    }


@app.get("/api/data/export")
def api_data_export(
    dataset: Literal["global", "bengaluru"] = "global",
    city: str | None = None,
    year: int | None = None,
    surface: Literal["all", "land", "water"] = "all",
    heat_tier: str | None = None,
    search: str | None = None,
    sort_by: str = "LST_C",
    sort_dir: Literal["asc", "desc"] = "desc",
    limit: int = Query(10000, ge=1, le=60000),
):
    filtered = _filter_dataframe(dataset, city, year, surface, heat_tier, search)
    total_matching = int(len(filtered))
    sorted_df = _apply_sort(filtered, sort_by, sort_dir).head(limit)
    exported_rows = int(len(sorted_df))

    buf = io.StringIO()
    sorted_df.to_csv(buf, index=False)
    buf.seek(0)
    filename = f"urbanheat_{dataset}_{city or 'all'}_{year or 'all'}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "X-Total-Matching-Rows": str(total_matching),
            "X-Exported-Rows": str(exported_rows),
            "X-Export-Limit": str(limit),
            "Access-Control-Expose-Headers": "X-Total-Matching-Rows, X-Exported-Rows, X-Export-Limit",
        },
    )


@app.get("/api/explore/distribution")
def api_explore_distribution(
    dataset: Literal["global", "bengaluru"] = "global",
    city: str = "ALL",
    year: int = 0,
    variable: Literal["LST_C", "NDVI", "NDBI", "NDWI", "elevation_m", "valid_observations"] = "LST_C",
    surface: Literal["all", "land", "water"] = "all",
    bins: int = Query(25, ge=5, le=60),
) -> dict[str, Any]:
    filtered = _filter_dataframe(dataset, city, year if year > 0 else None, surface, None, None)
    if variable not in filtered.columns:
        variable = "LST_C"
    total_count = int(len(filtered))
    if total_count < 10:
        return {
            "insufficient": True,
            "count": total_count,
            "min_required": 10,
            "variable": variable,
            "message": f"Only {total_count} observation(s) match the selected filters (minimum 10 required for distribution curves).",
        }

    s = filtered[variable].astype(float)
    arr = s.to_numpy()
    q1, med, q3, p90 = np.quantile(arr, [0.25, 0.5, 0.75, 0.90])
    iqr = float(q3 - q1)
    mean = float(np.mean(arr))
    std = float(np.std(arr, ddof=1))

    counts, edges = np.histogram(arr, bins=bins)
    centers = [round(float(0.5 * (edges[i] + edges[i + 1])), 4) for i in range(len(counts))]

    # KDE curve via Gaussian KDE on capped sample for fast response
    kde_sample_n = min(len(arr), 15000)
    sample_arr = arr if len(arr) <= 15000 else np.random.default_rng(42).choice(arr, size=15000, replace=False)
    kde_x = np.linspace(float(arr.min()), float(arr.max()), 120)
    if std > 1e-9:
        kde = scipy_stats.gaussian_kde(sample_arr)
        kde_y = [round(float(v), 6) for v in kde(kde_x)]
    else:
        kde_y = [0.0] * len(kde_x)

    # Approximate 101-point ECDF & 99-point Normal Q-Q percentile grids
    qs = np.linspace(0.0, 1.0, 101)
    ecdf_x = [round(float(v), 4) for v in np.quantile(arr, qs)]
    ecdf_y = [round(float(p), 3) for p in qs]

    theo_q = scipy_stats.norm.ppf(np.linspace(0.01, 0.99, 99))
    samp_q = np.quantile(arr, np.linspace(0.01, 0.99, 99))

    # Sample up to 1,200 rows for bivariate / scatter / SPLOM exploration
    scat_n = min(1200, len(filtered))
    scat = filtered.sample(n=scat_n, random_state=42)

    # Exact per-city Pandas quantiles, Tukey 1.5*IQR whiskers, and genuine violin samples
    box_by_city = []
    violin_by_city: dict[str, list[float]] = {}
    for cname, grp in filtered.groupby("city_display"):
        vals = grp[variable].astype(float)
        if len(vals) < 5:
            continue
        cq1, cmed, cq3 = np.quantile(vals.to_numpy(), [0.25, 0.5, 0.75])
        ciqr = float(cq3 - cq1)
        cmin = float(vals.min())
        cmax = float(vals.max())
        box_by_city.append(
            {
                "city_display": str(cname),
                "count": int(len(vals)),
                "mean": round(float(vals.mean()), 4),
                "std": round(float(vals.std(ddof=1)), 4),
                "min": round(cmin, 4),
                "q1": round(float(cq1), 4),
                "median": round(float(cmed), 4),
                "q3": round(float(cq3), 4),
                "iqr": round(ciqr, 4),
                "whisker_low": round(max(cmin, float(cq1) - 1.5 * ciqr), 4),
                "whisker_high": round(min(cmax, float(cq3) + 1.5 * ciqr), 4),
                "max": round(cmax, 4),
            }
        )
        v_samp = vals.sample(n=min(250, len(vals)), random_state=42)
        violin_by_city[str(cname)] = [round(float(v), 3) for v in v_samp]

    # Filtered Pearson correlation matrix
    corr_cols = [c for c in ["LST_C", "NDVI", "NDBI", "NDWI", "elevation_m", "valid_observations"] if c in filtered.columns]
    corr_df = filtered[corr_cols].corr(method="pearson").round(4)
    corr_matrix = {
        r: {c: (None if pd.isna(corr_df.loc[r, c]) else float(corr_df.loc[r, c])) for c in corr_cols}
        for r in corr_cols
    }

    # Filtered heat-tier proportions
    tier_counts_raw = filtered["heat_tier_ew"].value_counts().to_dict()
    tier_counts = {t: int(tier_counts_raw.get(t, 0)) for t in ["Low", "Moderate", "High", "Extreme"]}

    return {
        "insufficient": False,
        "count": total_count,
        "variable": variable,
        "kde_sample_size": int(kde_sample_n),
        "scatter_sample_size": int(scat_n),
        "stats": {
            "mean": round(mean, 4),
            "median": round(float(med), 4),
            "min": round(float(arr.min()), 4),
            "max": round(float(arr.max()), 4),
            "range": round(float(arr.max() - arr.min()), 4),
            "std": round(std, 4),
            "variance": round(std ** 2, 4),
            "q1": round(float(q1), 4),
            "q3": round(float(q3), 4),
            "iqr": round(iqr, 4),
            "p90": round(float(p90), 4),
            "skewness": round(float(s.skew()), 4),
            "kurtosis": round(float(s.kurtosis()), 4),
        },
        "histogram": {
            "centers": centers,
            "counts": [int(c) for c in counts],
            "edges": [round(float(e), 4) for e in edges],
        },
        "kde": {
            "x": [round(float(v), 4) for v in kde_x],
            "y": kde_y,
        },
        "ecdf": {"x": ecdf_x, "y": ecdf_y},
        "qq": {
            "theoretical": [round(float(v), 4) for v in theo_q],
            "sample": [round(float(v), 4) for v in samp_q],
        },
        "box_by_city": box_by_city,
        "violin_by_city": violin_by_city,
        "corr_matrix": corr_matrix,
        "tier_counts": tier_counts,
        "scatter_sample": {
            "city": scat["city_display"].tolist(),
            "LST_C": [round(float(v), 2) for v in scat["LST_C"]],
            "NDVI": [round(float(v), 3) for v in scat["NDVI"]],
            "NDBI": [round(float(v), 3) for v in scat["NDBI"]],
            "NDWI": [round(float(v), 3) for v in scat["NDWI"]],
            "elevation_m": [int(v) for v in scat["elevation_m"]],
            "surface_class": scat["surface_class"].tolist(),
            "heat_tier_ew": scat["heat_tier_ew"].tolist(),
        },
    }


@app.post("/api/ml/predict")
def api_ml_predict(req: PredictRequest) -> dict[str, Any]:
    pipe = get_trained_model(req.model_key)
    ml_rep = get_ml_report()
    bounds = ml_rep["feature_bounds"]

    X = np.array([[req.NDVI, req.NDBI, req.NDWI, req.elevation_m]], dtype=float)
    pred_lst = float(pipe.predict(X)[0])

    warnings = []
    input_dict = {"NDVI": req.NDVI, "NDBI": req.NDBI, "NDWI": req.NDWI, "elevation_m": req.elevation_m}
    for feat, val in input_dict.items():
        b = bounds[feat]
        if val < b["min"] or val > b["max"]:
            warnings.append(
                f"{feat}={val} lies outside the typical 1st–99th percentile range ({b['min']} to {b['max']})."
            )
    if req.NDWI > 0.0:
        warnings.append("NDWI > 0 suggests water-dominated surface; thermal behavior differs strongly from urban land.")

    # Find model test metrics
    model_info = next(
        m for m in ml_rep["protocols"]["location_grouped"]["models"] if m["model_key"] == req.model_key
    )

    global_mean_lst = float(get_summary_bundle()["global_descriptive_stats"]["LST_C"]["mean"])

    return {
        "model_key": req.model_key,
        "model_name": model_info["model_name"],
        "predicted_lst_c": round(pred_lst, 2),
        "model_test_rmse": model_info["test_metrics"]["rmse"],
        "model_test_r2": model_info["test_metrics"]["r2"],
        "global_mean_lst_c": round(global_mean_lst, 2),
        "delta_vs_global_mean": round(pred_lst - global_mean_lst, 2),
        "warnings": warnings,
        "note": "Prediction reflects statistical associations learned across 10 cities (2015–2025), not guaranteed intervention outcomes.",
    }


@app.post("/api/ml/train-experiment")
def api_ml_train_experiment(req: TrainExperimentRequest) -> dict[str, Any]:
    if not req.features:
        raise HTTPException(status_code=400, detail="Select at least one input feature.")

    df = get_global_df()
    if req.surface_filter == "land_only":
        df = df[df["NDWI"] <= 0.0]

    sample_df = df.sample(n=min(req.sample_size, len(df)), random_state=42).reset_index(drop=True)
    X = sample_df[req.features].to_numpy()
    y = sample_df["LST_C"].to_numpy()

    if req.split_strategy == "location_grouped":
        gss = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)
        tr_idx, te_idx = next(gss.split(X, y, groups=sample_df["location_id"]))
    elif req.split_strategy == "temporal_holdout":
        tr_idx = np.where(sample_df["year"] <= 2023)[0]
        te_idx = np.where(sample_df["year"] >= 2024)[0]
    else:
        tr_idx, te_idx = train_test_split(np.arange(len(sample_df)), test_size=0.20, random_state=42)

    X_tr, X_te = X[tr_idx], X[te_idx]
    y_tr, y_te = y[tr_idx], y[te_idx]

    if req.model_key == "linear_regression":
        pipe = Pipeline([("scaler", StandardScaler()), ("model", LinearRegression())])
    elif req.model_key == "decision_tree":
        pipe = Pipeline([("model", DecisionTreeRegressor(max_depth=req.max_depth, min_samples_leaf=15, random_state=42))])
    else:
        pipe = Pipeline([
            ("model", RandomForestRegressor(
                n_estimators=req.n_estimators,
                max_depth=req.max_depth,
                min_samples_leaf=10,
                n_jobs=-1,
                random_state=42,
            ))
        ])

    t0 = time.perf_counter()
    pipe.fit(X_tr, y_tr)
    train_sec = time.perf_counter() - t0

    y_pred_tr = pipe.predict(X_tr)
    y_pred_te = pipe.predict(X_te)

    def metrics(yt, yp):
        mse = float(mean_squared_error(yt, yp))
        return {
            "mae": round(float(mean_absolute_error(yt, yp)), 4),
            "mse": round(mse, 4),
            "rmse": round(float(np.sqrt(mse)), 4),
            "r2": round(float(r2_score(yt, yp)), 4),
        }

    model_obj = pipe.named_steps["model"]
    if req.model_key == "linear_regression":
        raw = np.abs(model_obj.coef_)
        total = float(raw.sum()) or 1.0
        importances = [{"feature": f, "importance": round(float(v / total), 4)} for f, v in zip(req.features, raw)]
    else:
        importances = [{"feature": f, "importance": round(float(v), 4)} for f, v in zip(req.features, model_obj.feature_importances_)]

    pick = np.random.default_rng(42).choice(len(y_te), size=min(600, len(y_te)), replace=False)

    return {
        "model_key": req.model_key,
        "split_strategy": req.split_strategy,
        "surface_filter": req.surface_filter,
        "train_rows": int(len(X_tr)),
        "test_rows": int(len(X_te)),
        "train_time_sec": round(train_sec, 3),
        "train_metrics": metrics(y_tr, y_pred_tr),
        "test_metrics": metrics(y_te, y_pred_te),
        "feature_importance": importances,
        "actual_vs_predicted": {
            "actual": [round(float(v), 2) for v in y_te[pick]],
            "predicted": [round(float(v), 2) for v in y_pred_te[pick]],
        },
    }
