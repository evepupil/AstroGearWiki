import {
  roundTo,
  type BackfocusMode,
  type CameraItem,
  type FilterItem,
  type OpticalAccessoryItem,
  type OpticalRuleOverride,
  type OtaItem,
} from "@astrogear/catalog";

export type BackfocusResolutionReason =
  | "petzval_exempt"
  | "conditional_reducer_exempt"
  | "conditional_reducer_active"
  | "ota_strict_fixed"
  | "reducer_override"
  | "sct_native"
  | "sct_reduced"
  | "rule_override";

export interface FilterShiftBreakdown {
  readonly filterSlug: string | null;
  readonly filterName: string;
  readonly thicknessMm: number;
  readonly refractiveIndex: number;
  readonly exactOffsetMm: number;
  readonly offsetMm: number;
}

export interface ResolveBackfocusInput {
  readonly ota: OtaItem;
  readonly camera: CameraItem;
  readonly reducerOrFlattener?: OpticalAccessoryItem | null | undefined;
  readonly filters?: readonly FilterItem[] | undefined;
  readonly filter?: FilterItem | null | undefined;
  readonly customFilterThicknessMm?: number | undefined;
  readonly customFilterRefractiveIndex?: number | undefined;
  readonly removeTiltPlate?: boolean | undefined;
  readonly ruleOverrides?: readonly OpticalRuleOverride[] | undefined;
}

export interface ResolvedBackfocusTarget {
  readonly otaSlug: string;
  readonly cameraSlug: string;
  readonly reducerSlug: string | null;
  readonly backfocusMode: BackfocusMode;
  readonly isStrict: boolean;
  readonly resolutionReason: BackfocusResolutionReason;
  readonly appliedOverrideId: string | null;
  readonly baseTargetMm: number | null;
  readonly filterOffsetExactMm: number;
  readonly filterOffsetMm: number;
  readonly filterBreakdown: readonly FilterShiftBreakdown[];
  readonly effectiveTargetMm: number | null;
  readonly cameraFlangeMm: number;
  readonly tiltPlateRemoved: boolean;
  readonly availableForTrainBeforeCameraMm: number | null;
  readonly notes: readonly string[];
}

export const DEFAULT_FILTER_REFRACTIVE_INDEX = 1.5;

/**
 * Computes the mechanical backfocus shift introduced by inserting a flat optical glass filter:
 * delta = t * (n - 1) / n. For standard glass (n = 1.5), delta = t / 3.
 */
export function calculateFilterBackfocusOffsetExactMm(
  thicknessMm: number,
  refractiveIndex = DEFAULT_FILTER_REFRACTIVE_INDEX,
): number {
  if (!Number.isFinite(thicknessMm) || thicknessMm < 0) {
    throw new RangeError("thicknessMm must be a finite non-negative number");
  }
  if (!Number.isFinite(refractiveIndex) || refractiveIndex < 1.0) {
    throw new RangeError("refractiveIndex must be >= 1.0");
  }
  if (thicknessMm === 0 || refractiveIndex === 1.0) {
    return 0;
  }
  return (thicknessMm * (refractiveIndex - 1)) / refractiveIndex;
}

export function calculateFilterBackfocusOffsetMm(
  thicknessMm: number,
  refractiveIndex = DEFAULT_FILTER_REFRACTIVE_INDEX,
): number {
  return roundTo(calculateFilterBackfocusOffsetExactMm(thicknessMm, refractiveIndex), 2);
}

function findBestBackfocusOverride(
  otaSlug: string,
  reducerSlug: string | null,
  cameraSlug: string,
  overrides: readonly OpticalRuleOverride[] | undefined,
): OpticalRuleOverride | null {
  if (overrides === undefined || overrides.length === 0) {
    return null;
  }

  let best: OpticalRuleOverride | null = null;
  let bestSpecificity = -1;

  for (const rule of overrides) {
    if (rule.overrideType !== "backfocus_target") {
      continue;
    }
    if (rule.otaSlug !== otaSlug) {
      continue;
    }
    if (rule.targetBackfocusMm === undefined || rule.targetBackfocusMm === null) {
      continue;
    }

    const ruleAccessory = rule.accessorySlug ?? null;
    const ruleCamera = rule.cameraSlug ?? null;

    if (ruleAccessory !== null && ruleAccessory !== reducerSlug) {
      continue;
    }
    if (ruleCamera !== null && ruleCamera !== cameraSlug) {
      continue;
    }

    const specificity = (ruleAccessory !== null ? 2 : 0) + (ruleCamera !== null ? 1 : 0);
    if (specificity > bestSpecificity) {
      bestSpecificity = specificity;
      best = rule;
    }
  }

  return best;
}

export function resolveCameraFlangeDistanceMm(
  camera: CameraItem,
  removeTiltPlate = false,
): { readonly flangeDistanceMm: number; readonly tiltPlateRemoved: boolean } {
  if (
    removeTiltPlate &&
    camera.specs.hasRemovableTiltPlate &&
    camera.specs.flangeWithoutTiltMm !== undefined &&
    camera.specs.flangeWithoutTiltMm !== null
  ) {
    return {
      flangeDistanceMm: roundTo(camera.specs.flangeWithoutTiltMm, 2),
      tiltPlateRemoved: true,
    };
  }
  return {
    flangeDistanceMm: roundTo(camera.specs.flangeDistanceMm, 2),
    tiltPlateRemoved: false,
  };
}

