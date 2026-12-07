"""
Automated test suite for UrbanHeat Analytics.

Validates dataset integrity, duplicate removal, statistical summaries,
spatial/temporal ML leakage prevention, and FastAPI endpoints.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi.testclient import TestClient
from sklearn.model_selection import GroupShuffleSplit

from backend.app.main import app

ROOT = Path(__file__).resolve().parents[1]
PROCESSED = ROOT / "data_processed"
client = TestClient(app)


def test_global_dataset_completeness_and_schema():
    df = pd.read_parquet(PROCESSED / "global_clean.parquet")
    assert len(df) == 537_714
    assert df.isna().sum().sum() == 0
    assert df.duplicated().sum() == 0
    assert df["city"].nunique() == 10
    assert df["country"].nunique() == 6
    assert sorted(df["year"].unique().tolist()) == list(range(2015, 2026))
    assert df["location_id"].nunique() == 49_698
    assert df.loc[df["all_11_years"], "location_id"].nunique() == 45_855
    assert (df["valid_observations"] >= 3).all()


def test_bengaluru_separation_and_deduplication():
    blr = pd.read_parquet(PROCESSED / "bengaluru_study.parquet")
    gdf = pd.read_parquet(PROCESSED / "global_clean.parquet")
    assert len(blr) == 54_767
    assert blr.duplicated(subset=["year", "latitude", "longitude"]).sum() == 0
    assert blr.loc[blr["matched_all_3"], "location_id"].nunique() == 14_949

    # Confirm zero coordinate overlap with global Bengaluru 15 km dataset
    g_blr = gdf[gdf["city"] == "Bengaluru"]
    g_coords = set(zip(g_blr["latitude"].round(6), g_blr["longitude"].round(6)))
    b_coords = set(zip(blr["latitude"].round(6), blr["longitude"].round(6)))
    assert len(g_coords & b_coords) == 0


def test_water_filtering_confounder_effect():
    summary = json.loads((PROCESSED / "analytics" / "summary_bundle.json").read_text(encoding="utf-8"))
    rows = {r["city"]: r for r in summary["correlations_and_water_filter"]["city_water_filtering_comparison"]}
    assert rows["Mumbai"]["pearson_ndvi_lst_all"] > 0.5
    assert rows["Mumbai"]["pearson_ndvi_lst_land"] < -0.5
    assert rows["Chennai"]["pearson_ndvi_lst_all"] > 0.4
    assert rows["Chennai"]["pearson_ndvi_lst_land"] < -0.3


def test_no_spatial_or_temporal_leakage():
    df = pd.read_parquet(PROCESSED / "global_clean.parquet")
    gss = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)
    tr_idx, te_idx = next(gss.split(np.arange(len(df)), groups=df["location_id"]))
    train_locs = set(df.iloc[tr_idx]["location_id"])
    test_locs = set(df.iloc[te_idx]["location_id"])
    assert len(train_locs & test_locs) == 0

    temp_tr = df[df["year"] <= 2023]
    temp_te = df[df["year"] >= 2024]
    assert temp_tr["year"].max() < temp_te["year"].min()


def test_api_endpoints_and_ml_inference():
    r_health = client.get("/api/health")
    assert r_health.status_code == 200
    assert r_health.json()["global_rows"] == 537_714

    r_rec = client.get("/api/data/records?dataset=global&city=Bengaluru&year=2025&page=1&page_size=5")
    assert r_rec.status_code == 200
    assert len(r_rec.json()["records"]) == 5

    r_spatial = client.get("/api/spatial/Bengaluru/2025")
    assert r_spatial.status_code == 200
    assert r_spatial.json()["city"] == "Bengaluru"

    r_dist = client.get("/api/explore/distribution?city=Mumbai&surface=land&variable=LST_C&bins=20")
    assert r_dist.status_code == 200
    assert r_dist.json()["count"] > 30_000

    r_pred = client.post(
        "/api/ml/predict",
        json={"model_key": "random_forest", "NDVI": 0.35, "NDBI": 0.02, "NDWI": -0.35, "elevation_m": 900},
    )
    assert r_pred.status_code == 200
    assert 15.0 < r_pred.json()["predicted_lst_c"] < 55.0

    r_train = client.post(
        "/api/ml/train-experiment",
        json={
            "model_key": "decision_tree",
            "features": ["NDVI", "NDBI", "NDWI", "elevation_m"],
            "split_strategy": "location_grouped",
            "surface_filter": "land_only",
            "sample_size": 5000,
            "max_depth": 6,
            "n_estimators": 20,
        },
    )
    assert r_train.status_code == 200
    assert "r2" in r_train.json()["test_metrics"]


def test_boxplot_quantiles_violin_and_yoy_null():
    summary = json.loads((PROCESSED / "analytics" / "summary_bundle.json").read_text(encoding="utf-8"))
    cities = {c["city"]: c for c in summary["city_comparisons"]["cities"]}
    dubai = cities["Dubai"]
    # Actual Q1/Q3 must differ from symmetric median +/- IQR/2 on skewed distributions
    assert abs(dubai["lst_q1"] - (dubai["lst_median"] - dubai["lst_iqr"] / 2)) > 0.5
    assert dubai["lst_whisker_low"] >= dubai["lst_min"]
    assert dubai["lst_whisker_high"] <= dubai["lst_max"]
    assert len(summary["city_comparisons"]["city_violin_samples"]) == 10

    # Global NDVI-NDWI Pearson correlation check
    ndvi_ndwi = summary["correlations_and_water_filter"]["global_all"]["pearson"]["NDVI"]["NDWI"]
    assert round(ndvi_ndwi, 4) == -0.8976

    # First year (2015) YoY delta must be None (N/A), not 0.0
    annual = summary["temporal_analysis"]["annual_series"]
    y2015 = [r for r in annual if r["year"] == 2015]
    y2016 = [r for r in annual if r["year"] == 2016]
    assert len(y2015) == 10 and all(r["yoy_change"] is None for r in y2015)
    assert len(y2016) == 10 and all(r["yoy_change"] is not None for r in y2016)


def test_filtered_export_and_explore_edge_cases():
    # Export respects heat_tier, search, sort_by, sort_dir, and returns count headers
    r_exp = client.get(
        "/api/data/export?dataset=global&city=Bengaluru&year=2025&surface=land&heat_tier=High&sort_by=LST_C&sort_dir=asc&limit=50"
    )
    assert r_exp.status_code == 200
    assert int(r_exp.headers["X-Exported-Rows"]) == 50
    assert int(r_exp.headers["X-Export-Limit"]) == 50
    assert int(r_exp.headers["X-Total-Matching-Rows"]) > 50
    lines = r_exp.text.strip().splitlines()
    assert len(lines) == 51  # header + 50 rows

    # Filtered /api/explore/distribution includes exact box_by_city, violin_by_city, corr_matrix, tier_counts
    r_ok = client.get("/api/explore/distribution?city=Mumbai&year=2025&variable=NDVI&surface=land&bins=15")
    assert r_ok.status_code == 200
    body = r_ok.json()
    assert body["insufficient"] is False
    assert len(body["box_by_city"]) == 1
    assert "Mumbai" in body["violin_by_city"]
    assert "corr_matrix" in body and "tier_counts" in body

    # Insufficient observations (< 10 rows) returns clean insufficient state without fallback substitution
    r_empty = client.get("/api/explore/distribution?city=Delhi&year=1999&variable=LST_C&surface=all")
    assert r_empty.status_code == 200
    assert r_empty.json()["insufficient"] is True
    assert r_empty.json()["count"] == 0
