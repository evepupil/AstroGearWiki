import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  Brand,
  CameraItem,
  CatalogDataset,
  FilterItem,
  MountItem,
  OpticalAccessoryItem,
  OtaItem,
  SmartTelescopeItem,
} from "@astrogear/catalog";
import type { OpenDataFileSummary, OpenDataSummary } from "../types.js";

const OPEN_DATA_URL_PREFIX = "/data/open-astro-gear-db";

export interface OpenDataExportOptions {
  readonly dataset: CatalogDataset;
  readonly outputDir: string;
  readonly generatedAt: string;
  readonly siteOrigin: string;
}

export interface OpenDataExportResult {
  readonly outputDir: string;
  readonly summary: OpenDataSummary;
  readonly manifestPath: string;
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  const raw = typeof value === "boolean" ? (value ? "true" : "false") : String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function serializeCsv(
  headers: readonly string[],
  rows: readonly (readonly (string | number | boolean | null | undefined)[])[],
): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return `${lines.join("\n")}\n`;
}

function buildBrandLookup(brands: readonly Brand[]): Map<string, Brand> {
  return new Map(brands.map((brand) => [brand.id, brand]));
}

function buildSmartTelescopesCsv(items: readonly SmartTelescopeItem[], brands: ReadonlyMap<string, Brand>): string {
  const headers = [
    "id",
    "slug",
    "brand_id",
    "brand_name",
    "name",
    "lifecycle_status",
    "aperture_mm",
    "focal_length_mm",
    "focal_ratio",
    "sensor_name",
    "sensor_width_mm",
    "sensor_height_mm",
    "pixel_size_um",
    "resolution_w",
    "resolution_h",
    "native_fov_w_deg",
    "native_fov_h_deg",
    "supports_mosaic",
    "max_mosaic_fov_w_deg",
    "max_mosaic_fov_h_deg",
    "battery_hours",
    "built_in_filters",
    "eq_mode_supported",
    "total_weight_kg",
    "price_usd",
    "price_eur",
    "price_jpy",
    "official_url",
    "verified_at",
  ];
  const rows = items.map((item) => [
    item.id,
    item.slug,
    item.brandId,
    brands.get(item.brandId)?.name ?? item.brandId,
    item.name,
    item.lifecycleStatus,
    item.specs.apertureMm,
    item.specs.focalLengthMm,
    item.specs.focalRatio,
    item.specs.sensorName,
    item.specs.sensorWidthMm,
    item.specs.sensorHeightMm,
    item.specs.pixelSizeUm,
    item.specs.resolutionW,
    item.specs.resolutionH,
    item.specs.nativeFovWdeg,
    item.specs.nativeFovHdeg,
    item.specs.supportsMosaic,
    item.specs.maxMosaicFovWdeg ?? null,
    item.specs.maxMosaicFovHdeg ?? null,
    item.specs.batteryHours ?? null,
    item.specs.builtInFilters.join("; "),
    item.specs.eqModeSupported,
    item.specs.totalWeightKg,
    item.priceUsd ?? null,
    item.priceEur ?? null,
    item.priceJpy ?? null,
    item.officialUrl ?? item.provenance.sourceUrl,
    item.provenance.verifiedAt,
  ]);
  return serializeCsv(headers, rows);
}

function buildOtasCsv(items: readonly OtaItem[], brands: ReadonlyMap<string, Brand>): string {
  const headers = [
    "id",
    "slug",
    "brand_id",
    "brand_name",
    "name",
    "lifecycle_status",
    "optical_design",
    "aperture_mm",
    "focal_length_mm",
    "focal_ratio",
    "image_circle_mm",
    "tube_length_mm",
    "backfocus_mode",
    "native_backfocus_mm",
    "reduced_backfocus_mm",
    "conditional_reducer_slugs",
    "rear_port_id",
    "focuser_size_in",
    "weight_kg",
    "price_usd",
    "price_eur",
    "price_jpy",
    "official_url",
    "verified_at",
  ];
  const rows = items.map((item) => [
    item.id,
    item.slug,
    item.brandId,
    brands.get(item.brandId)?.name ?? item.brandId,
    item.name,
    item.lifecycleStatus,
    item.specs.opticalDesign,
    item.specs.apertureMm,
    item.specs.focalLengthMm,
    item.specs.focalRatio,
    item.specs.imageCircleMm,
    item.specs.tubeLengthMm,
    item.specs.backfocusMode,
    item.specs.nativeBackfocusMm ?? null,
    item.specs.reducedBackfocusMm ?? null,
    item.specs.conditionalReducerSlugs.join("; "),
    item.specs.rearPortId,
    item.specs.focuserSizeIn ?? null,
    item.weightKg ?? null,
    item.priceUsd ?? null,
    item.priceEur ?? null,
    item.priceJpy ?? null,
    item.officialUrl ?? item.provenance.sourceUrl,
    item.provenance.verifiedAt,
  ]);
  return serializeCsv(headers, rows);
}

