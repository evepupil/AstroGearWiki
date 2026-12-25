import {
  BrandSchema,
  CatalogDatasetSchema,
  CatalogItemSchema,
  InterfacePortSchema,
  OpticalRuleOverrideSchema,
  validateCatalogDatasetIntegrity,
  type Brand,
  type CatalogDataset,
  type CatalogItem,
  type EquipmentCategory,
  type InterfacePort,
  type LifecycleStatus,
  type OpticalRuleOverride,
  type Provenance,
} from "@astrogear/catalog";
import type { SqliteDatabase } from "../db.js";

function nowIso(): string {
  return new Date().toISOString();
}

export function upsertBrands(db: SqliteDatabase, brands: readonly Brand[]): number {
  const validated = brands.map((brand) => BrandSchema.parse(brand));
  const stmt = db.prepare(`
    INSERT INTO brands (
      id, slug, name, country_code, crawl_track, lifecycle_status,
      website_url, parent_group, replacement_brand_slug, notes, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      slug = excluded.slug,
      name = excluded.name,
      country_code = excluded.country_code,
      crawl_track = excluded.crawl_track,
      lifecycle_status = excluded.lifecycle_status,
      website_url = excluded.website_url,
      parent_group = excluded.parent_group,
      replacement_brand_slug = excluded.replacement_brand_slug,
      notes = excluded.notes,
      updated_at = excluded.updated_at
  `);

  const timestamp = nowIso();
  const tx = db.transaction((records: readonly Brand[]) => {
    for (const brand of records) {
      stmt.run(
        brand.id,
        brand.slug,
        brand.name,
        brand.countryCode,
        brand.crawlTrack,
        brand.lifecycleStatus,
        brand.websiteUrl ?? null,
        brand.parentGroup ?? null,
        brand.replacementBrandSlug ?? null,
        brand.notes ?? null,
        timestamp,
      );
    }
  });
  tx(validated);
  return validated.length;
}

export function upsertInterfacePorts(db: SqliteDatabase, ports: readonly InterfacePort[]): number {
  const validated = ports.map((port) => InterfacePortSchema.parse(port));
  const stmt = db.prepare(`
    INSERT INTO interface_ports (
      id, label, thread_standard, diameter_mm, pitch_mm, gender, notes, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      label = excluded.label,
      thread_standard = excluded.thread_standard,
      diameter_mm = excluded.diameter_mm,
      pitch_mm = excluded.pitch_mm,
      gender = excluded.gender,
      notes = excluded.notes,
      updated_at = excluded.updated_at
  `);

  const timestamp = nowIso();
  const tx = db.transaction((records: readonly InterfacePort[]) => {
    for (const port of records) {
      stmt.run(
        port.id,
        port.label,
        port.threadStandard,
        port.diameterMm ?? null,
        port.pitchMm ?? null,
        port.gender,
        port.notes ?? null,
        timestamp,
      );
    }
  });
  tx(validated);
  return validated.length;
}

