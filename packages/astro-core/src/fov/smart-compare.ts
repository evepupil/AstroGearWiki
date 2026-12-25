import { degToArcmin, roundTo, type SmartTelescopeItem } from "@astrogear/catalog/runtime";
import { DEFAULT_TARGET_ID, getDeepSkyTargetById, type DeepSkyTarget } from "./targets";

export type SmartMosaicMode = "native" | "mosaic_2x2" | "custom_mosaic";

export type SmartFramingVerdict =
  "fits_comfortably" | "fits_tight" | "too_wide_small_target" | "cropped_use_mosaic" | "cropped_even_in_mosaic";

export interface SmartFovFrameMetrics {
  readonly widthDeg: number;
  readonly heightDeg: number;
  readonly widthArcmin: number;
  readonly heightArcmin: number;
  readonly areaSqDeg: number;
  /** Percentage of the frame's long axis spanned by the target's long axis (values >100 indicate overflow). */
  readonly targetSpanLongPct: number;
  /** Percentage of the frame's short axis spanned by the target's short axis (values >100 indicate overflow). */
  readonly targetSpanShortPct: number;
  /** Percentage of the target bounding area captured inside the best-aligned frame (100% means uncropped). */
  readonly targetCapturedPct: number;
  /** Percentage of the frame area filled by the captured portion of the target. */
  readonly frameCoveragePct: number;
  readonly isCropped: boolean;
}

export interface SmartCompareEntry {
  readonly item: SmartTelescopeItem;
  readonly nativeFrame: SmartFovFrameMetrics;
  readonly mosaic2x2Frame: SmartFovFrameMetrics | null;
  readonly activeFrame: SmartFovFrameMetrics;
  readonly activeModeApplied: SmartMosaicMode;
  readonly pixelScaleArcsecPerPx: number;
  readonly framingVerdict: SmartFramingVerdict;
  readonly highlightKeys: readonly string[];
}

export interface SmartCompareSummaryPoint {
  readonly code: "BEST_FRAMING" | "MOST_PORTABLE" | "LONGEST_BATTERY" | "WIDEST_NATIVE_FOV" | "MOSAIC_REQUIRED";
  readonly messageKey: string;
  readonly telescopeSlug: string;
  readonly params: Readonly<Record<string, string | number | boolean>>;
}

export interface SmartCompareConclusion {
  readonly bestFramingSlug: string;
  readonly mostPortableSlug: string;
  readonly longestBatterySlug: string | null;
  readonly widestNativeFovSlug: string;
  readonly widestMosaicFovSlug: string | null;
  readonly summaryPoints: readonly SmartCompareSummaryPoint[];
}

export interface SmartCompareOptions {
  readonly mode?: SmartMosaicMode | undefined;
  readonly mosaicCols?: number | undefined;
  readonly mosaicRows?: number | undefined;
  readonly mosaicOverlapPct?: number | undefined;
}

export interface SmartCompareResult {
  readonly target: DeepSkyTarget;
  readonly requestedMode: SmartMosaicMode;
  readonly entries: readonly SmartCompareEntry[];
  readonly conclusion: SmartCompareConclusion;
}

const ARCSEC_PER_RADIAN_FACTOR = 206.265;
export const MAX_SMART_COMPARE_ITEMS = 4;