export function resolveBackfocusTarget(input: ResolveBackfocusInput): ResolvedBackfocusTarget {
  const { ota, camera } = input;
  const reducer = input.reducerOrFlattener ?? null;
  const reducerSlug = reducer?.slug ?? null;
  const notes: string[] = [];

  const matchedOverride = findBestBackfocusOverride(ota.slug, reducerSlug, camera.slug, input.ruleOverrides);

  let isStrict = false;
  let baseTargetMm: number | null = null;
  let resolutionReason: BackfocusResolutionReason = "petzval_exempt";
  let appliedOverrideId: string | null = null;

  if (matchedOverride?.targetBackfocusMm != null) {
    isStrict = true;
    baseTargetMm = roundTo(matchedOverride.targetBackfocusMm, 2);
    resolutionReason = "rule_override";
    appliedOverrideId = matchedOverride.id;
    notes.push(matchedOverride.reason);
  } else {
    const mode = ota.specs.backfocusMode;
    const reducerMatchesConditional =
      reducer !== null &&
      (ota.specs.conditionalReducerSlugs.includes(reducer.slug) ||
        (reducer.specs.targetBackfocusOverrideMm !== undefined && reducer.specs.targetBackfocusOverrideMm !== null));

    if (mode === "none_petzval") {
      if (reducer?.specs.targetBackfocusOverrideMm != null) {
        isStrict = true;
        baseTargetMm = roundTo(reducer.specs.targetBackfocusOverrideMm, 2);
        resolutionReason = "reducer_override";
      } else {
        isStrict = false;
        baseTargetMm = null;
        resolutionReason = "petzval_exempt";
      }
    } else if (mode === "conditional_reducer") {
      if (reducerMatchesConditional) {
        const target = reducer.specs.targetBackfocusOverrideMm ?? ota.specs.reducedBackfocusMm ?? null;
        isStrict = target !== null;
        baseTargetMm = target !== null ? roundTo(target, 2) : null;
        resolutionReason = "conditional_reducer_active";
      } else {
        isStrict = false;
        baseTargetMm = null;
        resolutionReason = "conditional_reducer_exempt";
      }
    } else if (mode === "strict_fixed") {
      const target = reducer?.specs.targetBackfocusOverrideMm ?? ota.specs.nativeBackfocusMm ?? null;
      isStrict = target !== null;
      baseTargetMm = target !== null ? roundTo(target, 2) : null;
      resolutionReason = reducer?.specs.targetBackfocusOverrideMm != null ? "reducer_override" : "ota_strict_fixed";
    } else {
      // sct_native_or_reduced
      if (reducerMatchesConditional) {
        const target =
          reducer.specs.targetBackfocusOverrideMm ??
          ota.specs.reducedBackfocusMm ??
          ota.specs.nativeBackfocusMm ??
          null;
        isStrict = target !== null;
        baseTargetMm = target !== null ? roundTo(target, 2) : null;
        resolutionReason = "sct_reduced";
      } else {
        const target = ota.specs.nativeBackfocusMm ?? null;
        isStrict = target !== null;
        baseTargetMm = target !== null ? roundTo(target, 2) : null;
        resolutionReason = "sct_native";
      }
    }
  }

  const filterList: FilterItem[] = [];
  if (input.filters !== undefined) {
    filterList.push(...input.filters);
  }
  if (input.filter !== undefined && input.filter !== null) {
    filterList.push(input.filter);
  }

  const filterBreakdown: FilterShiftBreakdown[] = filterList.map((filterItem) => {
    const exactOffsetMm = calculateFilterBackfocusOffsetExactMm(
      filterItem.specs.thicknessMm,
      filterItem.specs.refractiveIndex,
    );
    return {
      filterSlug: filterItem.slug,
      filterName: filterItem.name,
      thicknessMm: filterItem.specs.thicknessMm,
      refractiveIndex: filterItem.specs.refractiveIndex,
      exactOffsetMm,
      offsetMm: roundTo(exactOffsetMm, 2),
    };
  });

  if (input.customFilterThicknessMm !== undefined && input.customFilterThicknessMm > 0) {
    const refractiveIndex = input.customFilterRefractiveIndex ?? DEFAULT_FILTER_REFRACTIVE_INDEX;
    const exactOffsetMm = calculateFilterBackfocusOffsetExactMm(input.customFilterThicknessMm, refractiveIndex);
    filterBreakdown.push({
      filterSlug: null,
      filterName: `Custom ${String(input.customFilterThicknessMm)}mm filter`,
      thicknessMm: input.customFilterThicknessMm,
      refractiveIndex,
      exactOffsetMm,
      offsetMm: roundTo(exactOffsetMm, 2),
    });
  }

  const filterOffsetExactMm = filterBreakdown.reduce((sum, entry) => sum + entry.exactOffsetMm, 0);
  const filterOffsetMm = roundTo(filterOffsetExactMm, 2);

  const { flangeDistanceMm: cameraFlangeMm, tiltPlateRemoved } = resolveCameraFlangeDistanceMm(
    camera,
    input.removeTiltPlate === true,
  );

  const effectiveTargetMm = isStrict && baseTargetMm !== null ? roundTo(baseTargetMm + filterOffsetExactMm, 2) : null;
  const availableForTrainBeforeCameraMm =
    effectiveTargetMm !== null ? roundTo(effectiveTargetMm - cameraFlangeMm, 2) : null;

  return {
    otaSlug: ota.slug,
    cameraSlug: camera.slug,
    reducerSlug,
    backfocusMode: ota.specs.backfocusMode,
    isStrict,
    resolutionReason,
    appliedOverrideId,
    baseTargetMm,
    filterOffsetExactMm: roundTo(filterOffsetExactMm, 4),
    filterOffsetMm,
    filterBreakdown,
    effectiveTargetMm,
    cameraFlangeMm,
    tiltPlateRemoved,
    availableForTrainBeforeCameraMm,
    notes,
  };
}
