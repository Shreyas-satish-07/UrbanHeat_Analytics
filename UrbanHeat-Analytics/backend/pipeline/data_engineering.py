"""
Phase 2 — Data Engineering Pipeline for UrbanHeat Analytics.

Loads the original CSV files without modifying them, validates schemas and
constraints, demonstrates Pandas/NumPy data wrangling (DEV Units 1, 2, 5),
separates the global 10-city panel from the 25 km Bengaluru case study, and
exports clean Parquet datasets plus an audit report JSON.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_GLOBAL_DIR = PROJECT_ROOT / "data" / "global"
DATA_BLR_DIR = PROJECT_ROOT / "data" / "bengaluru"
PROCESSED_DIR = PROJECT_ROOT / "data_processed"

GLOBAL_COLUMNS = [
    "city",
    "country",
    "year",
    "latitude",
    "longitude",
    "LST_C",
    "NDVI",
    "NDBI",
    "NDWI",
    "elevation_m",
    "valid_observations",
]

# General climate classification context for the 10 study cities
CITY_METADATA: dict[str, dict[str, Any]] = {
    "Bengaluru": {"display": "Bengaluru", "climate_zone": "Tropical Savanna", "coastal": False, "lat": 12.9716, "lon": 77.5946},
    "Chennai": {"display": "Chennai", "climate_zone": "Tropical Wet & Dry", "coastal": True, "lat": 13.0827, "lon": 80.2707},
    "Delhi": {"display": "Delhi", "climate_zone": "Semi-Arid / Subtropical", "coastal": False, "lat": 28.6139, "lon": 77.2090},
    "Dubai": {"display": "Dubai", "climate_zone": "Hot Arid Desert", "coastal": True, "lat": 25.2048, "lon": 55.2708},
    "Hyderabad": {"display": "Hyderabad", "climate_zone": "Semi-Arid", "coastal": False, "lat": 17.3850, "lon": 78.4867},
    "London": {"display": "London", "climate_zone": "Temperate Maritime", "coastal": False, "lat": 51.5072, "lon": -0.1276},
    "Mumbai": {"display": "Mumbai", "climate_zone": "Tropical Monsoon", "coastal": True, "lat": 19.0760, "lon": 72.8777},
    "New_York": {"display": "New York", "climate_zone": "Humid Subtropical", "coastal": True, "lat": 40.7128, "lon": -74.0060},
    "Singapore": {"display": "Singapore", "climate_zone": "Tropical Rainforest", "coastal": True, "lat": 1.3521, "lon": 103.8198},
    "Tokyo": {"display": "Tokyo", "climate_zone": "Humid Subtropical", "coastal": True, "lat": 35.6895, "lon": 139.6917},
}


def make_location_id(city_series: pd.Series, lat_series: pd.Series, lon_series: pd.Series) -> pd.Series:
    """Create a stable location key from city and coordinates rounded to 6 decimals."""
    return (
        city_series.astype(str)
        + "_"
        + lat_series.round(6).map(lambda v: f"{v:.6f}")
        + "_"
        + lon_series.round(6).map(lambda v: f"{v:.6f}")
    )


def add_derived_columns(df: pd.DataFrame, is_global: bool = True) -> pd.DataFrame:
    """Add student-friendly derived variables (Unit 1, Unit 2, Unit 5 concepts)."""
    out = df.copy()

    # Unit 5: String manipulation for clean display names
    out["city_display"] = out["city"].astype(str).str.replace("_", " ", regex=False)
    out["climate_zone"] = out["city"].map(lambda c: CITY_METADATA[c]["climate_zone"])
    out["is_coastal_city"] = out["city"].map(lambda c: CITY_METADATA[c]["coastal"])

    # Approximate NDWI water classification (clearly documented as approximate)
    out["surface_class"] = np.where(out["NDWI"] > 0.0, "Water (NDWI > 0)", "Land (NDWI <= 0)")

    # Unit 2: Discretization — Equal-width binning on LST_C
    lst_min = float(out["LST_C"].min())
    lst_max = float(out["LST_C"].max())
    ew_edges = np.linspace(lst_min - 1e-6, lst_max + 1e-6, 5)
    out["heat_tier_ew"] = pd.cut(
        out["LST_C"],
        bins=ew_edges,
        labels=["Low", "Moderate", "High", "Extreme"],
    ).astype(str)

    # Unit 2: Discretization — Equal-frequency (quartile) binning on LST_C
    out["heat_tier_ef"] = pd.qcut(
        out["LST_C"],
        q=4,
        labels=["Q1 Coolest", "Q2 Moderate", "Q3 Warm", "Q4 Hottest"],
    ).astype(str)

    out["location_id"] = make_location_id(out["city"], out["latitude"], out["longitude"])

    if is_global:
        year_counts = out.groupby("location_id")["year"].transform("nunique")
        out["years_observed"] = year_counts.astype("int16")
        out["all_11_years"] = year_counts == 11

    return out


def validate_and_build_global() -> tuple[pd.DataFrame, dict[str, Any]]:
    """Ingest, validate, and clean the 10 global city CSV files."""
    csv_files = sorted(DATA_GLOBAL_DIR.glob("*_2015_2025.csv"))
    test_file = DATA_GLOBAL_DIR / "UrbanHeat_Bengaluru_test.csv"

    if len(csv_files) != 10:
        raise FileNotFoundError(f"Expected 10 global city CSVs, found {len(csv_files)}")

    file_inventory = []
    frames = []

    for path in csv_files:
        df = pd.read_csv(path)
        if list(df.columns) != GLOBAL_COLUMNS:
            raise ValueError(f"Schema mismatch in {path.name}: {list(df.columns)}")

        missing_count = int(df.isna().sum().sum())
        exact_dups = int(df.duplicated().sum())
        if missing_count != 0 or exact_dups != 0:
            raise ValueError(f"Unexpected nulls ({missing_count}) or dups ({exact_dups}) in {path.name}")

        frames.append(df)
        file_inventory.append(
            {
                "file": path.name,
                "size_bytes": int(path.stat().st_size),
                "rows": int(len(df)),
                "cols": int(df.shape[1]),
                "missing": missing_count,
                "duplicates": exact_dups,
                "city": str(df["city"].iloc[0]),
                "country": str(df["country"].iloc[0]),
            }
        )

    # Unit 5: Combining datasets via pd.concat
    combined = pd.concat(frames, ignore_index=True)

    # Validate spectral ranges & observation threshold
    for idx_col in ["NDVI", "NDBI", "NDWI"]:
        if (combined[idx_col] < -1.0).any() or (combined[idx_col] > 1.0).any():
            raise ValueError(f"{idx_col} outside [-1, 1] physical bounds")
    if (combined["valid_observations"] < 3).any():
        raise ValueError("Found row with valid_observations < 3")

    # Verify exclusion of test file
    test_check = {"present": test_file.exists(), "excluded_from_global": True}
    if test_file.exists():
        test_df = pd.read_csv(test_file)
        blr_2015 = combined[(combined["city"] == "Bengaluru") & (combined["year"] == 2015)]
        merged = pd.merge(
            test_df,
            blr_2015,
            on=["city", "country", "year", "latitude", "longitude"],
            suffixes=("_test", "_global"),
        )
        test_check.update(
            {
                "file": test_file.name,
                "rows": int(len(test_df)),
                "matched_rows_in_blr_2015": int(len(merged)),
                "max_lst_diff": float((merged["LST_C_test"] - merged["LST_C_global"]).abs().max()),
            }
        )

    # Unit 2: Ensure clean data types
    combined["year"] = combined["year"].astype("int16")
    combined["elevation_m"] = combined["elevation_m"].astype("int16")
    combined["valid_observations"] = combined["valid_observations"].astype("int16")
    for col in ["latitude", "longitude", "LST_C", "NDVI", "NDBI", "NDWI"]:
        combined[col] = combined[col].astype("float64")

    enriched = add_derived_columns(combined, is_global=True)

    summary = {
        "total_rows": int(len(enriched)),
        "total_columns_raw": len(GLOBAL_COLUMNS),
        "total_columns_enriched": int(enriched.shape[1]),
        "cities": int(enriched["city"].nunique()),
        "countries": int(enriched["country"].nunique()),
        "years": sorted([int(y) for y in enriched["year"].unique()]),
        "city_year_combinations": int(enriched.groupby(["city", "year"]).ngroups),
        "unique_locations": int(enriched["location_id"].nunique()),
        "locations_all_11_years": int(enriched.loc[enriched["all_11_years"], "location_id"].nunique()),
        "missing_values": int(enriched.isna().sum().sum()),
        "exact_duplicates": int(enriched.duplicated().sum()),
        "files": file_inventory,
        "test_file_verification": test_check,
    }
    return enriched, summary


def validate_and_build_bengaluru() -> tuple[pd.DataFrame, dict[str, Any]]:
    """Ingest, deduplicate, and harmonize the separate 2015/2020/2025 Bengaluru study."""
    year_files = [
        (2015, DATA_BLR_DIR / "Urban_Heat_Bengaluru_2015.csv"),
        (2020, DATA_BLR_DIR / "Urban_Heat_Bengaluru_2020.csv"),
        (2025, DATA_BLR_DIR / "Urban_Heat_Bengaluru_2025.csv"),
    ]

    keep_cols = ["latitude", "longitude", "LST_C", "NDVI", "NDBI", "NDWI", "elevation_m"]
    audit_files = []
    cleaned_frames = []

    for yr, path in year_files:
        raw_df = pd.read_csv(path)
        raw_rows = int(len(raw_df))
        raw_cols = list(raw_df.columns)
        exact_dups = int(raw_df.duplicated().sum())
        coord_dups = int(raw_df.duplicated(subset=["latitude", "longitude"]).sum())

        # Drop GEE export artifact columns (system:index, .geo) if present and deduplicate coordinates
        clean_df = raw_df[keep_cols].copy()
        clean_df = clean_df.drop_duplicates(subset=["latitude", "longitude"], keep="first").reset_index(drop=True)
        clean_df["city"] = "Bengaluru"
        clean_df["country"] = "India"
        clean_df["year"] = np.int16(yr)
        clean_df["elevation_m"] = clean_df["elevation_m"].astype("int16")

        cleaned_frames.append(clean_df)
        audit_files.append(
            {
                "file": path.name,
                "year": yr,
                "size_bytes": int(path.stat().st_size),
                "raw_rows": raw_rows,
                "raw_cols": raw_cols,
                "exact_row_duplicates": exact_dups,
                "coordinate_duplicates_removed": coord_dups,
                "clean_rows": int(len(clean_df)),
                "missing_values": int(clean_df.isna().sum().sum()),
            }
        )

    blr = pd.concat(cleaned_frames, ignore_index=True)
    blr = add_derived_columns(blr, is_global=False)

    # Track matched locations across 2015, 2020, and 2025
    yr_counts = blr.groupby("location_id")["year"].transform("nunique")
    blr["years_observed"] = yr_counts.astype("int16")
    blr["matched_all_3"] = yr_counts == 3

    summary = {
        "raw_total_rows": sum(f["raw_rows"] for f in audit_files),
        "clean_total_rows": int(len(blr)),
        "duplicates_removed_total": sum(f["coordinate_duplicates_removed"] for f in audit_files),
        "unique_locations": int(blr["location_id"].nunique()),
        "matched_all_3_years_locations": int(blr.loc[blr["matched_all_3"], "location_id"].nunique()),
        "radius_note": "~25 km buffer around Bengaluru center (distinct from 15 km global dataset; kept strictly separate)",
        "files": audit_files,
    }
    return blr, summary


def run_data_engineering() -> dict[str, Any]:
    """Execute full Phase 2 data engineering and persist clean Parquet outputs."""
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

    global_df, global_summary = validate_and_build_global()
    blr_df, blr_summary = validate_and_build_bengaluru()

    global_parquet = PROCESSED_DIR / "global_clean.parquet"
    blr_parquet = PROCESSED_DIR / "bengaluru_study.parquet"

    global_df.to_parquet(global_parquet, index=False, compression="zstd")
    blr_df.to_parquet(blr_parquet, index=False, compression="zstd")

    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "global_dataset": global_summary,
        "bengaluru_case_study": blr_summary,
        "artifacts": {
            "global_parquet": str(global_parquet.relative_to(PROJECT_ROOT)),
            "global_parquet_bytes": int(global_parquet.stat().st_size),
            "bengaluru_parquet": str(blr_parquet.relative_to(PROJECT_ROOT)),
            "bengaluru_parquet_bytes": int(blr_parquet.stat().st_size),
        },
    }

    report_path = PROCESSED_DIR / "validation_report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    result = run_data_engineering()
    print(f"Global clean rows: {result['global_dataset']['total_rows']:,}")
    print(f"Global Parquet size: {result['artifacts']['global_parquet_bytes'] / (1024*1024):.2f} MB")
    print(f"Bengaluru clean rows: {result['bengaluru_case_study']['clean_total_rows']:,} "
          f"(removed {result['bengaluru_case_study']['duplicates_removed_total']} coordinate duplicates)")
    print(f"Saved validation report to data_processed/validation_report.json")