function computeFrameMetrics(widthDeg: number, heightDeg: number, target: DeepSkyTarget): SmartFovFrameMetrics {
  const safeW = Math.max(widthDeg, 0.0001);
  const safeH = Math.max(heightDeg, 0.0001);

  const frameLong = Math.max(safeW, safeH);
  const frameShort = Math.min(safeW, safeH);
  const targetLong = Math.max(target.angularWidthDeg, target.angularHeightDeg);
  const targetShort = Math.min(target.angularWidthDeg, target.angularHeightDeg);

  const targetSpanLongPct = roundTo((targetLong / frameLong) * 100, 1);
  const targetSpanShortPct = roundTo((targetShort / frameShort) * 100, 1);

  const capturedLong = Math.min(frameLong, targetLong);
  const capturedShort = Math.min(frameShort, targetShort);
  const targetArea = Math.max(targetLong * targetShort, 0.000001);
  const frameArea = frameLong * frameShort;

  const targetCapturedPct = roundTo(((capturedLong * capturedShort) / targetArea) * 100, 1);
  const frameCoveragePct = roundTo(((capturedLong * capturedShort) / frameArea) * 100, 1);
  const isCropped = frameLong + 1e-6 < targetLong || frameShort + 1e-6 < targetShort;

  return {
    widthDeg: roundTo(safeW, 3),
    heightDeg: roundTo(safeH, 3),
    widthArcmin: roundTo(degToArcmin(safeW), 1),
    heightArcmin: roundTo(degToArcmin(safeH), 1),
    areaSqDeg: roundTo(frameArea, 3),
    targetSpanLongPct,
    targetSpanShortPct,
    targetCapturedPct,
    frameCoveragePct,
    isCropped,
  };
}

function resolveTarget(targetOrId: DeepSkyTarget | string): DeepSkyTarget {
  if (typeof targetOrId !== "string") {
    return targetOrId;
  }
  const found = getDeepSkyTargetById(targetOrId);
  if (found !== undefined) {
    return found;
  }
  const fallback = getDeepSkyTargetById(DEFAULT_TARGET_ID);
  if (fallback === undefined) {
    throw new Error(`Built-in default target "${DEFAULT_TARGET_ID}" is missing`);
  }
  return fallback;
}

function classifyFramingVerdict(
  nativeFrame: SmartFovFrameMetrics,
  mosaicFrame: SmartFovFrameMetrics | null,
  activeFrame: SmartFovFrameMetrics,
): SmartFramingVerdict {
  if (!activeFrame.isCropped) {
    if (activeFrame.targetSpanLongPct > 85 || activeFrame.targetSpanShortPct > 85) {
      return "fits_tight";
    }
    if (activeFrame.targetSpanLongPct < 25) {
      return "too_wide_small_target";
    }
    return "fits_comfortably";
  }

  if (nativeFrame.isCropped && mosaicFrame !== null && !mosaicFrame.isCropped) {
    return "cropped_use_mosaic";
  }
  return "cropped_even_in_mosaic";
}

function scoreFramingQuality(frame: SmartFovFrameMetrics): number {
  if (!frame.isCropped) {
    // Prefer uncropped frames where the target fills ~55%-75% of the long axis.
    const distanceFromIdeal = Math.abs(frame.targetSpanLongPct - 65);
    return 1000 - distanceFromIdeal + frame.frameCoveragePct * 0.2;
  }
  return frame.targetCapturedPct;
}

