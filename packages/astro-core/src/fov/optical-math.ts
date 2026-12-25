import {
  degToArcmin,
  degToArcsec,
  roundTo,
  type CameraItem,
  type OpticalAccessoryItem,
  type OtaItem,
} from "@astrogear/catalog/runtime";
import { getDeepSkyTargetById, type DeepSkyTarget } from "./targets";

export type BinningFactor = 1 | 2 | 3 | 4;

export const SEEING_PRESETS_ARCSEC = [1.5, 2.5, 3.5] as const;
export type SeeingPresetArcsec = (typeof SEEING_PRESETS_ARCSEC)[number];

export type SamplingDiagnosisTier =
  "severely_oversampled" | "oversampled" | "optimal" | "undersampled" | "severely_undersampled";

export type VignettingStatus = "safe" | "caution" | "danger";

export type VignettingCode = "IMAGE_CIRCLE_AMPLE" | "IMAGE_CIRCLE_EDGE_CAUTION" | "IMAGE_CIRCLE_EXCEEDED_VIGNETTING";

export interface CustomOpticalOtaInput {
  readonly apertureMm: number;
  readonly focalLengthMm: number;
  readonly imageCircleMm?: number | null | undefined;
}

export interface CustomOpticalCameraInput {
  readonly sensorWidthMm: number;
  readonly sensorHeightMm: number;
  readonly pixelSizeUm: number;
  readonly diagonalMm?: number | undefined;
}

export interface OpticalMathInput {
  readonly ota: OtaItem | CustomOpticalOtaInput;
  readonly camera: CameraItem | CustomOpticalCameraInput;
  readonly reducerOrBarlow?: OpticalAccessoryItem | null | undefined;
  readonly magnificationFactor?: number | undefined;
  readonly binning?: BinningFactor | undefined;
  readonly seeingArcsec?: number | undefined;
  readonly imageCircleOverrideMm?: number | null | undefined;
  readonly target?: DeepSkyTarget | string | undefined;
}

export interface SamplingDiagnosis {
  readonly tier: SamplingDiagnosisTier;
  readonly imageScaleArcsecPerPx: number;
  readonly seeingArcsec: number;
  readonly nyquistOptimalMinArcsecPerPx: number;
  readonly nyquistOptimalMaxArcsecPerPx: number;
  readonly recommendedBinning: BinningFactor;
  readonly diagnosisCode: string;
}

export interface VignettingDiagnosis {
  readonly status: VignettingStatus;
  readonly code: VignettingCode;
  readonly sensorDiagonalMm: number;
  readonly imageCircleMm: number;
  readonly coverageRatioPct: number;
  readonly marginMm: number;
}

export interface OpticalTargetFraming {
  readonly target: DeepSkyTarget;
  readonly targetSpanLongPct: number;
  readonly targetSpanShortPct: number;
  readonly targetCapturedPct: number;
  readonly isCropped: boolean;
}

export interface OpticalMathResult {
  readonly apertureMm: number;
  readonly nativeFocalLengthMm: number;
  readonly magnificationFactor: number;
  readonly effectiveFocalLengthMm: number;
  readonly effectiveFocalRatio: number;
  readonly binning: BinningFactor;
  readonly effectivePixelSizeUm: number;
  readonly sensorWidthMm: number;
  readonly sensorHeightMm: number;
  readonly sensorDiagonalMm: number;
  readonly fovWidthDeg: number;
  readonly fovHeightDeg: number;
  readonly fovDiagonalDeg: number;
  readonly fovWidthArcmin: number;
  readonly fovHeightArcmin: number;
  readonly fovDiagonalArcmin: number;
  readonly fovWidthArcsec: number;
  readonly fovHeightArcsec: number;
  readonly imageScaleArcsecPerPx: number;
  readonly sampling: SamplingDiagnosis;
  readonly vignetting: VignettingDiagnosis | null;
  readonly targetFraming: OpticalTargetFraming | null;
}