function buildMountsCsv(items: readonly MountItem[], brands: ReadonlyMap<string, Brand>): string {
  const headers = [
    "id",
    "slug",
    "brand_id",
    "brand_name",
    "name",
    "lifecycle_status",
    "drive_type",
    "mount_head_weight_kg",
    "rated_payload_kg",
    "recommended_photo_ratio_min",
    "recommended_photo_ratio_max",
    "harmonic_no_cw_kg",
    "harmonic_with_cw_kg",
    "max_counterweight_kg",
    "max_torque_nm",
    "tripod_required",
    "periodic_error_arcsec",
    "goto_supported",
    "price_usd",
    "price_eur",
    "price_jpy",
    "official_url",
    "verified_at",
  ];
  const rows = items.map((item) => [
    item.id,
    item.slug,
    item.brandId,
    brands.get(item.brandId)?.name ?? item.brandId,
    item.name,
    item.lifecycleStatus,
    item.specs.driveType,
    item.specs.mountHeadWeightKg,
    item.specs.ratedPayloadKg ?? null,
    item.specs.recommendedPhotoRatioMin ?? null,
    item.specs.recommendedPhotoRatioMax ?? null,
    item.specs.harmonicNoCwKg ?? null,
    item.specs.harmonicWithCwKg ?? null,
    item.specs.maxCounterweightKg ?? null,
    item.specs.maxTorqueNm ?? null,
    item.specs.tripodRequired,
    item.specs.periodicErrorArcsec ?? null,
    item.specs.gotoSupported,
    item.priceUsd ?? null,
    item.priceEur ?? null,
    item.priceJpy ?? null,
    item.officialUrl ?? item.provenance.sourceUrl,
    item.provenance.verifiedAt,
  ]);
  return serializeCsv(headers, rows);
}

function buildCamerasCsv(items: readonly CameraItem[], brands: ReadonlyMap<string, Brand>): string {
  const headers = [
    "id",
    "slug",
    "brand_id",
    "brand_name",
    "name",
    "lifecycle_status",
    "camera_type",
    "color_type",
    "sensor_name",
    "sensor_width_mm",
    "sensor_height_mm",
    "diagonal_mm",
    "resolution_w",
    "resolution_h",
    "pixel_size_um",
    "bit_depth",
    "qe_peak_pct",
    "flange_distance_mm",
    "has_removable_tilt_plate",
    "flange_without_tilt_mm",
    "front_port_id",
    "weight_kg",
    "price_usd",
    "price_eur",
    "price_jpy",
    "official_url",
    "verified_at",
  ];
  const rows = items.map((item) => [
    item.id,
    item.slug,
    item.brandId,
    brands.get(item.brandId)?.name ?? item.brandId,
    item.name,
    item.lifecycleStatus,
    item.specs.cameraType,
    item.specs.colorType,
    item.specs.sensorName,
    item.specs.sensorWidthMm,
    item.specs.sensorHeightMm,
    item.specs.diagonalMm,
    item.specs.resolutionW,
    item.specs.resolutionH,
    item.specs.pixelSizeUm,
    item.specs.bitDepth,
    item.specs.qePeakPct ?? null,
    item.specs.flangeDistanceMm,
    item.specs.hasRemovableTiltPlate,
    item.specs.flangeWithoutTiltMm ?? null,
    item.specs.frontPortId,
    item.weightKg ?? null,
    item.priceUsd ?? null,
    item.priceEur ?? null,
    item.priceJpy ?? null,
    item.officialUrl ?? item.provenance.sourceUrl,
    item.provenance.verifiedAt,
  ]);
  return serializeCsv(headers, rows);
}

