# UrbanHeat Analytics — Classroom Presentation & Viva Guide

This guide explains every concept, formula, workflow step, and machine learning model in **UrbanHeat Analytics** in clear undergraduate language so every team member can present confidently.

---

## 1. Project Summary in 30 Seconds
- **Goal:** Understand how vegetation (`NDVI`), built-up surfaces (`NDBI`), water (`NDWI`), and terrain elevation (`elevation_m`) relate to Land Surface Temperature (`LST_C`) across **10 cities over 11 years (2015–2025)**, and estimate `LST_C` using explainable machine learning.
- **Data:** `537,714` global satellite observations (USGS Landsat 8 + NASA SRTM via Google Earth Engine) plus a separate `54,767`-row Bengaluru 25 km case study (`2015`, `2020`, `2025`).
- **SDGs:** Primary **SDG 11** (Sustainable Cities and Communities), supported by **SDG 13** (Climate Action) and **SDG 15** (Life on Land).

---

## 2. How Each Feature Works (What, Why, Formula, Example, Code)

### A. Data Validation & Deduplication (DEV Unit 2 & Unit 5)
- **What it does:** Checks schemas, missing values, physical index ranges (`[-1, +1]`), excludes the duplicate test export (`UrbanHeat_Bengaluru_test.csv`), and removes duplicate `(latitude, longitude)` rows from the Bengaluru case study (`91` in 2015, `91` in 2020, `51` in 2025).
- **Why it is used:** Duplicate coordinates distort averages and leak identical samples across train/test splits.
- **Python Code (`backend/pipeline/data_engineering.py`):**
  ```python
  clean_df = raw_df.drop_duplicates(subset=["latitude", "longitude"], keep="first")
  combined = pd.concat(frames, ignore_index=True)
  ```

### B. Discretization & Binning (DEV Unit 2)
- **What it does:** Converts continuous `LST_C` into 4 ordinal tiers (`Low`, `Moderate`, `High`, `Extreme`) using two methods:
  - **Equal-Width (`pd.cut`):** Divides `[min, max]` into 4 equal temperature spans.
  - **Equal-Frequency (`pd.qcut`):** Divides sorted rows into 4 quartiles of equal size (~25% each).
- **Worked Example:** With `LST_C` ranging from `3.78 °C` to `56.24 °C`, equal-width bins span `~13.1 °C` each, placing most urban observations in `Moderate` and `High`.

### C. Maximum Likelihood Estimation (MLE) (DEV Unit 2)
- **What it does:** Finds the Normal distribution parameters `μ̂` and `σ̂` that maximize the likelihood of observing our `LST_C` data.
- **Simple Formula:**
  - `μ̂ = (1/n) Σ xᵢ` (`33.17 °C`)
  - `σ̂ = √[(1/n) Σ (xᵢ - μ̂)²]` (`7.14 °C`)

### D. Outliers — Why We Do NOT Automatically Delete Them (DEV Unit 2)
- **IQR Rule:** Values outside `[Q1 - 1.5·IQR, Q3 + 1.5·IQR]`.
- **Z-Score Rule:** Values with `|x - μ| / σ > 3`.
- **Why we keep them:** Bengaluru's `892 m` average elevation flags `80,546` elevation "outliers" compared to sea-level coastal cities (`Dubai`, `Mumbai`, `Chennai`). Deleting them would delete real geography!

### E. Signature Discovery: NDWI Water-Filtering Comparison (DEV Unit 3)
- **What it does:** Compares `NDVI` vs `LST_C` correlations **before** and **after** filtering approximate water pixels (`NDWI > 0`).
- **Simple Explanation:** In coastal cities like **Mumbai** (`37.9%` water) and **Chennai** (`40.7%` water), ocean/bay pixels have negative `NDVI` and cool water temperatures. Pooling water + land tricks Pearson correlation into turning **positive** (`r = +0.610` in Mumbai). Once water pixels (`NDWI > 0`) are removed, the true vegetation cooling association appears (`r = -0.644` in Mumbai, negative in all 10 cities).
- **Important Note:** `NDWI > 0` is an approximate spectral rule, and correlation does not establish causation.

### F. Time Series Analysis (DEV Unit 3)
- **What it does:** Tracks annual medians (2015–2025), Year-over-Year (`YoY`) changes (`LST_t - LST_{t-1}`), 3-year rolling averages, multi-year resampling (`2015–2017`, `2018–2021`, `2022–2025`), and matched-site persistence across the `45,855` locations observed in all 11 years.
- **Limitation:** Eleven annual snapshots cannot be used to claim long-term climate change or produce multi-decade forecasts.

### G. Machine Learning Regression & Leakage Prevention (Scikit-learn)
- **Models Compared:**
  1. **Multiple Linear Regression:** Fits `LST_C = β₀ + β₁·NDVI + β₂·NDBI + β₃·NDWI + β₄·elevation_m`. Fast (`0.11s`), transparent, but struggles with non-linear water/climate curves (`Test R² = 0.203`).
  2. **Decision Tree Regression:** Splits data recursively using `if-else` rules on indices and elevation (`Test R² = 0.477`, `RMSE = 5.15 °C`).
  3. **Random Forest Regression:** Averages 60 decision trees trained on bootstrapped subsets (`Test R² = 0.526`, `RMSE = 4.90 °C`, `MAE = 3.46 °C`).
- **Why Location-Grouped Splitting Matters:** The same coordinates repeat across all 11 years. A random 80/20 split leaks identical locations across train and test. Grouping by `location_id` tests generalization to **unseen locations**, while the **Later-Year Split (Train 2015–2023, Test 2024–2025)** tests generalization across time.
- **Evaluation Formulas:**
  - `MAE = (1/n) Σ |yᵢ - ŷᵢ|`
  - `MSE = (1/n) Σ (yᵢ - ŷᵢ)²`
  - `RMSE = √MSE`
  - `R² = 1 - [Σ (yᵢ - ŷᵢ)² / Σ (yᵢ - ȳ)²]`
