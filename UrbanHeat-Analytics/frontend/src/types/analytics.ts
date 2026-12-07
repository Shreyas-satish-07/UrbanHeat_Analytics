export interface CitySummary {
  city: string;
  city_display: string;
  country: string;
  climate_zone: string;
  is_coastal: boolean;
  observations: number;
  unique_locations: number;
  all_11_yr_locations: number;
  water_pct: number;
  land_observations: number;
  lst_mean: number;
  lst_median: number;
  lst_std: number;
  lst_q1: number;
  lst_q3: number;
  lst_iqr: number;
  lst_whisker_low: number;
  lst_whisker_high: number;
  lst_min: number;
  lst_max: number;
  lst_ci95: number;
  ndvi_mean: number;
  ndbi_mean: number;
  ndwi_mean: number;
  elevation_mean: number;
  valid_obs_mean: number;
  land_lst_mean: number;
  land_ndvi_mean: number;
}

export interface WaterFilterComparison {
  city: string;
  city_display: string;
  n_all: number;
  n_land: number;
  n_water: number;
  water_pct: number;
  pearson_ndvi_lst_all: number;
  pearson_ndvi_lst_land: number;
  spearman_ndvi_lst_all: number;
  spearman_ndvi_lst_land: number;
  pearson_ndbi_lst_all: number;
  pearson_ndbi_lst_land: number;
  pearson_ndwi_lst_all: number;
  pearson_elev_lst_all: number;
  mean_lst_water: number | null;
  mean_lst_land: number;
}

export interface AnnualPoint {
  city: string;
  city_display: string;
  year: number;
  observations: number;
  lst_mean: number;
  lst_median: number;
  lst_std: number;
  land_lst_mean: number;
  ndvi_mean: number;
  ndbi_mean: number;
  ndwi_mean: number;
  valid_obs_mean: number;
  anomaly_vs_11yr_mean: number;
  yoy_change: number | null;
  rolling_3yr_mean: number;
  matched_lst_mean: number;
}

export interface SpatialPack {
  city: string;
  year: number;
  count: number;
  lat: number[];
  lon: number[];
  lst: number[];
  ndvi: number[];
  ndbi: number[];
  ndwi: number[];
  elev: number[];
  obs?: number[];
}

export interface ModelMetrics {
  mae: number;
  mse: number;
  rmse: number;
  r2: number;
}

export interface ModelEntry {
  model_key: string;
  model_name: string;
  train_metrics: ModelMetrics;
  test_metrics: ModelMetrics;
  train_time_sec: number;
  inference_time_ms: number;
  feature_importance: {
    feature: string;
    importance: number;
    standardized_coef: number | null;
  }[];
}
