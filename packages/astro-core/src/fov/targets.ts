import { arcminToDeg, roundTo } from "@astrogear/catalog/runtime";

export type DeepSkyTargetCategory =
  | "galaxy"
  | "emission_nebula"
  | "reflection_nebula"
  | "open_cluster"
  | "globular_cluster"
  | "supernova_remnant"
  | "solar_system";

export type FocalLengthHintKey =
  | "target.focal_hint.ultra_wide"
  | "target.focal_hint.wide_field"
  | "target.focal_hint.medium_field"
  | "target.focal_hint.long_focal";

export interface DeepSkyTarget {
  readonly id: string;
  readonly catalogCode: string;
  readonly nameKey: string;
  readonly defaultName: string;
  readonly category: DeepSkyTargetCategory;
  readonly angularWidthArcmin: number;
  readonly angularHeightArcmin: number;
  readonly angularWidthDeg: number;
  readonly angularHeightDeg: number;
  readonly raHours: number;
  readonly raDisplay: string;
  readonly decDeg: number;
  readonly decDisplay: string;
  readonly magnitude: number;
  readonly recommendedFocalLengthMm: {
    readonly min: number;
    readonly max: number;
  };
  readonly focalLengthHintKey: FocalLengthHintKey;
}

function createTarget(spec: Omit<DeepSkyTarget, "angularWidthDeg" | "angularHeightDeg">): DeepSkyTarget {
  return {
    ...spec,
    angularWidthDeg: roundTo(arcminToDeg(spec.angularWidthArcmin), 4),
    angularHeightDeg: roundTo(arcminToDeg(spec.angularHeightArcmin), 4),
  };
}

export const DEFAULT_TARGET_ID = "m31";

export const DEEP_SKY_TARGETS: readonly DeepSkyTarget[] = [
  createTarget({
    id: "m31",
    catalogCode: "M31",
    nameKey: "target.m31.name",
    defaultName: "Andromeda Galaxy (M31)",
    category: "galaxy",
    angularWidthArcmin: 190,
    angularHeightArcmin: 60,
    raHours: 0.7122,
    raDisplay: "00h 42m 44s",
    decDeg: 41.2689,
    decDisplay: "+41° 16' 08\"",
    magnitude: 3.4,
    recommendedFocalLengthMm: { min: 150, max: 450 },
    focalLengthHintKey: "target.focal_hint.wide_field",
  }),
  createTarget({
    id: "m42",
    catalogCode: "M42",
    nameKey: "target.m42.name",
    defaultName: "Orion Nebula (M42)",
    category: "emission_nebula",
    angularWidthArcmin: 65,
    angularHeightArcmin: 60,
    raHours: 5.5881,
    raDisplay: "05h 35m 17s",
    decDeg: -5.3911,
    decDisplay: "-05° 23' 28\"",
    magnitude: 4.0,
    recommendedFocalLengthMm: { min: 250, max: 800 },
    focalLengthHintKey: "target.focal_hint.medium_field",
  }),
  createTarget({
    id: "m45",
    catalogCode: "M45",
    nameKey: "target.m45.name",
    defaultName: "Pleiades (M45)",
    category: "open_cluster",
    angularWidthArcmin: 120,
    angularHeightArcmin: 120,
    raHours: 3.79,
    raDisplay: "03h 47m 24s",
    decDeg: 24.1167,
    decDisplay: "+24° 07' 00\"",
    magnitude: 1.6,
    recommendedFocalLengthMm: { min: 200, max: 500 },
    focalLengthHintKey: "target.focal_hint.wide_field",
  }),
  createTarget({
    id: "ngc7000",
    catalogCode: "NGC 7000",
    nameKey: "target.ngc7000.name",
    defaultName: "North America Nebula (NGC 7000)",
    category: "emission_nebula",
    angularWidthArcmin: 120,
    angularHeightArcmin: 100,
    raHours: 20.9817,
    raDisplay: "20h 58m 54s",
    decDeg: 44.33,
    decDisplay: "+44° 19' 48\"",
    magnitude: 4.0,
    recommendedFocalLengthMm: { min: 180, max: 450 },
    focalLengthHintKey: "target.focal_hint.wide_field",
  }),
  createTarget({
    id: "ngc2244",
    catalogCode: "NGC 2244",
    nameKey: "target.ngc2244.name",
    defaultName: "Rosette Nebula (NGC 2244 / C49)",
    category: "emission_nebula",
    angularWidthArcmin: 80,
    angularHeightArcmin: 80,
    raHours: 6.5319,
    raDisplay: "06h 31m 55s",
    decDeg: 4.9417,
    decDisplay: "+04° 56' 30\"",
    magnitude: 4.8,
    recommendedFocalLengthMm: { min: 250, max: 650 },
    focalLengthHintKey: "target.focal_hint.medium_field",
  }),
  createTarget({
    id: "full-moon",
    catalogCode: "Moon",
    nameKey: "target.full_moon.name",
    defaultName: "Full Moon",
    category: "solar_system",
    angularWidthArcmin: 31,
    angularHeightArcmin: 31,
    raHours: 0,
    raDisplay: "Ephemeris",
    decDeg: 0,
    decDisplay: "Ephemeris",
    magnitude: -12.7,
    recommendedFocalLengthMm: { min: 400, max: 2000 },
    focalLengthHintKey: "target.focal_hint.long_focal",
  }),
  createTarget({
    id: "ic1805",
    catalogCode: "IC 1805",
    nameKey: "target.ic1805.name",
    defaultName: "Heart Nebula (IC 1805)",
    category: "emission_nebula",
    angularWidthArcmin: 150,
    angularHeightArcmin: 150,
    raHours: 2.545,
    raDisplay: "02h 32m 42s",
    decDeg: 61.45,
    decDisplay: "+61° 27' 00\"",
    magnitude: 6.5,
    recommendedFocalLengthMm: { min: 150, max: 400 },
    focalLengthHintKey: "target.focal_hint.ultra_wide",
  }),
  createTarget({
    id: "m51",
    catalogCode: "M51",
    nameKey: "target.m51.name",
    defaultName: "Whirlpool Galaxy (M51)",
    category: "galaxy",
    angularWidthArcmin: 11,
    angularHeightArcmin: 7,
    raHours: 13.4981,
    raDisplay: "13h 29m 53s",
    decDeg: 47.1953,
    decDisplay: "+47° 11' 43\"",
    magnitude: 8.4,
    recommendedFocalLengthMm: { min: 800, max: 2400 },
    focalLengthHintKey: "target.focal_hint.long_focal",
  }),
];

const TARGET_BY_ID = new Map<string, DeepSkyTarget>(DEEP_SKY_TARGETS.map((target) => [target.id, target]));

export function getDeepSkyTargetById(id: string): DeepSkyTarget | undefined {
  return TARGET_BY_ID.get(id.trim().toLowerCase());
}

export function listDeepSkyTargets(category?: DeepSkyTargetCategory): readonly DeepSkyTarget[] {
  if (category === undefined) {
    return DEEP_SKY_TARGETS;
  }
  return DEEP_SKY_TARGETS.filter((target) => target.category === category);
}