function buildAccessoriesCsv(items: readonly OpticalAccessoryItem[], brands: ReadonlyMap<string, Brand>): string {
  const headers = [
    "id",
    "slug",
    "brand_id",
    "brand_name",
    "name",
    "lifecycle_status",
    "accessory_type",
    "magnification_factor",
    "target_backfocus_override_mm",
    "optical_length_mm",
    "front_port_id",
    "rear_port_id",
    "compatible_ota_slugs",
    "is_spacer_library_item",
    "weight_kg",
    "price_usd",
    "price_eur",
    "price_jpy",
    "official_url",
    "verified_at",
  ];
  const rows = items.map((item) => [
    item.id,
    item.slug,
    item.brandId,
    brands.get(item.brandId)?.name ?? item.brandId,
    item.name,
    item.lifecycleStatus,
    item.specs.accessoryType,
    item.specs.magnificationFactor ?? null,
    item.specs.targetBackfocusOverrideMm ?? null,
    item.specs.opticalLengthMm,
    item.specs.frontPortId,
    item.specs.rearPortId,
    item.specs.compatibleOtaSlugs.join("; "),
    item.specs.isSpacerLibraryItem,
    item.weightKg ?? null,
    item.priceUsd ?? null,
    item.priceEur ?? null,
    item.priceJpy ?? null,
    item.officialUrl ?? item.provenance.sourceUrl,
    item.provenance.verifiedAt,
  ]);
  return serializeCsv(headers, rows);
}

function buildFiltersCsv(items: readonly FilterItem[], brands: ReadonlyMap<string, Brand>): string {
  const headers = [
    "id",
    "slug",
    "brand_id",
    "brand_name",
    "name",
    "lifecycle_status",
    "filter_type",
    "size_spec",
    "thickness_mm",
    "refractive_index",
    "weight_kg",
    "price_usd",
    "price_eur",
    "price_jpy",
    "official_url",
    "verified_at",
  ];
  const rows = items.map((item) => [
    item.id,
    item.slug,
    item.brandId,
    brands.get(item.brandId)?.name ?? item.brandId,
    item.name,
    item.lifecycleStatus,
    item.specs.filterType,
    item.specs.sizeSpec,
    item.specs.thicknessMm,
    item.specs.refractiveIndex,
    item.weightKg ?? null,
    item.priceUsd ?? null,
    item.priceEur ?? null,
    item.priceJpy ?? null,
    item.officialUrl ?? item.provenance.sourceUrl,
    item.provenance.verifiedAt,
  ]);
  return serializeCsv(headers, rows);
}

function buildOpenDataSchema(siteOrigin: string): Record<string, unknown> {
  const cleanOrigin = siteOrigin.replace(/\/+$/, "");
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: `${cleanOrigin}${OPEN_DATA_URL_PREFIX}/schema.json`,
    title: "open-astro-gear-db",
    description:
      "Affiliate-free open astrophotography equipment dataset published under CC-BY-4.0 by AstroGearWiki. Contains manufacturer specifications, mechanical thread standards, and optical rule overrides.",
    type: "object",
    required: ["dataset", "version", "license", "generatedAt", "brands", "interfacePorts", "ruleOverrides", "items"],
    properties: {
      dataset: { type: "string", const: "open-astro-gear-db" },
      version: { type: "string" },
      license: { type: "string", const: "CC-BY-4.0" },
      source: { type: "string", format: "uri" },
      generatedAt: { type: "string", format: "date-time" },
      brands: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "slug", "name", "countryCode", "lifecycleStatus"],
        },
      },
      interfacePorts: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "label", "threadStandard", "gender"],
        },
      },
      ruleOverrides: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "otaSlug", "overrideType", "reason", "provenance"],
        },
      },
      items: {
        type: "array",
        items: {
          type: "object",
          required: ["id", "slug", "brandId", "category", "name", "lifecycleStatus", "specs", "provenance"],
        },
      },
    },
  };
}

function buildCcBy4LicenseText(siteOrigin: string): string {
  const cleanOrigin = siteOrigin.replace(/\/+$/, "");
  return `Creative Commons Attribution 4.0 International (CC BY 4.0)
Dataset: open-astro-gear-db
Publisher: AstroGearWiki (${cleanOrigin}/data/)

You are free to:
- Share: copy and redistribute the material in any medium or format for any purpose, even commercially.
- Adapt: remix, transform, and build upon the material for any purpose, even commercially.

Under the following terms:
- Attribution: You must give appropriate credit to AstroGearWiki (${cleanOrigin}), provide a link to the license
  (https://creativecommons.org/licenses/by/4.0/), and indicate if changes were made.
- No additional restrictions: You may not apply legal terms or technological measures that legally restrict
  others from doing anything the license permits.

Commercial Neutrality Notice:
This dataset contains strictly factual hardware specifications and official manufacturer reference URLs.
All commercial affiliate parameters, retailer tracking URLs, and advertising tokens are excluded.

Full legal code: https://creativecommons.org/licenses/by/4.0/legalcode
`;
}