const RAD_TO_DEG = 180 / Math.PI;
const ARCSEC_SCALE_CONSTANT = 206.265;

function isOtaItem(ota: OtaItem | CustomOpticalOtaInput): ota is OtaItem {
  return "category" in ota;
}

function isCameraItem(camera: CameraItem | CustomOpticalCameraInput): camera is CameraItem {
  return "category" in camera;
}

function computeExactFovDeg(sensorDimensionMm: number, effectiveFocalLengthMm: number): number {
  return 2 * Math.atan(sensorDimensionMm / (2 * effectiveFocalLengthMm)) * RAD_TO_DEG;
}

function computeRecommendedBinning(
  nativePixelScaleArcsec: number,
  nyquistMin: number,
  nyquistMax: number,
): BinningFactor {
  const bins: readonly BinningFactor[] = [1, 2, 3, 4];
  const midpoint = (nyquistMin + nyquistMax) / 2;

  let bestBin: BinningFactor = 1;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const bin of bins) {
    const scale = nativePixelScaleArcsec * bin;
    const inBand = scale >= nyquistMin && scale <= nyquistMax;
    const penalty = inBand ? 0 : 100;
    const score = penalty + Math.abs(scale - midpoint);
    if (score < bestScore) {
      bestScore = score;
      bestBin = bin;
    }
  }
  return bestBin;
}

export function diagnoseSampling(
  imageScaleArcsecPerPx: number,
  seeingArcsec: number,
  nativeBin1ScaleArcsecPerPx?: number,
): SamplingDiagnosis {
  if (
    !Number.isFinite(imageScaleArcsecPerPx) ||
    imageScaleArcsecPerPx <= 0 ||
    !Number.isFinite(seeingArcsec) ||
    seeingArcsec <= 0
  ) {
    throw new RangeError("imageScaleArcsecPerPx and seeingArcsec must be finite positive numbers");
  }
  if (
    nativeBin1ScaleArcsecPerPx !== undefined &&
    (!Number.isFinite(nativeBin1ScaleArcsecPerPx) || nativeBin1ScaleArcsecPerPx <= 0)
  ) {
    throw new RangeError("nativeBin1ScaleArcsecPerPx must be a finite positive number");
  }

  const nyquistMin = seeingArcsec / 3;
  const nyquistMax = seeingArcsec / 1.5;
  const severelyOversampledBoundary = seeingArcsec / 5;
  const severelyUndersampledBoundary = seeingArcsec * 1.5;

  let tier: SamplingDiagnosisTier;
  if (imageScaleArcsecPerPx < severelyOversampledBoundary) {
    tier = "severely_oversampled";
  } else if (imageScaleArcsecPerPx < nyquistMin) {
    tier = "oversampled";
  } else if (imageScaleArcsecPerPx <= nyquistMax) {
    tier = "optimal";
  } else if (imageScaleArcsecPerPx <= severelyUndersampledBoundary) {
    tier = "undersampled";
  } else {
    tier = "severely_undersampled";
  }

  const baseScale = nativeBin1ScaleArcsecPerPx ?? imageScaleArcsecPerPx;
  const recommendedBinning = computeRecommendedBinning(baseScale, nyquistMin, nyquistMax);

  return {
    tier,
    imageScaleArcsecPerPx: roundTo(imageScaleArcsecPerPx, 2),
    seeingArcsec: roundTo(seeingArcsec, 2),
    nyquistOptimalMinArcsecPerPx: roundTo(nyquistMin, 2),
    nyquistOptimalMaxArcsecPerPx: roundTo(nyquistMax, 2),
    recommendedBinning,
    diagnosisCode: `SAMPLING_${tier.toUpperCase()}`,
  };
}

