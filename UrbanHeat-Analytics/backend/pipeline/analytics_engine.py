"""
Phase 3 — Statistical Analytics Engine for UrbanHeat Analytics.

Computes undergraduate-friendly DEV Syllabus (Units 1–5) statistics,
aggregations, pivot tables, cross-tabulations, MLE normal fits,
imputation demonstrations, before/after NDWI water-filtering comparisons,
11-year temporal summaries, and Bengaluru case-study analytics.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from scipy import stats as scipy_stats

PROJECT_ROOT = Path(__file__).resolve().parents[2]
PROCESSED_DIR = PROJECT_ROOT / "data_processed"
ANALYTICS_DIR = PROCESSED_DIR / "analytics"
SPATIAL_DIR = PROCESSED_DIR / "spatial"

NUMERIC_COLS = ["LST_C", "NDVI", "NDBI", "NDWI", "elevation_m", "valid_observations"]
ENV_FEATURES = ["NDVI", "NDBI", "NDWI", "elevation_m"]


def compute_series_stats(s: pd.Series) -> dict[str, Any]:
    """Compute Unit 3 central tendency, dispersion, shape, and outlier counts."""
    q1 = float(s.quantile(0.25))
    med = float(s.median())
    q3 = float(s.quantile(0.75))
    iqr = q3 - q1
    mean = float(s.mean())
    std = float(s.std(ddof=1))
    var = float(s.var(ddof=1))
    s_min = float(s.min())
    s_max = float(s.max())
    whisker_low = max(s_min, q1 - 1.5 * iqr)
    whisker_high = min(s_max, q3 + 1.5 * iqr)
    iqr_outliers = int(((s < q1 - 1.5 * iqr) | (s > q3 + 1.5 * iqr)).sum())
    z_outliers = int((((s - mean) / std).abs() > 3.0).sum()) if std > 0 else 0
    mode_val = float(s.round(2).mode().iloc[0])

    return {
        "count": int(len(s)),
        "mean": round(mean, 4),
        "median": round(med, 4),
        "mode_rounded": round(mode_val, 2),
        "min": round(s_min, 4),
        "max": round(s_max, 4),
        "range": round(s_max - s_min, 4),
        "variance": round(var, 4),
        "std": round(std, 4),
        "q1": round(q1, 4),
        "q3": round(q3, 4),
        "iqr": round(iqr, 4),
        "whisker_low": round(whisker_low, 4),
        "whisker_high": round(whisker_high, 4),
        "p05": round(float(s.quantile(0.05)), 4),
        "p10": round(float(s.quantile(0.10)), 4),
        "p90": round(float(s.quantile(0.90)), 4),
        "p95": round(float(s.quantile(0.95)), 4),
        "skewness": round(float(s.skew()), 4),
        "kurtosis": round(float(s.kurtosis()), 4),
        "iqr_outliers": iqr_outliers,
        "z3_outliers": z_outliers,
    }


def build_variable_dictionary() -> list[dict[str, str]]:
    """Unit 1 data types and measurement scales dictionary."""
    return [
        {"name": "city", "dtype": "string", "kind": "Categorical", "scale": "Nominal", "unit": "—", "description": "Study city identifier (10 global cities)."},
        {"name": "country", "dtype": "string", "kind": "Categorical", "scale": "Nominal", "unit": "—", "description": "Country of the study city (6 countries)."},
        {"name": "year", "dtype": "int16", "kind": "Numerical (Discrete)", "scale": "Interval", "unit": "Year", "description": "Annual Landsat 8 composite year (2015–2025)."},
        {"name": "latitude", "dtype": "float64", "kind": "Numerical (Continuous)", "scale": "Interval", "unit": "Degrees (°N/S)", "description": "Sampled pixel latitude within 15 km city buffer."},
        {"name": "longitude", "dtype": "float64", "kind": "Numerical (Continuous)", "scale": "Interval", "unit": "Degrees (°E/W)", "description": "Sampled pixel longitude within 15 km city buffer."},
        {"name": "LST_C", "dtype": "float64", "kind": "Numerical (Continuous)", "scale": "Interval", "unit": "°C", "description": "Land Surface Temperature from Landsat 8 thermal band ST_B10."},
        {"name": "NDVI", "dtype": "float64", "kind": "Numerical (Continuous)", "scale": "Interval", "unit": "Index [-1, 1]", "description": "Normalized Difference Vegetation Index: (NIR - Red) / (NIR + Red)."},
        {"name": "NDBI", "dtype": "float64", "kind": "Numerical (Continuous)", "scale": "Interval", "unit": "Index [-1, 1]", "description": "Normalized Difference Built-up Index: (SWIR - NIR) / (SWIR + NIR)."},
        {"name": "NDWI", "dtype": "float64", "kind": "Numerical (Continuous)", "scale": "Interval", "unit": "Index [-1, 1]", "description": "Normalized Difference Water Index: (Green - NIR) / (Green + NIR)."},
        {"name": "elevation_m", "dtype": "int16", "kind": "Numerical (Discrete/Continuous)", "scale": "Ratio", "unit": "Metres (m)", "description": "Terrain elevation above sea level from NASA SRTM."},
        {"name": "valid_observations", "dtype": "int16", "kind": "Numerical (Discrete)", "scale": "Ratio", "unit": "Count", "description": "Clear-sky Landsat scenes contributing to annual median (min = 3)."},
        {"name": "heat_tier_ew", "dtype": "string", "kind": "Categorical (Derived)", "scale": "Ordinal", "unit": "Tier", "description": "Equal-width discretized temperature category (Low, Moderate, High, Extreme)."},
    ]


def compute_mle_and_binning(df: pd.DataFrame) -> dict[str, Any]:
    """Unit 2: Equal-width vs Equal-frequency binning & Normal MLE demonstration."""
    lst = df["LST_C"].to_numpy()
    # MLE for Normal distribution: mu_hat = mean, sigma_hat = sqrt((1/n) * sum((x - mu)^2))
    mu_mle = float(np.mean(lst))
    sigma_mle = float(np.sqrt(np.mean((lst - mu_mle) ** 2)))

    hist_counts, hist_edges = np.histogram(lst, bins=30, density=True)
    centers = 0.5 * (hist_edges[:-1] + hist_edges[1:])
    pdf_vals = scipy_stats.norm.pdf(centers, loc=mu_mle, scale=sigma_mle)

    # Discretization comparison tables
    ew_summary = (
        df.groupby("heat_tier_ew")["LST_C"]
        .agg(["count", "min", "max", "mean"])
        .reset_index()
        .rename(columns={"heat_tier_ew": "tier"})
        .to_dict(orient="records")
    )
    ef_summary = (
        df.groupby("heat_tier_ef")["LST_C"]
        .agg(["count", "min", "max", "mean"])
        .reset_index()
        .rename(columns={"heat_tier_ef": "tier"})
        .to_dict(orient="records")
    )

    # Isolated imputation sandbox demonstration on clean 5,000-row sample
    sample_lst = df["LST_C"].sample(n=5000, random_state=42).to_numpy()
    rng = np.random.default_rng(42)
    imputation_demo = []
    for rate in [0.05, 0.10, 0.20]:
        mask = rng.random(len(sample_lst)) < rate
        observed = sample_lst[~mask]
        truth = sample_lst[mask]
        mean_fill = float(np.mean(observed))
        median_fill = float(np.median(observed))
        imputation_demo.append(
            {
                "missing_rate_pct": int(rate * 100),
                "masked_count": int(mask.sum()),
                "mean_imputed_value": round(mean_fill, 3),
                "median_imputed_value": round(median_fill, 3),
                "mean_imputation_mae": round(float(np.mean(np.abs(truth - mean_fill))), 4),
                "median_imputation_mae": round(float(np.mean(np.abs(truth - median_fill))), 4),
                "mean_imputation_rmse": round(float(np.sqrt(np.mean((truth - mean_fill) ** 2))), 4),
                "median_imputation_rmse": round(float(np.sqrt(np.mean((truth - median_fill) ** 2))), 4),
            }
        )

    return {
        "mle_normal": {
            "mu_hat": round(mu_mle, 4),
            "sigma_hat": round(sigma_mle, 4),
            "variance_mle": round(sigma_mle ** 2, 4),
            "sample_size": int(len(lst)),
            "histogram_bins": [round(float(x), 3) for x in centers],
            "empirical_density": [round(float(y), 5) for y in hist_counts],
            "mle_normal_pdf": [round(float(y), 5) for y in pdf_vals],
        },
        "equal_width_bins": ew_summary,
        "equal_frequency_bins": ef_summary,
        "imputation_sandbox": imputation_demo,
    }


def compute_city_summaries(df: pd.DataFrame) -> dict[str, Any]:
    """Module E & Unit 3: Observation-weighted vs City-equal-weighted summaries, pivot & crosstab."""
    city_rows = []
    for city, grp in df.groupby("city"):
        land = grp[grp["NDWI"] <= 0.0]
        lst_stats = compute_series_stats(grp["LST_C"])
        city_rows.append(
            {
                "city": city,
                "city_display": str(grp["city_display"].iloc[0]),
                "country": str(grp["country"].iloc[0]),
                "climate_zone": str(grp["climate_zone"].iloc[0]),
                "is_coastal": bool(grp["is_coastal_city"].iloc[0]),
                "observations": int(len(grp)),
                "unique_locations": int(grp["location_id"].nunique()),
                "all_11_yr_locations": int(grp.loc[grp["all_11_years"], "location_id"].nunique()),
                "water_pct": round(float((grp["NDWI"] > 0.0).mean() * 100), 2),
                "land_observations": int(len(land)),
                "lst_mean": lst_stats["mean"],
                "lst_median": lst_stats["median"],
                "lst_std": lst_stats["std"],
                "lst_q1": lst_stats["q1"],
                "lst_q3": lst_stats["q3"],
                "lst_iqr": lst_stats["iqr"],
                "lst_whisker_low": lst_stats["whisker_low"],
                "lst_whisker_high": lst_stats["whisker_high"],
                "lst_min": lst_stats["min"],
                "lst_max": lst_stats["max"],
                "lst_ci95": round(1.96 * lst_stats["std"] / np.sqrt(len(grp)), 4),
                "ndvi_mean": round(float(grp["NDVI"].mean()), 4),
                "ndbi_mean": round(float(grp["NDBI"].mean()), 4),
                "ndwi_mean": round(float(grp["NDWI"].mean()), 4),
                "elevation_mean": round(float(grp["elevation_m"].mean()), 2),
                "valid_obs_mean": round(float(grp["valid_observations"].mean()), 2),
                "land_lst_mean": round(float(land["LST_C"].mean()), 4),
                "land_ndvi_mean": round(float(land["NDVI"].mean()), 4),
            }
        )

    city_df = pd.DataFrame(city_rows)
    obs_weighted_lst = float(df["LST_C"].mean())
    city_equal_lst = float(city_df["lst_mean"].mean())

    # Unit 3: Pivot table (City x Year mean LST_C)
    pivot_city_year = (
        pd.pivot_table(df, values="LST_C", index="city_display", columns="year", aggfunc="mean")
        .round(3)
    )
    pivot_records = [
        {"city_display": idx, **{str(col): float(val) for col, val in row.items()}}
        for idx, row in pivot_city_year.iterrows()
    ]

    # Unit 3: Cross-tabulation (City x Heat Tier)
    ct_raw = pd.crosstab(df["city_display"], df["heat_tier_ew"])
    tier_order = [t for t in ["Low", "Moderate", "High", "Extreme"] if t in ct_raw.columns]
    ct_raw = ct_raw[tier_order]
    ct_pct = pd.crosstab(df["city_display"], df["heat_tier_ew"], normalize="index")[tier_order].mul(100).round(2)

    crosstab_records = []
    for city_name in ct_raw.index:
        crosstab_records.append(
            {
                "city_display": city_name,
                "counts": {t: int(ct_raw.loc[city_name, t]) for t in tier_order},
                "percentages": {t: float(ct_pct.loc[city_name, t]) for t in tier_order},
            }
        )

    # Representative sample (300 pts/city) for genuine Violin plots in static/global mode
    city_violin_samples = {}
    for city, grp in df.groupby("city"):
        city_display = str(grp["city_display"].iloc[0])
        samp = grp["LST_C"].sample(n=min(300, len(grp)), random_state=42)
        city_violin_samples[city_display] = [round(float(v), 2) for v in samp]

    return {
        "observation_weighted_mean_lst": round(obs_weighted_lst, 4),
        "city_equal_weighted_mean_lst": round(city_equal_lst, 4),
        "cities": city_rows,
        "city_violin_samples": city_violin_samples,
        "pivot_city_year_lst": pivot_records,
        "crosstab_city_heat_tier": crosstab_records,
    }


def compute_correlations_and_water_filter(df: pd.DataFrame) -> dict[str, Any]:
    """Module H & Signature Feature: Pearson/Spearman & Before/After NDWI Water Filtering."""
    cols = ["LST_C", "NDVI", "NDBI", "NDWI", "elevation_m", "valid_observations"]

    def corr_dict(frame: pd.DataFrame, method: str) -> dict[str, dict[str, float]]:
        mat = frame[cols].corr(method=method).round(4)
        return {r: {c: float(mat.loc[r, c]) for c in cols} for r in cols}

    land_df = df[df["NDWI"] <= 0.0]

    # Before vs After water filtering per city
    comparison_rows = []
    for city, grp in df.groupby("city"):
        land = grp[grp["NDWI"] <= 0.0]
        water = grp[grp["NDWI"] > 0.0]
        comparison_rows.append(
            {
                "city": city,
                "city_display": str(grp["city_display"].iloc[0]),
                "n_all": int(len(grp)),
                "n_land": int(len(land)),
                "n_water": int(len(water)),
                "water_pct": round(float(len(water) / len(grp) * 100), 2),
                "pearson_ndvi_lst_all": round(float(grp["NDVI"].corr(grp["LST_C"], method="pearson")), 4),
                "pearson_ndvi_lst_land": round(float(land["NDVI"].corr(land["LST_C"], method="pearson")), 4),
                "spearman_ndvi_lst_all": round(float(grp["NDVI"].corr(grp["LST_C"], method="spearman")), 4),
                "spearman_ndvi_lst_land": round(float(land["NDVI"].corr(land["LST_C"], method="spearman")), 4),
                "pearson_ndbi_lst_all": round(float(grp["NDBI"].corr(grp["LST_C"], method="pearson")), 4),
                "pearson_ndbi_lst_land": round(float(land["NDBI"].corr(land["LST_C"], method="pearson")), 4),
                "pearson_ndwi_lst_all": round(float(grp["NDWI"].corr(grp["LST_C"], method="pearson")), 4),
                "pearson_elev_lst_all": round(float(grp["elevation_m"].corr(grp["LST_C"], method="pearson")), 4),
                "mean_lst_water": round(float(water["LST_C"].mean()), 2) if len(water) > 0 else None,
                "mean_lst_land": round(float(land["LST_C"].mean()), 2),
            }
        )

    # Compact representative scatter sample (1,500 points per city) for instant visual comparison
    scatter_samples = {}
    for city, grp in df.groupby("city"):
        s = grp.sample(n=min(1200, len(grp)), random_state=42)
        scatter_samples[city] = {
            "ndvi": [round(float(v), 4) for v in s["NDVI"]],
            "ndbi": [round(float(v), 4) for v in s["NDBI"]],
            "ndwi": [round(float(v), 4) for v in s["NDWI"]],
            "lst": [round(float(v), 3) for v in s["LST_C"]],
            "elev": [int(v) for v in s["elevation_m"]],
            "is_water": [bool(v > 0.0) for v in s["NDWI"]],
        }

    return {
        "global_all": {
            "n": int(len(df)),
            "pearson": corr_dict(df, "pearson"),
            "spearman": corr_dict(df, "spearman"),
        },
        "global_land_only": {
            "n": int(len(land_df)),
            "pearson": corr_dict(land_df, "pearson"),
            "spearman": corr_dict(land_df, "spearman"),
        },
        "city_water_filtering_comparison": comparison_rows,
        "scatter_samples": scatter_samples,
    }


def compute_temporal_analysis(df: pd.DataFrame) -> dict[str, Any]:
    """Module F & Unit 3 TSA: Annual trends, YoY deltas, 3-yr rolling mean, multi-year resampling & persistence."""
    city_baselines = df.groupby("city")["LST_C"].mean().to_dict()

    annual_rows = []
    for (city, year), grp in df.groupby(["city", "year"]):
        land = grp[grp["NDWI"] <= 0.0]
        mean_lst = float(grp["LST_C"].mean())
        annual_rows.append(
            {
                "city": city,
                "city_display": str(grp["city_display"].iloc[0]),
                "year": int(year),
                "observations": int(len(grp)),
                "lst_mean": round(mean_lst, 4),
                "lst_median": round(float(grp["LST_C"].median()), 4),
                "lst_std": round(float(grp["LST_C"].std()), 4),
                "land_lst_mean": round(float(land["LST_C"].mean()), 4),
                "ndvi_mean": round(float(grp["NDVI"].mean()), 4),
                "ndbi_mean": round(float(grp["NDBI"].mean()), 4),
                "ndwi_mean": round(float(grp["NDWI"].mean()), 4),
                "valid_obs_mean": round(float(grp["valid_observations"].mean()), 2),
                "anomaly_vs_11yr_mean": round(mean_lst - city_baselines[city], 4),
            }
        )

    ann_df = pd.DataFrame(annual_rows).sort_values(["city", "year"])
    ann_df["yoy_change"] = ann_df.groupby("city")["lst_mean"].diff().round(4)
    ann_df["rolling_3yr_mean"] = (
        ann_df.groupby("city")["lst_mean"]
        .transform(lambda s: s.rolling(window=3, min_periods=1).mean())
        .round(4)
    )

    # Matched-location trends (only the 45,855 locations present in all 11 years)
    matched = df[df["all_11_years"]].copy()
    matched_annual = (
        matched.groupby(["city", "year"])["LST_C"]
        .mean()
        .reset_index()
        .rename(columns={"LST_C": "matched_lst_mean"})
    )
    matched_annual["matched_lst_mean"] = matched_annual["matched_lst_mean"].round(4)
    ann_df = ann_df.merge(matched_annual, on=["city", "year"], how="left")

    # Multi-year period resampling (Unit 3 meaningful resampling)
    def assign_period(y: int) -> str:
        if y <= 2017:
            return "2015–2017"
        if y <= 2021:
            return "2018–2021"
        return "2022–2025"

    df_p = df.copy()
    df_p["period"] = df_p["year"].map(assign_period)
    period_summary = (
        df_p.groupby(["city", "city_display", "period"])["LST_C"]
        .agg(["count", "mean", "median", "std"])
        .reset_index()
    )
    period_summary["mean"] = period_summary["mean"].round(3)
    period_summary["median"] = period_summary["median"].round(3)
    period_summary["std"] = period_summary["std"].round(3)

    # Hotspot persistence on matched 11-year locations (top 25% LST within each city-year)
    q75_map = matched.groupby(["city", "year"])["LST_C"].transform(lambda s: s.quantile(0.75))
    matched["is_hotspot"] = matched["LST_C"] >= q75_map
    persistence = (
        matched.groupby(["city", "city_display", "location_id"])["is_hotspot"]
        .sum()
        .reset_index()
        .rename(columns={"is_hotspot": "hotspot_years"})
    )
    persistence_summary = []
    for city, grp in persistence.groupby("city"):
        counts = grp["hotspot_years"].value_counts().to_dict()
        persistence_summary.append(
            {
                "city": city,
                "city_display": str(grp["city_display"].iloc[0]),
                "matched_locations": int(len(grp)),
                "never_hotspot_0_yrs": int(counts.get(0, 0)),
                "persistent_hotspot_9plus_yrs": int(sum(counts.get(k, 0) for k in [9, 10, 11])),
                "always_hotspot_11_yrs": int(counts.get(11, 0)),
                "histogram_0_to_11": [int(counts.get(k, 0)) for k in range(12)],
            }
        )

    # Preserve null (None) for the first year's YoY change instead of inventing 0.0
    annual_records = ann_df.astype(object).where(pd.notna(ann_df), None).to_dict(orient="records")
    return {
        "annual_series": annual_records,
        "period_resampled": period_summary.to_dict(orient="records"),
        "hotspot_persistence": persistence_summary,
    }


def compute_bengaluru_study(blr: pd.DataFrame) -> dict[str, Any]:
    """Module G: Separate 25 km Bengaluru 2015/2020/2025 Case Study analytics."""
    year_summaries = []
    for yr, grp in blr.groupby("year"):
        land = grp[grp["NDWI"] <= 0.0]
        year_summaries.append(
            {
                "year": int(yr),
                "observations": int(len(grp)),
                "lst_mean": round(float(grp["LST_C"].mean()), 4),
                "lst_median": round(float(grp["LST_C"].median()), 4),
                "lst_std": round(float(grp["LST_C"].std()), 4),
                "lst_min": round(float(grp["LST_C"].min()), 4),
                "lst_max": round(float(grp["LST_C"].max()), 4),
                "ndvi_mean": round(float(grp["NDVI"].mean()), 4),
                "ndbi_mean": round(float(grp["NDBI"].mean()), 4),
                "ndwi_mean": round(float(grp["NDWI"].mean()), 4),
                "pearson_ndvi_lst_all": round(float(grp["NDVI"].corr(grp["LST_C"])), 4),
                "pearson_ndvi_lst_land": round(float(land["NDVI"].corr(land["LST_C"])), 4),
                "pearson_ndbi_lst": round(float(grp["NDBI"].corr(grp["LST_C"])), 4),
                "pearson_ndwi_lst": round(float(grp["NDWI"].corr(grp["LST_C"])), 4),
            }
        )

    # Matched 14,949 locations across 2015, 2020, 2025
    matched = blr[blr["matched_all_3"]].copy()
    piv = matched.pivot(index="location_id", columns="year", values=["LST_C", "NDVI", "NDBI", "NDWI"])
    delta_15_25 = (piv["LST_C"][2025] - piv["LST_C"][2015]).dropna()
    ndvi_15_25 = (piv["NDVI"][2025] - piv["NDVI"][2015]).dropna()
    ndbi_15_25 = (piv["NDBI"][2025] - piv["NDBI"][2015]).dropna()

    # Export spatial samples for 2015, 2020, 2025 (4,000 points per year for crisp Leaflet rendering)
    blr_spatial = {}
    for yr, grp in blr.groupby("year"):
        s = grp.sample(n=min(5000, len(grp)), random_state=42)
        blr_spatial[str(int(yr))] = {
            "lat": [round(float(v), 5) for v in s["latitude"]],
            "lon": [round(float(v), 5) for v in s["longitude"]],
            "lst": [round(float(v), 2) for v in s["LST_C"]],
            "ndvi": [round(float(v), 3) for v in s["NDVI"]],
            "ndbi": [round(float(v), 3) for v in s["NDBI"]],
            "ndwi": [round(float(v), 3) for v in s["NDWI"]],
            "elev": [int(v) for v in s["elevation_m"]],
        }

    return {
        "year_summaries": year_summaries,
        "matched_locations_count": int(matched["location_id"].nunique()),
        "matched_2015_to_2025_deltas": {
            "mean_lst_change": round(float(delta_15_25.mean()), 4),
            "median_lst_change": round(float(delta_15_25.median()), 4),
            "pct_locations_warmer_in_2025": round(float((delta_15_25 > 0).mean() * 100), 2),
            "mean_ndvi_change": round(float(ndvi_15_25.mean()), 4),
            "mean_ndbi_change": round(float(ndbi_15_25.mean()), 4),
        },
        "spatial_samples": blr_spatial,
    }


def export_spatial_packs(df: pd.DataFrame) -> dict[str, Any]:
    """Export compact city-year JSON packs for fast Leaflet/WebGL map rendering."""
    SPATIAL_DIR.mkdir(parents=True, exist_ok=True)
    count = 0
    for (city, year), grp in df.groupby(["city", "year"]):
        out_path = SPATIAL_DIR / f"{city}_{int(year)}.json"
        payload = {
            "city": city,
            "year": int(year),
            "count": int(len(grp)),
            "lat": [round(float(v), 5) for v in grp["latitude"]],
            "lon": [round(float(v), 5) for v in grp["longitude"]],
            "lst": [round(float(v), 2) for v in grp["LST_C"]],
            "ndvi": [round(float(v), 3) for v in grp["NDVI"]],
            "ndbi": [round(float(v), 3) for v in grp["NDBI"]],
            "ndwi": [round(float(v), 3) for v in grp["NDWI"]],
            "elev": [int(v) for v in grp["elevation_m"]],
            "obs": [int(v) for v in grp["valid_observations"]],
        }
        out_path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
        count += 1
    return {"city_year_spatial_files": count}


def run_analytics_engine() -> dict[str, Any]:
    """Run all Phase 3 statistical calculations and persist JSON outputs."""
    ANALYTICS_DIR.mkdir(parents=True, exist_ok=True)

    gdf = pd.read_parquet(PROCESSED_DIR / "global_clean.parquet")
    blr = pd.read_parquet(PROCESSED_DIR / "bengaluru_study.parquet")

    global_stats = {col: compute_series_stats(gdf[col]) for col in NUMERIC_COLS}
    overview_bundle = {
        "variable_dictionary": build_variable_dictionary(),
        "global_descriptive_stats": global_stats,
        "transformations_and_mle": compute_mle_and_binning(gdf),
        "city_comparisons": compute_city_summaries(gdf),
        "correlations_and_water_filter": compute_correlations_and_water_filter(gdf),
        "temporal_analysis": compute_temporal_analysis(gdf),
        "bengaluru_case_study": compute_bengaluru_study(blr),
    }

    (ANALYTICS_DIR / "summary_bundle.json").write_text(
        json.dumps(overview_bundle, indent=2), encoding="utf-8"
    )
    spatial_meta = export_spatial_packs(gdf)

    return {
        "summary_bundle": str((ANALYTICS_DIR / "summary_bundle.json").relative_to(PROJECT_ROOT)),
        "spatial_files_generated": spatial_meta["city_year_spatial_files"],
    }


if __name__ == "__main__":
    res = run_analytics_engine()
    print("Analytics generated:", json.dumps(res, indent=2))