export function compareSmartTelescopes(
  telescopes: readonly SmartTelescopeItem[],
  targetOrId: DeepSkyTarget | string,
  options: SmartCompareOptions = {},
): SmartCompareResult {
  if (telescopes.length < 1 || telescopes.length > MAX_SMART_COMPARE_ITEMS) {
    throw new RangeError(
      `compareSmartTelescopes requires between 1 and ${String(MAX_SMART_COMPARE_ITEMS)} smart telescopes, received ${String(telescopes.length)}`,
    );
  }

  const target = resolveTarget(targetOrId);
  const requestedMode: SmartMosaicMode = options.mode ?? "native";
  if (options.mosaicCols !== undefined && !Number.isFinite(options.mosaicCols)) {
    throw new RangeError("mosaicCols must be a finite number");
  }
  if (options.mosaicRows !== undefined && !Number.isFinite(options.mosaicRows)) {
    throw new RangeError("mosaicRows must be a finite number");
  }
  if (options.mosaicOverlapPct !== undefined && !Number.isFinite(options.mosaicOverlapPct)) {
    throw new RangeError("mosaicOverlapPct must be a finite number");
  }
  const mosaicCols = Math.max(1, Math.min(4, Math.round(options.mosaicCols ?? 2)));
  const mosaicRows = Math.max(1, Math.min(4, Math.round(options.mosaicRows ?? 2)));
  const overlapFraction = Math.max(0, Math.min(0.4, (options.mosaicOverlapPct ?? 10) / 100));

  const entries: SmartCompareEntry[] = telescopes.map((item) => {
    const { specs } = item;
    const nativeFrame = computeFrameMetrics(specs.nativeFovWdeg, specs.nativeFovHdeg, target);

    let mosaic2x2Frame: SmartFovFrameMetrics | null = null;
    if (specs.supportsMosaic) {
      const mosaicW = specs.maxMosaicFovWdeg ?? specs.nativeFovWdeg * 2;
      const mosaicH = specs.maxMosaicFovHdeg ?? specs.nativeFovHdeg * 2;
      mosaic2x2Frame = computeFrameMetrics(mosaicW, mosaicH, target);
    }

    let activeFrame = nativeFrame;
    let activeModeApplied: SmartMosaicMode = "native";
    if (requestedMode === "mosaic_2x2" && mosaic2x2Frame !== null) {
      activeFrame = mosaic2x2Frame;
      activeModeApplied = "mosaic_2x2";
    } else if (requestedMode === "custom_mosaic" && specs.supportsMosaic) {
      const rawCustomW = specs.nativeFovWdeg * (mosaicCols - (mosaicCols - 1) * overlapFraction);
      const rawCustomH = specs.nativeFovHdeg * (mosaicRows - (mosaicRows - 1) * overlapFraction);
      const boundedW =
        specs.maxMosaicFovWdeg !== undefined && specs.maxMosaicFovWdeg !== null
          ? Math.min(rawCustomW, specs.maxMosaicFovWdeg)
          : rawCustomW;
      const boundedH =
        specs.maxMosaicFovHdeg !== undefined && specs.maxMosaicFovHdeg !== null
          ? Math.min(rawCustomH, specs.maxMosaicFovHdeg)
          : rawCustomH;
      activeFrame = computeFrameMetrics(boundedW, boundedH, target);
      activeModeApplied = "custom_mosaic";
    }

    const pixelScaleArcsecPerPx = roundTo((ARCSEC_PER_RADIAN_FACTOR * specs.pixelSizeUm) / specs.focalLengthMm, 2);
    const framingVerdict = classifyFramingVerdict(nativeFrame, mosaic2x2Frame, activeFrame);

    const highlightKeys: string[] = [`smart_compare.verdict.${framingVerdict}`];
    if (specs.totalWeightKg <= 2.0) {
      highlightKeys.push("smart_compare.portability.ultralight");
    } else if (specs.totalWeightKg <= 3.5) {
      highlightKeys.push("smart_compare.portability.backpack_friendly");
    } else {
      highlightKeys.push("smart_compare.portability.tripod_oriented");
    }
    if (specs.batteryHours !== undefined && specs.batteryHours !== null && specs.batteryHours >= 5.5) {
      highlightKeys.push("smart_compare.battery.long_session");
    }
    if (specs.eqModeSupported) {
      highlightKeys.push("smart_compare.tracking.eq_mode_supported");
    }
    if (specs.supportsMosaic && nativeFrame.isCropped && mosaic2x2Frame !== null && !mosaic2x2Frame.isCropped) {
      highlightKeys.push("smart_compare.framing.mosaic_unlocks_full_target");
    }

    return {
      item,
      nativeFrame,
      mosaic2x2Frame,
      activeFrame,
      activeModeApplied,
      pixelScaleArcsecPerPx,
      framingVerdict,
      highlightKeys,
    };
  });

  const firstEntry = entries[0];
  if (firstEntry === undefined) {
    throw new Error("Expected at least one smart telescope comparison entry");
  }

  let bestFraming = firstEntry;
  let mostPortable = firstEntry;
  let widestNative = firstEntry;
  let longestBattery: SmartCompareEntry | null =
    firstEntry.item.specs.batteryHours !== undefined && firstEntry.item.specs.batteryHours !== null ? firstEntry : null;
  let widestMosaic: SmartCompareEntry | null = firstEntry.mosaic2x2Frame !== null ? firstEntry : null;

  for (const entry of entries.slice(1)) {
    if (scoreFramingQuality(entry.activeFrame) > scoreFramingQuality(bestFraming.activeFrame)) {
      bestFraming = entry;
    }
    if (entry.item.specs.totalWeightKg < mostPortable.item.specs.totalWeightKg) {
      mostPortable = entry;
    }
    if (entry.nativeFrame.areaSqDeg > widestNative.nativeFrame.areaSqDeg) {
      widestNative = entry;
    }
    const entryBattery = entry.item.specs.batteryHours;
    if (entryBattery !== undefined && entryBattery !== null) {
      const currentBestBattery = longestBattery?.item.specs.batteryHours ?? -1;
      if (entryBattery > currentBestBattery) {
        longestBattery = entry;
      }
    }
    if (entry.mosaic2x2Frame !== null) {
      const currentBestMosaicArea = widestMosaic?.mosaic2x2Frame?.areaSqDeg ?? -1;
      if (entry.mosaic2x2Frame.areaSqDeg > currentBestMosaicArea) {
        widestMosaic = entry;
      }
    }
  }

  const summaryPoints: SmartCompareSummaryPoint[] = [
    {
      code: "BEST_FRAMING",
      messageKey: "smart_compare.summary.best_framing",
      telescopeSlug: bestFraming.item.slug,
      params: {
        telescope: bestFraming.item.name,
        target: target.catalogCode,
        capturedPct: bestFraming.activeFrame.targetCapturedPct,
        verdict: bestFraming.framingVerdict,
      },
    },
    {
      code: "MOST_PORTABLE",
      messageKey: "smart_compare.summary.most_portable",
      telescopeSlug: mostPortable.item.slug,
      params: {
        telescope: mostPortable.item.name,
        weightKg: mostPortable.item.specs.totalWeightKg,
      },
    },
    {
      code: "WIDEST_NATIVE_FOV",
      messageKey: "smart_compare.summary.widest_native_fov",
      telescopeSlug: widestNative.item.slug,
      params: {
        telescope: widestNative.item.name,
        fovWdeg: widestNative.nativeFrame.widthDeg,
        fovHdeg: widestNative.nativeFrame.heightDeg,
      },
    },
  ];

  if (longestBattery?.item.specs.batteryHours != null) {
    summaryPoints.push({
      code: "LONGEST_BATTERY",
      messageKey: "smart_compare.summary.longest_battery",
      telescopeSlug: longestBattery.item.slug,
      params: {
        telescope: longestBattery.item.name,
        batteryHours: longestBattery.item.specs.batteryHours,
      },
    });
  }

  for (const entry of entries) {
    if (entry.framingVerdict === "cropped_use_mosaic") {
      summaryPoints.push({
        code: "MOSAIC_REQUIRED",
        messageKey: "smart_compare.summary.mosaic_required",
        telescopeSlug: entry.item.slug,
        params: {
          telescope: entry.item.name,
          target: target.catalogCode,
          nativeCapturedPct: entry.nativeFrame.targetCapturedPct,
          mosaicCapturedPct: entry.mosaic2x2Frame?.targetCapturedPct ?? entry.nativeFrame.targetCapturedPct,
        },
      });
    }
  }

  return {
    target,
    requestedMode,
    entries,
    conclusion: {
      bestFramingSlug: bestFraming.item.slug,
      mostPortableSlug: mostPortable.item.slug,
      longestBatterySlug: longestBattery?.item.slug ?? null,
      widestNativeFovSlug: widestNative.item.slug,
      widestMosaicFovSlug: widestMosaic?.item.slug ?? null,
      summaryPoints,
    },
  };
}