export function diagnoseImageCircleVignetting(sensorDiagonalMm: number, imageCircleMm: number): VignettingDiagnosis {
  if (
    !Number.isFinite(sensorDiagonalMm) ||
    sensorDiagonalMm <= 0 ||
    !Number.isFinite(imageCircleMm) ||
    imageCircleMm <= 0
  ) {
    throw new RangeError("sensorDiagonalMm and imageCircleMm must be finite positive numbers");
  }

  const ratio = sensorDiagonalMm / imageCircleMm;
  const coverageRatioPct = roundTo(ratio * 100, 1);
  const marginMm = roundTo(imageCircleMm - sensorDiagonalMm, 2);

  let status: VignettingStatus;
  let code: VignettingCode;
  if (ratio <= 0.9) {
    status = "safe";
    code = "IMAGE_CIRCLE_AMPLE";
  } else if (ratio <= 1.02) {
    status = "caution";
    code = "IMAGE_CIRCLE_EDGE_CAUTION";
  } else {
    status = "danger";
    code = "IMAGE_CIRCLE_EXCEEDED_VIGNETTING";
  }

  return {
    status,
    code,
    sensorDiagonalMm: roundTo(sensorDiagonalMm, 2),
    imageCircleMm: roundTo(imageCircleMm, 2),
    coverageRatioPct,
    marginMm,
  };
}