function writeSourcesForEntity(
  db: SqliteDatabase,
  entityType: string,
  entityId: string,
  provenance: Provenance,
  timestamp: string,
): void {
  db.prepare("DELETE FROM sources WHERE entity_type = ? AND entity_id = ?").run(entityType, entityId);
  const insertSource = db.prepare(`
    INSERT INTO sources (
      id, entity_type, entity_id, field_name, source_url, source_type, verified_at, confidence, note, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertSource.run(
    `${entityType}:${entityId}:*`,
    entityType,
    entityId,
    "*",
    provenance.sourceUrl,
    provenance.sourceType,
    provenance.verifiedAt,
    provenance.confidence,
    provenance.notes ?? null,
    timestamp,
  );

  if (provenance.fieldSources !== undefined) {
    for (const [fieldName, fieldProv] of Object.entries(provenance.fieldSources)) {
      insertSource.run(
        `${entityType}:${entityId}:${fieldName}`,
        entityType,
        entityId,
        fieldName,
        fieldProv.sourceUrl,
        fieldProv.sourceType,
        fieldProv.verifiedAt,
        provenance.confidence,
        fieldProv.note ?? null,
        timestamp,
      );
    }
  }
}

function writeCatalogItemRow(db: SqliteDatabase, item: CatalogItem, timestamp: string): void {
  db.prepare(
    `
    INSERT INTO equipment_items (
      id, slug, brand_id, category, name, weight_kg, price_usd, price_eur, price_jpy,
      lifecycle_status, official_url, image_key, replacement_slugs_json, sku_hints_json,
      notes, provenance_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      slug = excluded.slug,
      brand_id = excluded.brand_id,
      category = excluded.category,
      name = excluded.name,
      weight_kg = excluded.weight_kg,
      price_usd = excluded.price_usd,
      price_eur = excluded.price_eur,
      price_jpy = excluded.price_jpy,
      lifecycle_status = excluded.lifecycle_status,
      official_url = excluded.official_url,
      image_key = COALESCE(excluded.image_key, equipment_items.image_key),
      replacement_slugs_json = excluded.replacement_slugs_json,
      sku_hints_json = excluded.sku_hints_json,
      notes = excluded.notes,
      provenance_json = excluded.provenance_json,
      updated_at = excluded.updated_at
  `,
  ).run(
    item.id,
    item.slug,
    item.brandId,
    item.category,
    item.name,
    item.weightKg ?? null,
    item.priceUsd ?? null,
    item.priceEur ?? null,
    item.priceJpy ?? null,
    item.lifecycleStatus,
    item.officialUrl ?? null,
    item.imageKey ?? null,
    JSON.stringify(item.replacementSlugs),
    item.skuHints !== undefined ? JSON.stringify(item.skuHints) : null,
    item.notes ?? null,
    JSON.stringify(item.provenance),
    timestamp,
  );

  // Clear stale spec rows from other categories in case an item changed category on re-ingest
  const specTables = [
    "smart_telescope_specs",
    "ota_specs",
    "mount_specs",
    "camera_specs",
    "optical_accessory_specs",
    "filter_specs",
  ] as const;

  const activeTableMap: Record<EquipmentCategory, (typeof specTables)[number]> = {
    smart_telescope: "smart_telescope_specs",
    ota: "ota_specs",
    mount: "mount_specs",
    camera: "camera_specs",
    optical_accessory: "optical_accessory_specs",
    filter: "filter_specs",
  };
  const targetTable = activeTableMap[item.category];
  for (const table of specTables) {
    if (table !== targetTable) {
      db.prepare(`DELETE FROM ${table} WHERE item_id = ?`).run(item.id);
    }
  }

  switch (item.category) {
    case "smart_telescope": {
      const s = item.specs;
      db.prepare(
        `
        INSERT INTO smart_telescope_specs (
          item_id, aperture_mm, focal_length_mm, focal_ratio, sensor_name,
          sensor_width_mm, sensor_height_mm, pixel_size_um, resolution_w, resolution_h,
          native_fov_w_deg, native_fov_h_deg, supports_mosaic, max_mosaic_fov_w_deg,
          max_mosaic_fov_h_deg, battery_hours, built_in_filters_json, eq_mode_supported, total_weight_kg
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(item_id) DO UPDATE SET
          aperture_mm = excluded.aperture_mm,
          focal_length_mm = excluded.focal_length_mm,
          focal_ratio = excluded.focal_ratio,
          sensor_name = excluded.sensor_name,
          sensor_width_mm = excluded.sensor_width_mm,
          sensor_height_mm = excluded.sensor_height_mm,
          pixel_size_um = excluded.pixel_size_um,
          resolution_w = excluded.resolution_w,
          resolution_h = excluded.resolution_h,
          native_fov_w_deg = excluded.native_fov_w_deg,
          native_fov_h_deg = excluded.native_fov_h_deg,
          supports_mosaic = excluded.supports_mosaic,
          max_mosaic_fov_w_deg = excluded.max_mosaic_fov_w_deg,
          max_mosaic_fov_h_deg = excluded.max_mosaic_fov_h_deg,
          battery_hours = excluded.battery_hours,
          built_in_filters_json = excluded.built_in_filters_json,
          eq_mode_supported = excluded.eq_mode_supported,
          total_weight_kg = excluded.total_weight_kg
      `,
      ).run(
        item.id,
        s.apertureMm,
        s.focalLengthMm,
        s.focalRatio,
        s.sensorName,
        s.sensorWidthMm,
        s.sensorHeightMm,
        s.pixelSizeUm,
        s.resolutionW,
        s.resolutionH,
        s.nativeFovWdeg,
        s.nativeFovHdeg,
        s.supportsMosaic ? 1 : 0,
        s.maxMosaicFovWdeg ?? null,
        s.maxMosaicFovHdeg ?? null,
        s.batteryHours ?? null,
        JSON.stringify(s.builtInFilters),
        s.eqModeSupported ? 1 : 0,
        s.totalWeightKg,
      );
      break;
    }
    case "ota": {
      const s = item.specs;
      db.prepare(
        `
        INSERT INTO ota_specs (
          item_id, optical_design, aperture_mm, focal_length_mm, focal_ratio,
          image_circle_mm, tube_length_mm, backfocus_mode, native_backfocus_mm,
          conditional_reducer_slugs_json, reduced_backfocus_mm, rear_port_id, focuser_size_in
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(item_id) DO UPDATE SET
          optical_design = excluded.optical_design,
          aperture_mm = excluded.aperture_mm,
          focal_length_mm = excluded.focal_length_mm,
          focal_ratio = excluded.focal_ratio,
          image_circle_mm = excluded.image_circle_mm,
          tube_length_mm = excluded.tube_length_mm,
          backfocus_mode = excluded.backfocus_mode,
          native_backfocus_mm = excluded.native_backfocus_mm,
          conditional_reducer_slugs_json = excluded.conditional_reducer_slugs_json,
          reduced_backfocus_mm = excluded.reduced_backfocus_mm,
          rear_port_id = excluded.rear_port_id,
          focuser_size_in = excluded.focuser_size_in
      `,
      ).run(
        item.id,
        s.opticalDesign,
        s.apertureMm,
        s.focalLengthMm,
        s.focalRatio,
        s.imageCircleMm,
        s.tubeLengthMm,
        s.backfocusMode,
        s.nativeBackfocusMm ?? null,
        JSON.stringify(s.conditionalReducerSlugs),
        s.reducedBackfocusMm ?? null,
        s.rearPortId,
        s.focuserSizeIn ?? null,
      );
      break;
    }
    case "mount": {
      const s = item.specs;
      db.prepare(
        `
        INSERT INTO mount_specs (
          item_id, drive_type, mount_head_weight_kg, rated_payload_kg,
          recommended_photo_ratio_min, recommended_photo_ratio_max,
          harmonic_no_cw_kg, harmonic_with_cw_kg, max_counterweight_kg,
          max_torque_nm, tripod_required, periodic_error_arcsec, goto_supported
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(item_id) DO UPDATE SET
          drive_type = excluded.drive_type,
          mount_head_weight_kg = excluded.mount_head_weight_kg,
          rated_payload_kg = excluded.rated_payload_kg,
          recommended_photo_ratio_min = excluded.recommended_photo_ratio_min,
          recommended_photo_ratio_max = excluded.recommended_photo_ratio_max,
          harmonic_no_cw_kg = excluded.harmonic_no_cw_kg,
          harmonic_with_cw_kg = excluded.harmonic_with_cw_kg,
          max_counterweight_kg = excluded.max_counterweight_kg,
          max_torque_nm = excluded.max_torque_nm,
          tripod_required = excluded.tripod_required,
          periodic_error_arcsec = excluded.periodic_error_arcsec,
          goto_supported = excluded.goto_supported
      `,
      ).run(
        item.id,
        s.driveType,
        s.mountHeadWeightKg,
        s.ratedPayloadKg ?? null,
        s.recommendedPhotoRatioMin ?? null,
        s.recommendedPhotoRatioMax ?? null,
        s.harmonicNoCwKg ?? null,
        s.harmonicWithCwKg ?? null,
        s.maxCounterweightKg ?? null,
        s.maxTorqueNm ?? null,
        s.tripodRequired ? 1 : 0,
        s.periodicErrorArcsec ?? null,
        s.gotoSupported ? 1 : 0,
      );
      break;
    }
    case "camera": {
      const s = item.specs;
      db.prepare(
        `
        INSERT INTO camera_specs (
          item_id, camera_type, color_type, sensor_name, sensor_width_mm,
          sensor_height_mm, diagonal_mm, resolution_w, resolution_h, pixel_size_um,
          bit_depth, qe_peak_pct, flange_distance_mm, has_removable_tilt_plate,
          flange_without_tilt_mm, front_port_id, front_port_without_tilt_id, backfocus_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(item_id) DO UPDATE SET
          camera_type = excluded.camera_type,
          color_type = excluded.color_type,
          sensor_name = excluded.sensor_name,
          sensor_width_mm = excluded.sensor_width_mm,
          sensor_height_mm = excluded.sensor_height_mm,
          diagonal_mm = excluded.diagonal_mm,
          resolution_w = excluded.resolution_w,
          resolution_h = excluded.resolution_h,
          pixel_size_um = excluded.pixel_size_um,
          bit_depth = excluded.bit_depth,
          qe_peak_pct = excluded.qe_peak_pct,
          flange_distance_mm = excluded.flange_distance_mm,
          has_removable_tilt_plate = excluded.has_removable_tilt_plate,
          flange_without_tilt_mm = excluded.flange_without_tilt_mm,
          front_port_id = excluded.front_port_id,
          front_port_without_tilt_id = excluded.front_port_without_tilt_id,
          backfocus_notes = excluded.backfocus_notes
      `,
      ).run(
        item.id,
        s.cameraType,
        s.colorType,
        s.sensorName,
        s.sensorWidthMm,
        s.sensorHeightMm,
        s.diagonalMm,
        s.resolutionW,
        s.resolutionH,
        s.pixelSizeUm,
        s.bitDepth,
        s.qePeakPct ?? null,
        s.flangeDistanceMm,
        s.hasRemovableTiltPlate ? 1 : 0,
        s.flangeWithoutTiltMm ?? null,
        s.frontPortId,
        s.frontPortWithoutTiltId ?? null,
        s.backfocusNotes ?? null,
      );
      break;
    }
    case "optical_accessory": {
      const s = item.specs;
      db.prepare(
        `
        INSERT INTO optical_accessory_specs (
          item_id, accessory_type, magnification_factor, target_backfocus_override_mm,
          optical_length_mm, front_port_id, rear_port_id, compatible_ota_slugs_json, is_spacer_library_item
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(item_id) DO UPDATE SET
          accessory_type = excluded.accessory_type,
          magnification_factor = excluded.magnification_factor,
          target_backfocus_override_mm = excluded.target_backfocus_override_mm,
          optical_length_mm = excluded.optical_length_mm,
          front_port_id = excluded.front_port_id,
          rear_port_id = excluded.rear_port_id,
          compatible_ota_slugs_json = excluded.compatible_ota_slugs_json,
          is_spacer_library_item = excluded.is_spacer_library_item
      `,
      ).run(
        item.id,
        s.accessoryType,
        s.magnificationFactor ?? null,
        s.targetBackfocusOverrideMm ?? null,
        s.opticalLengthMm,
        s.frontPortId,
        s.rearPortId,
        JSON.stringify(s.compatibleOtaSlugs),
        s.isSpacerLibraryItem ? 1 : 0,
      );
      break;
    }
    case "filter": {
      const s = item.specs;
      db.prepare(
        `
        INSERT INTO filter_specs (
          item_id, filter_type, size_spec, thickness_mm, refractive_index
        ) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(item_id) DO UPDATE SET
          filter_type = excluded.filter_type,
          size_spec = excluded.size_spec,
          thickness_mm = excluded.thickness_mm,
          refractive_index = excluded.refractive_index
      `,
      ).run(item.id, s.filterType, s.sizeSpec, s.thicknessMm, s.refractiveIndex);
      break;
    }
  }

  writeSourcesForEntity(db, "equipment_item", item.id, item.provenance, timestamp);
}

export function upsertCatalogItem(db: SqliteDatabase, item: CatalogItem): void {
  const validated = CatalogItemSchema.parse(item);
  const timestamp = nowIso();
  const tx = db.transaction((record: CatalogItem) => {
    writeCatalogItemRow(db, record, timestamp);
  });
  tx(validated);
}

export function upsertRuleOverrides(db: SqliteDatabase, overrides: readonly OpticalRuleOverride[]): number {
  const validated = overrides.map((rule) => OpticalRuleOverrideSchema.parse(rule));
  const stmt = db.prepare(`
    INSERT INTO optical_rule_overrides (
      id, ota_slug, accessory_slug, camera_slug, override_type,
      target_backfocus_mm, allow_connection, reason, provenance_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      ota_slug = excluded.ota_slug,
      accessory_slug = excluded.accessory_slug,
      camera_slug = excluded.camera_slug,
      override_type = excluded.override_type,
      target_backfocus_mm = excluded.target_backfocus_mm,
      allow_connection = excluded.allow_connection,
      reason = excluded.reason,
      provenance_json = excluded.provenance_json,
      updated_at = excluded.updated_at
  `);

  const timestamp = nowIso();
  const tx = db.transaction((records: readonly OpticalRuleOverride[]) => {
    for (const rule of records) {
      stmt.run(
        rule.id,
        rule.otaSlug,
        rule.accessorySlug ?? null,
        rule.cameraSlug ?? null,
        rule.overrideType,
        rule.targetBackfocusMm ?? null,
        rule.allowConnection === undefined || rule.allowConnection === null ? null : rule.allowConnection ? 1 : 0,
        rule.reason,
        JSON.stringify(rule.provenance),
        timestamp,
      );
      writeSourcesForEntity(db, "optical_rule_override", rule.id, rule.provenance, timestamp);
    }
  });
  tx(validated);
  return validated.length;
}

export interface IngestSummary {
  readonly brandsUpserted: number;
  readonly interfacePortsUpserted: number;
  readonly itemsUpserted: number;
  readonly ruleOverridesUpserted: number;
}

export function ingestCatalogDataset(db: SqliteDatabase, dataset: CatalogDataset): IngestSummary {
  const validated = CatalogDatasetSchema.parse(dataset);
  const integrityIssues = validateCatalogDatasetIntegrity(validated).filter((issue) => issue.severity === "error");
  if (integrityIssues.length > 0) {
    const details = integrityIssues.map((issue) => `[${issue.code}] ${issue.path}: ${issue.message}`).join("\n");
    throw new Error(`Catalog dataset integrity validation failed:\n${details}`);
  }

  const timestamp = nowIso();
  const tx = db.transaction(() => {
    const brandStmt = db.prepare(`
      INSERT INTO brands (
        id, slug, name, country_code, crawl_track, lifecycle_status,
        website_url, parent_group, replacement_brand_slug, notes, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        slug = excluded.slug,
        name = excluded.name,
        country_code = excluded.country_code,
        crawl_track = excluded.crawl_track,
        lifecycle_status = excluded.lifecycle_status,
        website_url = excluded.website_url,
        parent_group = excluded.parent_group,
        replacement_brand_slug = excluded.replacement_brand_slug,
        notes = excluded.notes,
        updated_at = excluded.updated_at
    `);
    for (const brand of validated.brands) {
      brandStmt.run(
        brand.id,
        brand.slug,
        brand.name,
        brand.countryCode,
        brand.crawlTrack,
        brand.lifecycleStatus,
        brand.websiteUrl ?? null,
        brand.parentGroup ?? null,
        brand.replacementBrandSlug ?? null,
        brand.notes ?? null,
        timestamp,
      );
    }

    const portStmt = db.prepare(`
      INSERT INTO interface_ports (
        id, label, thread_standard, diameter_mm, pitch_mm, gender, notes, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        label = excluded.label,
        thread_standard = excluded.thread_standard,
        diameter_mm = excluded.diameter_mm,
        pitch_mm = excluded.pitch_mm,
        gender = excluded.gender,
        notes = excluded.notes,
        updated_at = excluded.updated_at
    `);
    for (const port of validated.interfacePorts) {
      portStmt.run(
        port.id,
        port.label,
        port.threadStandard,
        port.diameterMm ?? null,
        port.pitchMm ?? null,
        port.gender,
        port.notes ?? null,
        timestamp,
      );
    }

    for (const item of validated.items) {
      writeCatalogItemRow(db, item, timestamp);
    }

    const overrideStmt = db.prepare(`
      INSERT INTO optical_rule_overrides (
        id, ota_slug, accessory_slug, camera_slug, override_type,
        target_backfocus_mm, allow_connection, reason, provenance_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        ota_slug = excluded.ota_slug,
        accessory_slug = excluded.accessory_slug,
        camera_slug = excluded.camera_slug,
        override_type = excluded.override_type,
        target_backfocus_mm = excluded.target_backfocus_mm,
        allow_connection = excluded.allow_connection,
        reason = excluded.reason,
        provenance_json = excluded.provenance_json,
        updated_at = excluded.updated_at
    `);
    for (const rule of validated.ruleOverrides) {
      overrideStmt.run(
        rule.id,
        rule.otaSlug,
        rule.accessorySlug ?? null,
        rule.cameraSlug ?? null,
        rule.overrideType,
        rule.targetBackfocusMm ?? null,
        rule.allowConnection === undefined || rule.allowConnection === null ? null : rule.allowConnection ? 1 : 0,
        rule.reason,
        JSON.stringify(rule.provenance),
        timestamp,
      );
      writeSourcesForEntity(db, "optical_rule_override", rule.id, rule.provenance, timestamp);
    }
  });

  tx();

  return {
    brandsUpserted: validated.brands.length,
    interfacePortsUpserted: validated.interfacePorts.length,
    itemsUpserted: validated.items.length,
    ruleOverridesUpserted: validated.ruleOverrides.length,
  };
}

interface BrandRow {
  id: string;
  slug: string;
  name: string;
  country_code: string;
  crawl_track: string;
  lifecycle_status: string;
  website_url: string | null;
  parent_group: string | null;
  replacement_brand_slug: string | null;
  notes: string | null;
}

interface InterfacePortRow {
  id: string;
  label: string;
  thread_standard: string;
  diameter_mm: number | null;
  pitch_mm: number | null;
  gender: string;
  notes: string | null;
}

interface EquipmentItemRow {
  id: string;
  slug: string;
  brand_id: string;
  category: EquipmentCategory;
  name: string;
  weight_kg: number | null;
  price_usd: number | null;
  price_eur: number | null;
  price_jpy: number | null;
  lifecycle_status: LifecycleStatus;
  official_url: string | null;
  image_key: string | null;
  replacement_slugs_json: string;
  sku_hints_json: string | null;
  notes: string | null;
  provenance_json: string;
}

interface SmartTelescopeSpecRow {
  item_id: string;
  aperture_mm: number;
  focal_length_mm: number;
  focal_ratio: number;
  sensor_name: string;
  sensor_width_mm: number;
  sensor_height_mm: number;
  pixel_size_um: number;
  resolution_w: number;
  resolution_h: number;
  native_fov_w_deg: number;
  native_fov_h_deg: number;
  supports_mosaic: number;
  max_mosaic_fov_w_deg: number | null;
  max_mosaic_fov_h_deg: number | null;
  battery_hours: number | null;
  built_in_filters_json: string;
  eq_mode_supported: number;
  total_weight_kg: number;
}

interface OtaSpecRow {
  item_id: string;
  optical_design: string;
  aperture_mm: number;
  focal_length_mm: number;
  focal_ratio: number;
  image_circle_mm: number;
  tube_length_mm: number;
  backfocus_mode: string;
  native_backfocus_mm: number | null;
  conditional_reducer_slugs_json: string;
  reduced_backfocus_mm: number | null;
  rear_port_id: string;
  focuser_size_in: number | null;
}

interface MountSpecRow {
  item_id: string;
  drive_type: string;
  mount_head_weight_kg: number;
  rated_payload_kg: number | null;
  recommended_photo_ratio_min: number | null;
  recommended_photo_ratio_max: number | null;
  harmonic_no_cw_kg: number | null;
  harmonic_with_cw_kg: number | null;
  max_counterweight_kg: number | null;
  max_torque_nm: number | null;
  tripod_required: number;
  periodic_error_arcsec: number | null;
  goto_supported: number;
}

interface CameraSpecRow {
  item_id: string;
  camera_type: string;
  color_type: string;
  sensor_name: string;
  sensor_width_mm: number;
  sensor_height_mm: number;
  diagonal_mm: number;
  resolution_w: number;
  resolution_h: number;
  pixel_size_um: number;
  bit_depth: number;
  qe_peak_pct: number | null;
  flange_distance_mm: number;
  has_removable_tilt_plate: number;
  flange_without_tilt_mm: number | null;
  front_port_id: string;
  front_port_without_tilt_id: string | null;
  backfocus_notes: string | null;
}

interface OpticalAccessorySpecRow {
  item_id: string;
  accessory_type: string;
  magnification_factor: number | null;
  target_backfocus_override_mm: number | null;
  optical_length_mm: number;
  front_port_id: string;
  rear_port_id: string;
  compatible_ota_slugs_json: string;
  is_spacer_library_item: number;
}

interface FilterSpecRow {
  item_id: string;
  filter_type: string;
  size_spec: string;
  thickness_mm: number;
  refractive_index: number;
}

interface RuleOverrideRow {
  id: string;
  ota_slug: string;
  accessory_slug: string | null;
  camera_slug: string | null;
  override_type: string;
  target_backfocus_mm: number | null;
  allow_connection: number | null;
  reason: string;
  provenance_json: string;
}

export function loadFullDataset(db: SqliteDatabase): CatalogDataset {
  const brandRows = db.prepare("SELECT * FROM brands ORDER BY slug ASC").all() as BrandRow[];
  const brands = brandRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    countryCode: row.country_code,
    crawlTrack: row.crawl_track,
    lifecycleStatus: row.lifecycle_status,
    ...(row.website_url !== null ? { websiteUrl: row.website_url } : {}),
    ...(row.parent_group !== null ? { parentGroup: row.parent_group } : {}),
    ...(row.replacement_brand_slug !== null ? { replacementBrandSlug: row.replacement_brand_slug } : {}),
    ...(row.notes !== null ? { notes: row.notes } : {}),
  }));

  const portRows = db.prepare("SELECT * FROM interface_ports ORDER BY id ASC").all() as InterfacePortRow[];
  const interfacePorts = portRows.map((row) => ({
    id: row.id,
    label: row.label,
    threadStandard: row.thread_standard,
    diameterMm: row.diameter_mm,
    pitchMm: row.pitch_mm,
    gender: row.gender,
    ...(row.notes !== null ? { notes: row.notes } : {}),
  }));

  const smartRows = new Map(
    (db.prepare("SELECT * FROM smart_telescope_specs").all() as SmartTelescopeSpecRow[]).map((r) => [r.item_id, r]),
  );
  const otaRows = new Map((db.prepare("SELECT * FROM ota_specs").all() as OtaSpecRow[]).map((r) => [r.item_id, r]));
  const mountRows = new Map(
    (db.prepare("SELECT * FROM mount_specs").all() as MountSpecRow[]).map((r) => [r.item_id, r]),
  );
  const cameraRows = new Map(
    (db.prepare("SELECT * FROM camera_specs").all() as CameraSpecRow[]).map((r) => [r.item_id, r]),
  );
  const accessoryRows = new Map(
    (db.prepare("SELECT * FROM optical_accessory_specs").all() as OpticalAccessorySpecRow[]).map((r) => [r.item_id, r]),
  );
  const filterRows = new Map(
    (db.prepare("SELECT * FROM filter_specs").all() as FilterSpecRow[]).map((r) => [r.item_id, r]),
  );

  const itemRows = db
    .prepare("SELECT * FROM equipment_items ORDER BY category ASC, slug ASC")
    .all() as EquipmentItemRow[];
  const items = itemRows.map((row) => {
    const base = {
      id: row.id,
      slug: row.slug,
      brandId: row.brand_id,
      category: row.category,
      name: row.name,
      weightKg: row.weight_kg,
      priceUsd: row.price_usd,
      priceEur: row.price_eur,
      priceJpy: row.price_jpy,
      lifecycleStatus: row.lifecycle_status,
      provenance: JSON.parse(row.provenance_json) as unknown,
      ...(row.official_url !== null ? { officialUrl: row.official_url } : {}),
      ...(row.image_key !== null ? { imageKey: row.image_key } : {}),
      replacementSlugs: JSON.parse(row.replacement_slugs_json) as unknown,
      ...(row.sku_hints_json !== null ? { skuHints: JSON.parse(row.sku_hints_json) as unknown } : {}),
      ...(row.notes !== null ? { notes: row.notes } : {}),
    };

    switch (row.category) {
      case "smart_telescope": {
        const s = smartRows.get(row.id);
        if (s === undefined) {
          throw new Error(`Missing smart_telescope_specs row for item "${row.id}"`);
        }
        return {
          ...base,
          specs: {
            apertureMm: s.aperture_mm,
            focalLengthMm: s.focal_length_mm,
            focalRatio: s.focal_ratio,
            sensorName: s.sensor_name,
            sensorWidthMm: s.sensor_width_mm,
            sensorHeightMm: s.sensor_height_mm,
            pixelSizeUm: s.pixel_size_um,
            resolutionW: s.resolution_w,
            resolutionH: s.resolution_h,
            nativeFovWdeg: s.native_fov_w_deg,
            nativeFovHdeg: s.native_fov_h_deg,
            supportsMosaic: s.supports_mosaic === 1,
            maxMosaicFovWdeg: s.max_mosaic_fov_w_deg,
            maxMosaicFovHdeg: s.max_mosaic_fov_h_deg,
            batteryHours: s.battery_hours,
            builtInFilters: JSON.parse(s.built_in_filters_json) as unknown,
            eqModeSupported: s.eq_mode_supported === 1,
            totalWeightKg: s.total_weight_kg,
          },
        };
      }
      case "ota": {
        const s = otaRows.get(row.id);
        if (s === undefined) {
          throw new Error(`Missing ota_specs row for item "${row.id}"`);
        }
        return {
          ...base,
          specs: {
            opticalDesign: s.optical_design,
            apertureMm: s.aperture_mm,
            focalLengthMm: s.focal_length_mm,
            focalRatio: s.focal_ratio,
            imageCircleMm: s.image_circle_mm,
            tubeLengthMm: s.tube_length_mm,
            backfocusMode: s.backfocus_mode,
            nativeBackfocusMm: s.native_backfocus_mm,
            conditionalReducerSlugs: JSON.parse(s.conditional_reducer_slugs_json) as unknown,
            reducedBackfocusMm: s.reduced_backfocus_mm,
            rearPortId: s.rear_port_id,
            focuserSizeIn: s.focuser_size_in,
          },
        };
      }
      case "mount": {
        const s = mountRows.get(row.id);
        if (s === undefined) {
          throw new Error(`Missing mount_specs row for item "${row.id}"`);
        }
        return {
          ...base,
          specs: {
            driveType: s.drive_type,
            mountHeadWeightKg: s.mount_head_weight_kg,
            ratedPayloadKg: s.rated_payload_kg,
            recommendedPhotoRatioMin: s.recommended_photo_ratio_min,
            recommendedPhotoRatioMax: s.recommended_photo_ratio_max,
            harmonicNoCwKg: s.harmonic_no_cw_kg,
            harmonicWithCwKg: s.harmonic_with_cw_kg,
            maxCounterweightKg: s.max_counterweight_kg,
            maxTorqueNm: s.max_torque_nm,
            tripodRequired: s.tripod_required === 1,
            periodicErrorArcsec: s.periodic_error_arcsec,
            gotoSupported: s.goto_supported === 1,
          },
        };
      }
      case "camera": {
        const s = cameraRows.get(row.id);
        if (s === undefined) {
          throw new Error(`Missing camera_specs row for item "${row.id}"`);
        }
        return {
          ...base,
          specs: {
            cameraType: s.camera_type,
            colorType: s.color_type,
            sensorName: s.sensor_name,
            sensorWidthMm: s.sensor_width_mm,
            sensorHeightMm: s.sensor_height_mm,
            diagonalMm: s.diagonal_mm,
            resolutionW: s.resolution_w,
            resolutionH: s.resolution_h,
            pixelSizeUm: s.pixel_size_um,
            bitDepth: s.bit_depth,
            qePeakPct: s.qe_peak_pct,
            flangeDistanceMm: s.flange_distance_mm,
            hasRemovableTiltPlate: s.has_removable_tilt_plate === 1,
            flangeWithoutTiltMm: s.flange_without_tilt_mm,
            frontPortId: s.front_port_id,
            ...(s.front_port_without_tilt_id !== null ? { frontPortWithoutTiltId: s.front_port_without_tilt_id } : {}),
            ...(s.backfocus_notes !== null ? { backfocusNotes: s.backfocus_notes } : {}),
          },
        };
      }
      case "optical_accessory": {
        const s = accessoryRows.get(row.id);
        if (s === undefined) {
          throw new Error(`Missing optical_accessory_specs row for item "${row.id}"`);
        }
        return {
          ...base,
          specs: {
            accessoryType: s.accessory_type,
            magnificationFactor: s.magnification_factor,
            targetBackfocusOverrideMm: s.target_backfocus_override_mm,
            opticalLengthMm: s.optical_length_mm,
            frontPortId: s.front_port_id,
            rearPortId: s.rear_port_id,
            compatibleOtaSlugs: JSON.parse(s.compatible_ota_slugs_json) as unknown,
            isSpacerLibraryItem: s.is_spacer_library_item === 1,
          },
        };
      }
      case "filter": {
        const s = filterRows.get(row.id);
        if (s === undefined) {
          throw new Error(`Missing filter_specs row for item "${row.id}"`);
        }
        return {
          ...base,
          specs: {
            filterType: s.filter_type,
            sizeSpec: s.size_spec,
            thicknessMm: s.thickness_mm,
            refractiveIndex: s.refractive_index,
          },
        };
      }
    }
  });

  const overrideRows = db.prepare("SELECT * FROM optical_rule_overrides ORDER BY id ASC").all() as RuleOverrideRow[];
  const ruleOverrides = overrideRows.map((row) => ({
    id: row.id,
    otaSlug: row.ota_slug,
    accessorySlug: row.accessory_slug,
    cameraSlug: row.camera_slug,
    overrideType: row.override_type,
    targetBackfocusMm: row.target_backfocus_mm,
    allowConnection: row.allow_connection === null ? null : row.allow_connection === 1,
    reason: row.reason,
    provenance: JSON.parse(row.provenance_json) as unknown,
  }));

  return CatalogDatasetSchema.parse({
    brands,
    interfacePorts,
    ruleOverrides,
    items,
  });
}

export interface CatalogStats {
  readonly totalBrands: number;
  readonly totalInterfacePorts: number;
  readonly totalItems: number;
  readonly totalRuleOverrides: number;
  readonly totalSources: number;
  readonly totalAssets: number;
  readonly byCategory: Readonly<Record<string, number>>;
  readonly byLifecycle: Readonly<Record<string, number>>;
  readonly byBrand: readonly { readonly brandId: string; readonly brandName: string; readonly count: number }[];
}

export function getCatalogStats(db: SqliteDatabase): CatalogStats {
  const countTable = (table: string): number => {
    const row = db.prepare(`SELECT COUNT(*) AS cnt FROM ${table}`).get() as { cnt: number };
    return row.cnt;
  };

  const categoryRows = db
    .prepare("SELECT category, COUNT(*) AS cnt FROM equipment_items GROUP BY category ORDER BY category ASC")
    .all() as { category: string; cnt: number }[];
  const byCategory: Record<string, number> = {};
  for (const row of categoryRows) {
    byCategory[row.category] = row.cnt;
  }

  const lifecycleRows = db
    .prepare(
      "SELECT lifecycle_status, COUNT(*) AS cnt FROM equipment_items GROUP BY lifecycle_status ORDER BY lifecycle_status ASC",
    )
    .all() as { lifecycle_status: string; cnt: number }[];
  const byLifecycle: Record<string, number> = {};
  for (const row of lifecycleRows) {
    byLifecycle[row.lifecycle_status] = row.cnt;
  }

  const brandCountRows = db
    .prepare(
      `
      SELECT b.id AS brand_id, b.name AS brand_name, COUNT(e.id) AS cnt
      FROM brands b
      LEFT JOIN equipment_items e ON e.brand_id = b.id
      GROUP BY b.id, b.name
      ORDER BY cnt DESC, b.name ASC
      `,
    )
    .all() as { brand_id: string; brand_name: string; cnt: number }[];

  return {
    totalBrands: countTable("brands"),
    totalInterfacePorts: countTable("interface_ports"),
    totalItems: countTable("equipment_items"),
    totalRuleOverrides: countTable("optical_rule_overrides"),
    totalSources: countTable("sources"),
    totalAssets: countTable("assets"),
    byCategory,
    byLifecycle,
    byBrand: brandCountRows.map((row) => ({
      brandId: row.brand_id,
      brandName: row.brand_name,
      count: row.cnt,
    })),
  };
}
