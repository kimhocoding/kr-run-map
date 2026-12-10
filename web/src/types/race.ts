export type RaceCategory = "road" | "trail";

export type RaceStatus =
  | "predicted"
  | "announced"
  | "upcoming"
  | "open"
  | "closed"
  | "finished"
  | "unconfirmed_expired";

export type RegAvailability =
  | "verified_open"
  | "early_closed"
  | "partial_closed"
  | "period_closed"
  | "check_official"
  | "unknown";

export interface RaceDistance {
  label: string;
  km: number;
  elevation_gain_m?: number | null;
  cutoff_hours?: number | null;
  fee_krw?: number | null;
  course_file?: string | null;
}

export interface RaceLocation {
  region: string;
  city: string;
  venue: string;
  lat: number;
  lng: number;
}

export interface PrevYearRef {
  event_date?: string | null;
  reg_start?: string | null;
}

export interface RaceEdition {
  id: string;
  series_id: string;
  name: string;
  category: RaceCategory;
  status: RaceStatus;
  confirmed_open?: boolean;
  force_closed?: boolean;
  reg_availability?: RegAvailability;
  reg_availability_note?: string | null;
  reg_checked_at?: string | null;
  is_predicted: boolean;
  is_recurring: boolean;
  event_date: string;
  event_end_date?: string | null;
  reg_start?: string | null;
  reg_end?: string | null;
  prev_year_ref?: PrevYearRef | null;
  location: RaceLocation;
  distances: RaceDistance[];
  certifications: string[];
  official_url: string;
  course_map_url?: string | null;
  course_summary?: string | null;
  has_gpx: boolean;
  gpx_basis: "current_year" | "prev_year" | "none";
  sources: string[];
  last_verified_at: string;
  organizer?: string | null;
}

export interface CourseCheckpoint {
  name: string;
  km: number;
  lat: number;
  lng: number;
  cutoff?: string;
}

export interface CourseData {
  course_id: string;
  basis: "current_year" | "prev_year";
  total_km: number;
  elevation_gain_m: number;
  elevation_loss_m: number;
  max_elevation_m: number;
  min_elevation_m: number;
  /** Each tuple: [lat, lng, ele_m, cum_km] */
  points: [number, number, number, number][];
  checkpoints: CourseCheckpoint[];
}

export interface SyncMeta {
  updated_at: string;
  total_races: number;
  gpx_races: number;
  course_files: number;
  status_counts: Record<string, number>;
  category_counts: Record<string, number>;
  sources: Record<string, string>;
}

export type DistanceBucket = "all" | "5k" | "10k" | "half" | "full" | "ultra";
export type PeriodFilter = "all" | "this_month" | "next_month" | "spring" | "summer" | "autumn" | "winter";
export type SortOption = "date_asc" | "reg_urgent" | "nearest";
export type MapLayerMode = "normal" | "terrain";

export type ScheduleTab = "all" | "confirmed" | "open" | "predicted";

export interface FilterState {
  query: string;
  scheduleTab: ScheduleTab;
  category: "all" | RaceCategory;
  region: string;
  statuses: RaceStatus[];
  includePredicted: boolean;
  includeClosed: boolean;
  includeFinished: boolean;
  distanceBucket: DistanceBucket;
  period: PeriodFilter;
  onlyGpx: boolean;
  onlyCertified: boolean;
  sortBy: SortOption;
}

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}