export function calculateOpticalFov(input: OpticalMathInput): OpticalMathResult {
  const apertureMm = isOtaItem(input.ota) ? input.ota.specs.apertureMm : input.ota.apertureMm;
  const nativeFocalLengthMm = isOtaItem(input.ota) ? input.ota.specs.focalLengthMm : input.ota.focalLengthMm;
  const otaImageCircleMm = isOtaItem(input.ota) ? input.ota.specs.imageCircleMm : (input.ota.imageCircleMm ?? null);

  const sensorWidthMm = isCameraItem(input.camera) ? input.camera.specs.sensorWidthMm : input.camera.sensorWidthMm;
  const sensorHeightMm = isCameraItem(input.camera) ? input.camera.specs.sensorHeightMm : input.camera.sensorHeightMm;
  const pixelSizeUm = isCameraItem(input.camera) ? input.camera.specs.pixelSizeUm : input.camera.pixelSizeUm;
  const sensorDiagonalMm = isCameraItem(input.camera)
    ? input.camera.specs.diagonalMm
    : (input.camera.diagonalMm ?? Math.hypot(sensorWidthMm, sensorHeightMm));

  const magnificationFactor = input.magnificationFactor ?? input.reducerOrBarlow?.specs.magnificationFactor ?? 1.0;
  const binning: BinningFactor = input.binning ?? 1;
  const seeingArcsec = input.seeingArcsec ?? 2.5;

  if (
    !Number.isFinite(apertureMm) ||
    apertureMm <= 0 ||
    !Number.isFinite(nativeFocalLengthMm) ||
    nativeFocalLengthMm <= 0 ||
    !Number.isFinite(magnificationFactor) ||
    magnificationFactor <= 0
  ) {
    throw new RangeError("apertureMm, focalLengthMm, and magnificationFactor must be finite positive numbers");
  }
  if (
    !Number.isFinite(sensorWidthMm) ||
    sensorWidthMm <= 0 ||
    !Number.isFinite(sensorHeightMm) ||
    sensorHeightMm <= 0 ||
    !Number.isFinite(pixelSizeUm) ||
    pixelSizeUm <= 0 ||
    !Number.isFinite(sensorDiagonalMm) ||
    sensorDiagonalMm <= 0
  ) {
    throw new RangeError("sensor dimensions and pixelSizeUm must be finite positive numbers");
  }
  if (!Number.isFinite(seeingArcsec) || seeingArcsec <= 0) {
    throw new RangeError("seeingArcsec must be a finite positive number");
  }

  const effectiveFocalLengthMm = nativeFocalLengthMm * magnificationFactor;
  const effectiveFocalRatio = effectiveFocalLengthMm / apertureMm;
  const effectivePixelSizeUm = pixelSizeUm * binning;

  const rawFovWidthDeg = computeExactFovDeg(sensorWidthMm, effectiveFocalLengthMm);
  const rawFovHeightDeg = computeExactFovDeg(sensorHeightMm, effectiveFocalLengthMm);
  const rawFovDiagonalDeg = computeExactFovDeg(sensorDiagonalMm, effectiveFocalLengthMm);

  const rawImageScale = (ARCSEC_SCALE_CONSTANT * effectivePixelSizeUm) / effectiveFocalLengthMm;
  const rawBin1Scale = (ARCSEC_SCALE_CONSTANT * pixelSizeUm) / effectiveFocalLengthMm;

  const sampling = diagnoseSampling(rawImageScale, seeingArcsec, rawBin1Scale);

  const resolvedImageCircleMm =
    input.imageCircleOverrideMm !== undefined ? input.imageCircleOverrideMm : otaImageCircleMm;
  if (resolvedImageCircleMm !== null && (!Number.isFinite(resolvedImageCircleMm) || resolvedImageCircleMm <= 0)) {
    throw new RangeError("imageCircleMm must be a finite positive number when specified");
  }
  const vignetting =
    resolvedImageCircleMm !== null ? diagnoseImageCircleVignetting(sensorDiagonalMm, resolvedImageCircleMm) : null;

  let targetFraming: OpticalTargetFraming | null = null;
  if (input.target !== undefined) {
    const resolvedTarget = typeof input.target === "string" ? getDeepSkyTargetById(input.target) : input.target;
    if (resolvedTarget !== undefined) {
      const frameLong = Math.max(rawFovWidthDeg, rawFovHeightDeg);
      const frameShort = Math.min(rawFovWidthDeg, rawFovHeightDeg);
      const targetLong = Math.max(resolvedTarget.angularWidthDeg, resolvedTarget.angularHeightDeg);
      const targetShort = Math.min(resolvedTarget.angularWidthDeg, resolvedTarget.angularHeightDeg);
      const capturedLong = Math.min(frameLong, targetLong);
      const capturedShort = Math.min(frameShort, targetShort);
      const targetArea = Math.max(targetLong * targetShort, 1e-6);

      targetFraming = {
        target: resolvedTarget,
        targetSpanLongPct: roundTo((targetLong / frameLong) * 100, 1),
        targetSpanShortPct: roundTo((targetShort / frameShort) * 100, 1),
        targetCapturedPct: roundTo(((capturedLong * capturedShort) / targetArea) * 100, 1),
        isCropped: frameLong + 1e-6 < targetLong || frameShort + 1e-6 < targetShort,
      };
    }
  }

  return {
    apertureMm: roundTo(apertureMm, 2),
    nativeFocalLengthMm: roundTo(nativeFocalLengthMm, 2),
    magnificationFactor: roundTo(magnificationFactor, 3),
    effectiveFocalLengthMm: roundTo(effectiveFocalLengthMm, 2),
    effectiveFocalRatio: roundTo(effectiveFocalRatio, 2),
    binning,
    effectivePixelSizeUm: roundTo(effectivePixelSizeUm, 2),
    sensorWidthMm: roundTo(sensorWidthMm, 2),
    sensorHeightMm: roundTo(sensorHeightMm, 2),
    sensorDiagonalMm: roundTo(sensorDiagonalMm, 2),
    fovWidthDeg: roundTo(rawFovWidthDeg, 4),
    fovHeightDeg: roundTo(rawFovHeightDeg, 4),
    fovDiagonalDeg: roundTo(rawFovDiagonalDeg, 4),
    fovWidthArcmin: roundTo(degToArcmin(rawFovWidthDeg), 2),
    fovHeightArcmin: roundTo(degToArcmin(rawFovHeightDeg), 2),
    fovDiagonalArcmin: roundTo(degToArcmin(rawFovDiagonalDeg), 2),
    fovWidthArcsec: roundTo(degToArcsec(rawFovWidthDeg), 1),
    fovHeightArcsec: roundTo(degToArcsec(rawFovHeightDeg), 1),
    imageScaleArcsecPerPx: roundTo(rawImageScale, 2),
    sampling,
    vignetting,
    targetFraming,
  };
}
