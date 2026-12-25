import type Database from "better-sqlite3";

export interface SqlMigration {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
  readonly apply?: (db: Database.Database) => void;
}

export const INITIAL_MIGRATION: SqlMigration = {
  version: 1,
  name: "001_initial_astrogear_schema",
  sql: `
    CREATE TABLE IF NOT EXISTS brands (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      country_code TEXT NOT NULL,
      crawl_track TEXT NOT NULL,
      lifecycle_status TEXT NOT NULL,
      website_url TEXT,
      parent_group TEXT,
      replacement_brand_slug TEXT,
      notes TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS interface_ports (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      thread_standard TEXT NOT NULL,
      diameter_mm REAL,
      pitch_mm REAL,
      gender TEXT NOT NULL,
      notes TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS equipment_items (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      brand_id TEXT NOT NULL REFERENCES brands(id) ON DELETE RESTRICT ON UPDATE CASCADE,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      weight_kg REAL,
      price_usd REAL,
      price_eur REAL,
      price_jpy REAL,
      lifecycle_status TEXT NOT NULL,
      official_url TEXT,
      image_key TEXT,
      replacement_slugs_json TEXT NOT NULL,
      sku_hints_json TEXT,
      notes TEXT,
      provenance_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_equipment_items_category ON equipment_items(category);
    CREATE INDEX IF NOT EXISTS idx_equipment_items_brand_id ON equipment_items(brand_id);
    CREATE INDEX IF NOT EXISTS idx_equipment_items_lifecycle ON equipment_items(lifecycle_status);

    CREATE TABLE IF NOT EXISTS smart_telescope_specs (
      item_id TEXT PRIMARY KEY REFERENCES equipment_items(id) ON DELETE CASCADE ON UPDATE CASCADE,
      aperture_mm REAL NOT NULL,
      focal_length_mm REAL NOT NULL,
      focal_ratio REAL NOT NULL,
      sensor_name TEXT NOT NULL,
      sensor_width_mm REAL NOT NULL,
      sensor_height_mm REAL NOT NULL,
      pixel_size_um REAL NOT NULL,
      resolution_w INTEGER NOT NULL,
      resolution_h INTEGER NOT NULL,
      native_fov_w_deg REAL NOT NULL,
      native_fov_h_deg REAL NOT NULL,
      supports_mosaic INTEGER NOT NULL,
      max_mosaic_fov_w_deg REAL,
      max_mosaic_fov_h_deg REAL,
      battery_hours REAL,
      built_in_filters_json TEXT NOT NULL,
      eq_mode_supported INTEGER NOT NULL,
      total_weight_kg REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ota_specs (
      item_id TEXT PRIMARY KEY REFERENCES equipment_items(id) ON DELETE CASCADE ON UPDATE CASCADE,
      optical_design TEXT NOT NULL,
      aperture_mm REAL NOT NULL,
      focal_length_mm REAL NOT NULL,
      focal_ratio REAL NOT NULL,
      image_circle_mm REAL NOT NULL,
      tube_length_mm REAL NOT NULL,
      backfocus_mode TEXT NOT NULL,
      native_backfocus_mm REAL,
      conditional_reducer_slugs_json TEXT NOT NULL,
      reduced_backfocus_mm REAL,
      rear_port_id TEXT NOT NULL REFERENCES interface_ports(id) ON DELETE RESTRICT ON UPDATE CASCADE,
      focuser_size_in REAL
    );

    CREATE TABLE IF NOT EXISTS mount_specs (
      item_id TEXT PRIMARY KEY REFERENCES equipment_items(id) ON DELETE CASCADE ON UPDATE CASCADE,
      drive_type TEXT NOT NULL,
      mount_head_weight_kg REAL NOT NULL,
      rated_payload_kg REAL,
      recommended_photo_ratio_min REAL,
      recommended_photo_ratio_max REAL,
      harmonic_no_cw_kg REAL,
      harmonic_with_cw_kg REAL,
      max_counterweight_kg REAL,
      max_torque_nm REAL,
      tripod_required INTEGER NOT NULL,
      periodic_error_arcsec REAL,
      goto_supported INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS camera_specs (
      item_id TEXT PRIMARY KEY REFERENCES equipment_items(id) ON DELETE CASCADE ON UPDATE CASCADE,
      camera_type TEXT NOT NULL,
      color_type TEXT NOT NULL,
      sensor_name TEXT NOT NULL,
      sensor_width_mm REAL NOT NULL,
      sensor_height_mm REAL NOT NULL,
      diagonal_mm REAL NOT NULL,
      resolution_w INTEGER NOT NULL,
      resolution_h INTEGER NOT NULL,
      pixel_size_um REAL NOT NULL,
      bit_depth INTEGER NOT NULL,
      qe_peak_pct REAL,
      flange_distance_mm REAL NOT NULL,
      has_removable_tilt_plate INTEGER NOT NULL,
      flange_without_tilt_mm REAL,
      front_port_id TEXT NOT NULL REFERENCES interface_ports(id) ON DELETE RESTRICT ON UPDATE CASCADE,
      backfocus_notes TEXT
    );

    CREATE TABLE IF NOT EXISTS optical_accessory_specs (
      item_id TEXT PRIMARY KEY REFERENCES equipment_items(id) ON DELETE CASCADE ON UPDATE CASCADE,
      accessory_type TEXT NOT NULL,
      magnification_factor REAL,
      target_backfocus_override_mm REAL,
      optical_length_mm REAL NOT NULL,
      front_port_id TEXT NOT NULL REFERENCES interface_ports(id) ON DELETE RESTRICT ON UPDATE CASCADE,
      rear_port_id TEXT NOT NULL REFERENCES interface_ports(id) ON DELETE RESTRICT ON UPDATE CASCADE,
      compatible_ota_slugs_json TEXT NOT NULL,
      is_spacer_library_item INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS filter_specs (
      item_id TEXT PRIMARY KEY REFERENCES equipment_items(id) ON DELETE CASCADE ON UPDATE CASCADE,
      filter_type TEXT NOT NULL,
      size_spec TEXT NOT NULL,
      thickness_mm REAL NOT NULL,
      refractive_index REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS optical_rule_overrides (
      id TEXT PRIMARY KEY,
      ota_slug TEXT NOT NULL REFERENCES equipment_items(slug) ON DELETE CASCADE ON UPDATE CASCADE,
      accessory_slug TEXT REFERENCES equipment_items(slug) ON DELETE CASCADE ON UPDATE CASCADE,
      camera_slug TEXT REFERENCES equipment_items(slug) ON DELETE CASCADE ON UPDATE CASCADE,
      override_type TEXT NOT NULL,
      target_backfocus_mm REAL,
      allow_connection INTEGER,
      reason TEXT NOT NULL,
      provenance_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      field_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      source_type TEXT NOT NULL,
      verified_at TEXT NOT NULL,
      confidence TEXT NOT NULL,
      note TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sources_entity ON sources(entity_type, entity_id);

    CREATE TABLE IF NOT EXISTS assets (
      sha256 TEXT PRIMARY KEY,
      asset_key TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      width INTEGER,
      height INTEGER,
      byte_size INTEGER NOT NULL,
      local_path TEXT NOT NULL,
      source_url TEXT,
      created_at TEXT NOT NULL
    );
  `,
};
