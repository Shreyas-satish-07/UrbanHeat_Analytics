"""
Phase 4 — Machine Learning Pipeline for UrbanHeat Analytics.

Trains and evaluates three undergraduate-explainable regression models:
  1. Multiple Linear Regression
  2. Decision Tree Regression
  3. Random Forest Regression

Target: LST_C
Primary features: NDVI, NDBI, NDWI, elevation_m

Evaluates three validation protocols to prevent repeated-location leakage:
  - Location-Grouped Split (primary spatial generalization)
  - Later-Year Temporal Split (train 2015-2023, test 2024-2025)
  - Random 80/20 Split (labeled comparison showing leakage effect)

Includes an optional, easy-to-explain K-Means thermal profiling enhancement.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeRegressor

PROJECT_ROOT = Path(__file__).resolve().parents[2]
PROCESSED_DIR = PROJECT_ROOT / "data_processed"
MODELS_DIR = PROCESSED_DIR / "models"
ANALYTICS_DIR = PROCESSED_DIR / "analytics"

FEATURES = ["NDVI", "NDBI", "NDWI", "elevation_m"]
TARGET = "LST_C"


def build_models() -> dict[str, Pipeline]:
    """Construct the three explainable sklearn regression pipelines."""
    return {
        "linear_regression": Pipeline([
            ("scaler", StandardScaler()),
            ("model", LinearRegression()),
        ]),
        "decision_tree": Pipeline([
            ("model", DecisionTreeRegressor(max_depth=10, min_samples_leaf=25, random_state=42)),
        ]),
        "random_forest": Pipeline([
            ("model", RandomForestRegressor(
                n_estimators=60,
                max_depth=14,
                min_samples_leaf=15,
                n_jobs=-1,
                random_state=42,
            )),
        ]),
    }


MODEL_LABELS = {
    "linear_regression": "Multiple Linear Regression",
    "decision_tree": "Decision Tree Regression",
    "random_forest": "Random Forest Regression",
}


def regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    """Compute MAE, MSE, RMSE, and R^2."""
    mae = float(mean_absolute_error(y_true, y_pred))
    mse = float(mean_squared_error(y_true, y_pred))
    rmse = float(np.sqrt(mse))
    r2 = float(r2_score(y_true, y_pred))
    return {
        "mae": round(mae, 4),
        "mse": round(mse, 4),
        "rmse": round(rmse, 4),
        "r2": round(r2, 4),
    }


def extract_feature_importance(name: str, pipe: Pipeline) -> list[dict[str, Any]]:
    """Extract normalized feature importance or standardized linear coefficients."""
    model = pipe.named_steps["model"]
    if name == "linear_regression":
        # Since StandardScaler precedes LinearRegression, coef_ are standardized beta weights
        raw = np.abs(model.coef_)
        signed = model.coef_
        total = float(raw.sum()) or 1.0
        return [
            {
                "feature": feat,
                "importance": round(float(abs_v / total), 4),
                "standardized_coef": round(float(s_v), 4),
            }
            for feat, abs_v, s_v in zip(FEATURES, raw, signed)
        ]
    importances = model.feature_importances_
    return [
        {
            "feature": feat,
            "importance": round(float(imp), 4),
            "standardized_coef": None,
        }
        for feat, imp in zip(FEATURES, importances)
    ]


def evaluate_protocol(
    df: pd.DataFrame,
    train_idx: np.ndarray,
    test_idx: np.ndarray,
    protocol_name: str,
    save_models: bool = False,
) -> dict[str, Any]:
    """Fit and evaluate all three models on a given train/test index split."""
    train_df = df.iloc[train_idx]
    test_df = df.iloc[test_idx]

    X_train = train_df[FEATURES].to_numpy()
    y_train = train_df[TARGET].to_numpy()
    X_test = test_df[FEATURES].to_numpy()
    y_test = test_df[TARGET].to_numpy()

    models = build_models()
    results = []
    diagnostics = {}

    for key, pipe in models.items():
        t0 = time.perf_counter()
        pipe.fit(X_train, y_train)
        train_sec = time.perf_counter() - t0

        t1 = time.perf_counter()
        y_pred_test = pipe.predict(X_test)
        infer_ms = (time.perf_counter() - t1) * 1000.0
        y_pred_train = pipe.predict(X_train)

        train_m = regression_metrics(y_train, y_pred_train)
        test_m = regression_metrics(y_test, y_pred_test)
        feat_imp = extract_feature_importance(key, pipe)

        results.append(
            {
                "model_key": key,
                "model_name": MODEL_LABELS[key],
                "train_metrics": train_m,
                "test_metrics": test_m,
                "train_time_sec": round(train_sec, 3),
                "inference_time_ms": round(infer_ms, 2),
                "feature_importance": feat_imp,
            }
        )

        if save_models:
            MODELS_DIR.mkdir(parents=True, exist_ok=True)
            joblib.dump(pipe, MODELS_DIR / f"{key}.joblib", compress=3)

            # Diagnostic visuals: actual vs predicted sample, error histogram, per-city metrics
            rng = np.random.default_rng(42)
            sample_n = min(1500, len(y_test))
            pick = rng.choice(len(y_test), size=sample_n, replace=False)
            residuals = y_test - y_pred_test
            hist_counts, hist_edges = np.histogram(residuals, bins=30)

            per_city = []
            test_eval_df = pd.DataFrame({
                "city_display": test_df["city_display"].values,
                "year": test_df["year"].values,
                "y_true": y_test,
                "y_pred": y_pred_test,
            })
            for city_name, grp in test_eval_df.groupby("city_display"):
                per_city.append(
                    {
                        "city_display": str(city_name),
                        "test_count": int(len(grp)),
                        **regression_metrics(grp["y_true"].to_numpy(), grp["y_pred"].to_numpy()),
                    }
                )

            diagnostics[key] = {
                "actual_vs_predicted_sample": {
                    "actual": [round(float(v), 2) for v in y_test[pick]],
                    "predicted": [round(float(v), 2) for v in y_pred_test[pick]],
                    "city": [str(c) for c in test_df["city_display"].iloc[pick]],
                },
                "residual_histogram": {
                    "bin_centers": [round(float(0.5 * (hist_edges[i] + hist_edges[i + 1])), 3) for i in range(len(hist_counts))],
                    "counts": [int(c) for c in hist_counts],
                    "mean_residual": round(float(np.mean(residuals)), 4),
                    "std_residual": round(float(np.std(residuals)), 4),
                },
                "per_city_test_metrics": per_city,
            }

    return {
        "protocol": protocol_name,
        "train_rows": int(len(train_idx)),
        "test_rows": int(len(test_idx)),
        "models": results,
        "diagnostics": diagnostics if save_models else None,
    }


def run_kmeans_enhancement(df: pd.DataFrame) -> dict[str, Any]:
    """Optional simple K-Means clustering on standardized environmental features."""
    cluster_cols = ["LST_C", "NDVI", "NDBI", "NDWI", "elevation_m"]
    sample_df = df.sample(n=40000, random_state=42).copy()
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(sample_df[cluster_cols].to_numpy())

    elbow = []
    for k in range(2, 7):
        km = KMeans(n_clusters=k, n_init=10, random_state=42)
        km.fit(X_scaled)
        elbow.append({"k": k, "inertia": round(float(km.inertia_), 1)})

    final_km = KMeans(n_clusters=4, n_init=10, random_state=42)
    labels = final_km.fit_predict(X_scaled)
    sample_df["cluster"] = labels

    profiles = []
    for cid, grp in sample_df.groupby("cluster"):
        profiles.append(
            {
                "cluster_id": int(cid),
                "count": int(len(grp)),
                "share_pct": round(float(len(grp) / len(sample_df) * 100), 2),
                "lst_mean": round(float(grp["LST_C"].mean()), 2),
                "ndvi_mean": round(float(grp["NDVI"].mean()), 3),
                "ndbi_mean": round(float(grp["NDBI"].mean()), 3),
                "ndwi_mean": round(float(grp["NDWI"].mean()), 3),
                "elev_mean": round(float(grp["elevation_m"].mean()), 1),
                "top_cities": grp["city_display"].value_counts().head(3).to_dict(),
            }
        )

    # Sort clusters by mean LST_C ascending and assign descriptive labels
    profiles.sort(key=lambda r: r["lst_mean"])
    descriptive_names = [
        "Cool Water / Coastal Surface",
        "Vegetated / Highland Moderate",
        "Mixed Urban Surface",
        "Dense Built-Up / Arid High-Heat",
    ]
    for i, prof in enumerate(profiles):
        prof["profile_name"] = descriptive_names[i]

    return {
        "features_used": cluster_cols,
        "sample_size": int(len(sample_df)),
        "elbow_curve": elbow,
        "chosen_k": 4,
        "cluster_profiles": profiles,
    }


def run_ml_pipeline() -> dict[str, Any]:
    """Execute Phase 4 model training, evaluation, and artifact export."""
    df = pd.read_parquet(PROCESSED_DIR / "global_clean.parquet")
    indices = np.arange(len(df))

    # 1. Location-Grouped Split (80/20 without shared coordinates)
    gss = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)
    grp_train_idx, grp_test_idx = next(gss.split(indices, groups=df["location_id"]))
    grouped_eval = evaluate_protocol(
        df, grp_train_idx, grp_test_idx,
        protocol_name="Location-Grouped 80/20 Split (No Location Leakage)",
        save_models=True,
    )

    # 2. Later-Year Temporal Split (Train 2015-2023, Test 2024-2025)
    temp_train_idx = np.where(df["year"] <= 2023)[0]
    temp_test_idx = np.where(df["year"] >= 2024)[0]
    temporal_eval = evaluate_protocol(
        df, temp_train_idx, temp_test_idx,
        protocol_name="Later-Year Temporal Split (Train 2015–2023, Test 2024–2025)",
        save_models=False,
    )

    # 3. Standard Random 80/20 Split (Explicitly labeled comparison baseline)
    rand_train_idx, rand_test_idx = train_test_split(indices, test_size=0.20, random_state=42)
    random_eval = evaluate_protocol(
        df, rand_train_idx, rand_test_idx,
        protocol_name="Random 80/20 Split (Comparison Only — Repeated Locations Across Years)",
        save_models=False,
    )

    # Feature ranges & typical values for the interactive Prediction Lab
    feature_bounds = {
        feat: {
            "min": round(float(df[feat].quantile(0.01)), 3),
            "max": round(float(df[feat].quantile(0.99)), 3),
            "median": round(float(df[feat].median()), 3),
            "mean": round(float(df[feat].mean()), 3),
        }
        for feat in FEATURES
    }

    kmeans_res = run_kmeans_enhancement(df)

    # Select best model by Location-Grouped Test R^2
    best_model = max(grouped_eval["models"], key=lambda m: m["test_metrics"]["r2"])

    ml_report = {
        "target": TARGET,
        "features": FEATURES,
        "excluded_feature_note": "valid_observations is excluded from physical predictors because it measures satellite clear-sky sampling frequency rather than land surface properties.",
        "feature_bounds": feature_bounds,
        "best_model_key": best_model["model_key"],
        "best_model_name": best_model["model_name"],
        "protocols": {
            "location_grouped": grouped_eval,
            "temporal_holdout": temporal_eval,
            "random_split": random_eval,
        },
        "kmeans_clustering": kmeans_res,
    }

    ANALYTICS_DIR.mkdir(parents=True, exist_ok=True)
    (ANALYTICS_DIR / "ml_report.json").write_text(
        json.dumps(ml_report, indent=2), encoding="utf-8"
    )
    return ml_report


if __name__ == "__main__":
    rep = run_ml_pipeline()
    print(f"Best model (Location-Grouped): {rep['best_model_name']}")
    for m in rep["protocols"]["location_grouped"]["models"]:
        tm = m["test_metrics"]
        print(f"  {m['model_name']:28s} | Test RMSE={tm['rmse']:.3f} | MAE={tm['mae']:.3f} | R2={tm['r2']:.4f} | Time={m['train_time_sec']}s")