export async function exportOpenDataBundle(options: OpenDataExportOptions): Promise<OpenDataExportResult> {
  const { dataset, outputDir, generatedAt, siteOrigin } = options;
  await mkdir(outputDir, { recursive: true });

  const brands = buildBrandLookup(dataset.brands);
  const smartTelescopes = dataset.items.filter((i): i is SmartTelescopeItem => i.category === "smart_telescope");
  const otas = dataset.items.filter((i): i is OtaItem => i.category === "ota");
  const mounts = dataset.items.filter((i): i is MountItem => i.category === "mount");
  const cameras = dataset.items.filter((i): i is CameraItem => i.category === "camera");
  const accessories = dataset.items.filter((i): i is OpticalAccessoryItem => i.category === "optical_accessory");
  const filters = dataset.items.filter((i): i is FilterItem => i.category === "filter");

  const cleanCatalogJson = {
    dataset: "open-astro-gear-db",
    version: "1.0.0",
    license: "CC-BY-4.0",
    source: `${siteOrigin.replace(/\/+$/, "")}/data/`,
    generatedAt,
    brands: dataset.brands,
    interfacePorts: dataset.interfacePorts,
    ruleOverrides: dataset.ruleOverrides,
    items: dataset.items,
  };

  const filePayloads: readonly {
    readonly name: string;
    readonly format: string;
    readonly rowCount: number;
    readonly content: string;
  }[] = [
    {
      name: "catalog.json",
      format: "json",
      rowCount: dataset.items.length,
      content: `${JSON.stringify(cleanCatalogJson, null, 2)}\n`,
    },
    {
      name: "smart-telescopes.csv",
      format: "csv",
      rowCount: smartTelescopes.length,
      content: buildSmartTelescopesCsv(smartTelescopes, brands),
    },
    {
      name: "otas.csv",
      format: "csv",
      rowCount: otas.length,
      content: buildOtasCsv(otas, brands),
    },
    {
      name: "mounts.csv",
      format: "csv",
      rowCount: mounts.length,
      content: buildMountsCsv(mounts, brands),
    },
    {
      name: "cameras.csv",
      format: "csv",
      rowCount: cameras.length,
      content: buildCamerasCsv(cameras, brands),
    },
    {
      name: "accessories.csv",
      format: "csv",
      rowCount: accessories.length,
      content: buildAccessoriesCsv(accessories, brands),
    },
    {
      name: "filters.csv",
      format: "csv",
      rowCount: filters.length,
      content: buildFiltersCsv(filters, brands),
    },
    {
      name: "schema.json",
      format: "json-schema",
      rowCount: 1,
      content: `${JSON.stringify(buildOpenDataSchema(siteOrigin), null, 2)}\n`,
    },
    {
      name: "LICENSE-CC-BY-4.0.txt",
      format: "text",
      rowCount: 1,
      content: buildCcBy4LicenseText(siteOrigin),
    },
  ];

  const fileSummaries: OpenDataFileSummary[] = [];
  const manifestFiles: (OpenDataFileSummary & { readonly sha256: string })[] = [];

  for (const payload of filePayloads) {
    const filePath = join(outputDir, payload.name);
    const buffer = Buffer.from(payload.content, "utf8");
    await writeFile(filePath, buffer);
    const entry: OpenDataFileSummary = {
      name: payload.name,
      format: payload.format,
      urlPath: `${OPEN_DATA_URL_PREFIX}/${payload.name}`,
      sizeBytes: buffer.byteLength,
      rowCount: payload.rowCount,
    };
    fileSummaries.push(entry);
    manifestFiles.push({
      ...entry,
      sha256: createHash("sha256").update(buffer).digest("hex"),
    });
  }

  const manifestObj = {
    dataset: "open-astro-gear-db",
    version: "1.0.0",
    license: "CC-BY-4.0" as const,
    generatedAt,
    totalItems: dataset.items.length,
    totalBrands: dataset.brands.length,
    countsByCategory: {
      smart_telescope: smartTelescopes.length,
      ota: otas.length,
      mount: mounts.length,
      camera: cameras.length,
      optical_accessory: accessories.length,
      filter: filters.length,
    },
    files: manifestFiles,
  };

  const manifestPath = join(outputDir, "manifest.json");
  const manifestBuffer = Buffer.from(`${JSON.stringify(manifestObj, null, 2)}\n`, "utf8");
  await writeFile(manifestPath, manifestBuffer);

  const summary: OpenDataSummary = {
    totalItems: dataset.items.length,
    totalBrands: dataset.brands.length,
    license: "CC-BY-4.0",
    files: [
      ...fileSummaries,
      {
        name: "manifest.json",
        format: "json",
        urlPath: `${OPEN_DATA_URL_PREFIX}/manifest.json`,
        sizeBytes: manifestBuffer.byteLength,
        rowCount: manifestFiles.length,
      },
    ],
  };

  return {
    outputDir,
    summary,
    manifestPath,
  };
}
