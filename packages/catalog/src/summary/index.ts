import type { CatalogItem } from "../schema/catalog-item";
import { roundTo } from "../units/index";

export interface MetricDistributionStats {
  readonly count: number;
  readonly min: number;
  readonly p25: number;
  readonly median: number;
  readonly p75: number;
  readonly max: number;
}

function quantile(sortedValues: readonly number[], q: number): number {
  if (sortedValues.length === 0) {
    return 0;
  }
  const pos = (sortedValues.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const lower = sortedValues[base] ?? 0;
  const upper = sortedValues[base + 1];
  if (upper !== undefined) {
    return lower + rest * (upper - lower);
  }
  return lower;
}

export function computePercentile(value: number, population: readonly number[]): number {
  const finiteValues = population.filter((entry) => Number.isFinite(entry));
  if (finiteValues.length === 0) {
    return 0;
  }
  let lessCount = 0;
  let equalCount = 0;
  for (const entry of finiteValues) {
    if (entry < value) {
      lessCount += 1;
    } else if (entry === value) {
      equalCount += 1;
    }
  }
  const rank = ((lessCount + 0.5 * equalCount) / finiteValues.length) * 100;
  return roundTo(rank, 1);
}

export function computeCategoryMetricStats<T>(
  items: readonly T[],
  extractor: (item: T) => number | null | undefined,
): MetricDistributionStats | null {
  const values: number[] = [];
  for (const item of items) {
    const extracted = extractor(item);
    if (extracted !== undefined && extracted !== null && Number.isFinite(extracted)) {
      values.push(extracted);
    }
  }
  if (values.length === 0) {
    return null;
  }
  values.sort((a, b) => a - b);
  return {
    count: values.length,
    min: values[0] ?? 0,
    p25: roundTo(quantile(values, 0.25), 2),
    median: roundTo(quantile(values, 0.5), 2),
    p75: roundTo(quantile(values, 0.75), 2),
    max: values[values.length - 1] ?? 0,
  };
}

const OPTICAL_DESIGN_LABELS: Readonly<Record<string, string>> = {
  refractor_petzval: "Petzval astrograph",
  refractor_triplet: "APO triplet refractor",
  refractor_doublet: "ED doublet refractor",
  refractor_quadruplet: "quadruplet astrograph",
  newtonian: "Newtonian reflector",
  sct: "Schmidt-Cassegrain (SCT)",
  sct_edgehd: "EdgeHD aplanatic SCT",
  sct_acf: "ACF coma-free SCT",
  rasa: "Rowe-Ackermann Schmidt Astrograph (RASA)",
  rc: "Ritchey-Chrétien (RC)",
  maksutov: "Maksutov-Cassegrain",
  hypergraph: "hyperbolic astrograph",
  camera_lens: "telephoto lens",
};

const DRIVE_TYPE_LABELS: Readonly<Record<string, string>> = {
  harmonic: "harmonic strain-wave",
  german_worm: "German equatorial (worm-drive)",
  fork_altaz: "fork alt-azimuth",
  star_tracker: "portable star tracker",
  center_balanced: "center-balanced equatorial",
};

const CAMERA_TYPE_LABELS: Readonly<Record<string, string>> = {
  cooled_astro: "cooled astronomy",
  uncooled_planetary: "planetary / guide",
  mirrorless: "mirrorless",
  dslr: "DSLR",
};

const ACCESSORY_TYPE_LABELS: Readonly<Record<string, string>> = {
  reducer_flattener: "reducer/flattener",
  barlow: "Barlow lens",
  oag: "off-axis guider (OAG)",
  filter_wheel: "electronic filter wheel",
  filter_drawer: "filter drawer",
  spacer: "extension spacer",
  adapter: "thread adapter",
  rotator: "camera rotator",
  focuser: "electronic focuser",
  guide_scope: "guide scope",
};

const FILTER_TYPE_LABELS: Readonly<Record<string, string>> = {
  dual_narrowband: "dual-narrowband",
  narrowband_ha: "H-alpha narrowband",
  narrowband_oiii: "OIII narrowband",
  narrowband_sii: "SII narrowband",
  broadband_lp: "light-pollution",
  lrgb: "LRGB",
  uv_ir_cut: "UV/IR cut",
};

function formatEnumLabel(value: string, map: Readonly<Record<string, string>>): string {
  return map[value] ?? value.replace(/_/g, " ");
}

export function buildItemFactSentence(item: CatalogItem, brandName: string): string {
  const prefix = `${brandName} ${item.name}`;

  switch (item.category) {
    case "smart_telescope": {
      const s = item.specs;
      const mosaicNote = s.supportsMosaic ? "with mosaic support" : "native framing only";
      return `${prefix} is a ${String(s.apertureMm)}mm f/${String(s.focalRatio)} (${String(s.focalLengthMm)}mm) smart telescope using a ${s.sensorName} sensor (${String(s.nativeFovWdeg)}° × ${String(s.nativeFovHdeg)}° native FOV, ${mosaicNote}), weighing ${String(s.totalWeightKg)} kg.`;
    }
    case "ota": {
      const s = item.specs;
      const bfSummary =
        s.backfocusMode === "none_petzval"
          ? "Petzval design without fixed backfocus"
          : s.backfocusMode === "conditional_reducer"
            ? `native Petzval framing, ${String(s.reducedBackfocusMm ?? 55)}mm backfocus with reducer`
            : `${String(s.nativeBackfocusMm ?? 55)}mm native backfocus`;
      const designLabel = formatEnumLabel(s.opticalDesign, OPTICAL_DESIGN_LABELS);
      return `${prefix} is a ${String(s.apertureMm)}mm f/${String(s.focalRatio)} (${String(s.focalLengthMm)}mm) ${designLabel} OTA with a ${String(s.imageCircleMm)}mm image circle and ${bfSummary}.`;
    }
    case "mount": {
      const s = item.specs;
      if (s.driveType === "harmonic") {
        return `${prefix} is a ${String(s.mountHeadWeightKg)} kg harmonic drive mount rated for ${String(s.harmonicNoCwKg ?? 0)} kg without counterweight and ${String(s.harmonicWithCwKg ?? 0)} kg with counterweight.`;
      }
      const driveLabel = formatEnumLabel(s.driveType, DRIVE_TYPE_LABELS);
      return `${prefix} is a ${String(s.mountHeadWeightKg)} kg ${driveLabel} mount with a ${String(s.ratedPayloadKg ?? 0)} kg rated payload.`;
    }
    case "camera": {
      const s = item.specs;
      const flangeSummary = s.hasRemovableTiltPlate
        ? `${String(s.flangeDistanceMm)}mm flange (${String(s.flangeWithoutTiltMm ?? s.flangeDistanceMm)}mm without tilt plate)`
        : `${String(s.flangeDistanceMm)}mm flange distance`;
      const camLabel = formatEnumLabel(s.cameraType, CAMERA_TYPE_LABELS);
      return `${prefix} is a ${s.colorType.toUpperCase()} ${camLabel} camera with a ${s.sensorName} sensor (${String(s.sensorWidthMm)}×${String(s.sensorHeightMm)}mm, ${String(s.pixelSizeUm)}μm pixels) and ${flangeSummary}.`;
    }
    case "optical_accessory": {
      const s = item.specs;
      const magSummary =
        s.magnificationFactor !== undefined && s.magnificationFactor !== null
          ? `, ${String(s.magnificationFactor)}x factor`
          : "";
      const accLabel = formatEnumLabel(s.accessoryType, ACCESSORY_TYPE_LABELS);
      return `${prefix} is an optical ${accLabel} with ${String(s.opticalLengthMm)}mm optical length${magSummary}.`;
    }
    case "filter": {
      const s = item.specs;
      const filterLabel = formatEnumLabel(s.filterType, FILTER_TYPE_LABELS);
      return `${prefix} is a ${s.sizeSpec} ${filterLabel} astronomical filter (${String(s.thicknessMm)}mm thick, n=${String(s.refractiveIndex)}).`;
    }
  }
}
