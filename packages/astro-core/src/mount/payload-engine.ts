import { roundTo, type MountDriveType, type MountItem, type MountSpecs } from "@astrogear/catalog/runtime";

export type PayloadSafetyStatus = "safe" | "caution" | "tight" | "danger";

export type PayloadWarningSeverity = "info" | "caution" | "danger";

export type PayloadWarningCode =
  | "WORM_PHOTO_CAUTION_ZONE"
  | "WORM_PHOTO_TIGHT_ZONE"
  | "WORM_PHOTO_OVERLOAD"
  | "LONG_TUBE_WIND_AND_MOMENT_ARM"
  | "LONG_FOCAL_GUIDING_SENSITIVITY"
  | "HARMONIC_NEAR_CAPACITY"
  | "HARMONIC_OVER_CAPACITY"
  | "HARMONIC_REQUIRES_COUNTERWEIGHT_KIT"
  | "COUNTERWEIGHT_EXCEEDS_MAX"
  | "HARMONIC_OVER_COUNTERWEIGHTED"
  | "HARMONIC_TORQUE_NEAR_LIMIT"
  | "HARMONIC_TORQUE_LIMIT_EXCEEDED"
  | "HARMONIC_TORQUE_LIMIT_UNKNOWN"
  | "HARMONIC_TRIPOD_TIP_OVER_RISK"
  | "ALT_AZ_FIELD_ROTATION_LIMIT"
  | "ALT_AZ_OVER_CAPACITY";

export interface PayloadWarning {
  readonly code: PayloadWarningCode;
  readonly severity: PayloadWarningSeverity;
  readonly params?: Readonly<Record<string, string | number | boolean>>;
}

export interface HarmonicCounterweightCheck {
  readonly useCounterweight: boolean;
  readonly counterweightKg: number;
  readonly maxCounterweightKg: number | null;
  readonly exceedsMaxCounterweight: boolean;
  readonly appliedLimitMode: "no_counterweight" | "with_counterweight";
}

export interface HarmonicTorqueEstimate {
  readonly momentArmM: number;
  readonly payloadTorqueNm: number;
  /** Signed net torque (payload torque minus counterweight counter-torque). Negative indicates over-counterweighting. */
  readonly signedNetTorqueNm: number;
  /** Absolute net torque magnitude acting on the strain-wave drive. */
  readonly netTorqueNm: number;
  readonly overCounterweighted: boolean;
  readonly maxTorqueKnown: boolean;
  readonly maxTorqueNm: number | null;
  readonly referenceSafeTorqueNm: number;
  readonly exceedsTorqueLimit: boolean;
}

export interface MountPayloadInput {
  readonly mount: MountItem | MountSpecs;
  readonly payloadKg: number;
  readonly useCounterweight?: boolean | undefined;
  readonly counterweightKg?: number | undefined;
  readonly tubeLengthMm?: number | null | undefined;
  readonly focalLengthMm?: number | null | undefined;
  /** Distance in meters from RA axis center to payload center of gravity (defaults to 0.20 m). */
  readonly momentArmM?: number | undefined;
}

export interface MountPayloadEvaluation {
  readonly driveType: MountDriveType;
  readonly status: PayloadSafetyStatus;
  readonly payloadKg: number;
  readonly effectiveLimitKg: number;
  readonly recommendedPhotoMaxKg: number;
  readonly utilizationPct: number;
  readonly remainingCapacityKg: number;
  readonly supportsLongExposureEq: boolean;
  readonly longTubePenaltyApplied: boolean;
  readonly counterweightCheck: HarmonicCounterweightCheck | null;
  readonly torqueEstimate: HarmonicTorqueEstimate | null;
  readonly warnings: readonly PayloadWarning[];
}

const GRAVITY_M_S2 = 9.80665;
const DEFAULT_PAYLOAD_MOMENT_ARM_M = 0.2;
const DEFAULT_CW_MOMENT_ARM_M = 0.25;
const LONG_TUBE_THRESHOLD_MM = 700;
const LONG_FOCAL_THRESHOLD_MM = 1000;
const HARMONIC_REFERENCE_TORQUE_NM = 15.0;
const OVER_COUNTERWEIGHT_THRESHOLD_NM = -0.5;
const WORM_HARD_PHOTO_CEILING_RATIO = 0.65;

const STATUS_SEVERITY_RANK: Readonly<Record<PayloadSafetyStatus, number>> = {
  safe: 0,
  caution: 1,
  tight: 2,
  danger: 3,
};

function escalateStatus(current: PayloadSafetyStatus, target: PayloadSafetyStatus): PayloadSafetyStatus {
  return STATUS_SEVERITY_RANK[target] > STATUS_SEVERITY_RANK[current] ? target : current;
}

function extractMountSpecs(mount: MountItem | MountSpecs): MountSpecs {
  return "specs" in mount ? mount.specs : mount;
}

function evaluateLongTubeWarnings(
  tubeLengthMm: number | null | undefined,
  focalLengthMm: number | null | undefined,
): { readonly warnings: PayloadWarning[]; readonly applied: boolean } {
  const warnings: PayloadWarning[] = [];
  if (
    tubeLengthMm !== undefined &&
    tubeLengthMm !== null &&
    Number.isFinite(tubeLengthMm) &&
    tubeLengthMm >= LONG_TUBE_THRESHOLD_MM
  ) {
    warnings.push({
      code: "LONG_TUBE_WIND_AND_MOMENT_ARM",
      severity: "caution",
      params: { tubeLengthMm, thresholdMm: LONG_TUBE_THRESHOLD_MM },
    });
  }
  if (
    focalLengthMm !== undefined &&
    focalLengthMm !== null &&
    Number.isFinite(focalLengthMm) &&
    focalLengthMm >= LONG_FOCAL_THRESHOLD_MM
  ) {
    warnings.push({
      code: "LONG_FOCAL_GUIDING_SENSITIVITY",
      severity: "caution",
      params: { focalLengthMm, thresholdMm: LONG_FOCAL_THRESHOLD_MM },
    });
  }
  return { warnings, applied: warnings.length > 0 };
}

export function sumImagingPayloadKg(weightsKg: readonly (number | null | undefined)[]): number {
  let total = 0;
  for (const weight of weightsKg) {
    if (weight !== undefined && weight !== null && Number.isFinite(weight) && weight > 0) {
      total += weight;
    }
  }
  return roundTo(total, 3);
}

export function evaluateMountPayload(input: MountPayloadInput): MountPayloadEvaluation {
  if (!Number.isFinite(input.payloadKg) || input.payloadKg < 0) {
    throw new RangeError("payloadKg must be a finite non-negative number");
  }

  const specs = extractMountSpecs(input.mount);
  const payloadKg = roundTo(input.payloadKg, 3);
  const longTube = evaluateLongTubeWarnings(input.tubeLengthMm, input.focalLengthMm);

  if (specs.driveType === "german_worm") {
    const ratedPayloadKg = specs.ratedPayloadKg;
    if (ratedPayloadKg === undefined || ratedPayloadKg === null || ratedPayloadKg <= 0) {
      throw new Error("german_worm mount requires a positive ratedPayloadKg");
    }

    const ratio = payloadKg / ratedPayloadKg;
    const utilizationPct = roundTo(ratio * 100, 1);
    const safeThreshold = Math.min(0.55, Math.max(0.4, specs.recommendedPhotoRatioMin ?? 0.5));
    const recommendedMaxRatio = Math.min(
      WORM_HARD_PHOTO_CEILING_RATIO,
      Math.max(safeThreshold, specs.recommendedPhotoRatioMax ?? 0.6),
    );
    const recommendedPhotoMaxKg = roundTo(ratedPayloadKg * recommendedMaxRatio, 2);

    const warnings: PayloadWarning[] = [...longTube.warnings];
    let status: PayloadSafetyStatus;

    if (ratio <= safeThreshold + 1e-9) {
      status = "safe";
    } else if (ratio <= recommendedMaxRatio + 1e-9) {
      status = "caution";
      warnings.push({
        code: "WORM_PHOTO_CAUTION_ZONE",
        severity: "caution",
        params: { utilizationPct, ratedPayloadKg, recommendedPhotoMaxKg },
      });
    } else if (ratio <= WORM_HARD_PHOTO_CEILING_RATIO + 1e-9) {
      status = "tight";
      warnings.push({
        code: "WORM_PHOTO_TIGHT_ZONE",
        severity: "caution",
        params: { utilizationPct, ratedPayloadKg, recommendedPhotoMaxKg },
      });
    } else {
      status = "danger";
      warnings.push({
        code: "WORM_PHOTO_OVERLOAD",
        severity: "danger",
        params: { utilizationPct, ratedPayloadKg, recommendedPhotoMaxKg },
      });
    }

    return {
      driveType: "german_worm",
      status,
      payloadKg,
      effectiveLimitKg: ratedPayloadKg,
      recommendedPhotoMaxKg,
      utilizationPct,
      remainingCapacityKg: roundTo(recommendedPhotoMaxKg - payloadKg, 2),
      supportsLongExposureEq: true,
      longTubePenaltyApplied: longTube.applied,
      counterweightCheck: null,
      torqueEstimate: null,
      warnings,
    };
  }

  if (specs.driveType === "harmonic") {
    const noCwKg = specs.harmonicNoCwKg;
    const withCwKg = specs.harmonicWithCwKg;
    if (noCwKg === undefined || noCwKg === null || withCwKg === undefined || withCwKg === null) {
      throw new Error("harmonic mount requires both harmonicNoCwKg and harmonicWithCwKg");
    }

    const rawCwKg =
      input.counterweightKg !== undefined && Number.isFinite(input.counterweightKg) ? input.counterweightKg : 0;
    const requestedCounterweight = input.useCounterweight === true;
    const counterweightKg = requestedCounterweight ? Math.max(0, rawCwKg) : 0;
    // Counterweight capacity bonus ONLY applies when counterweight kit is enabled AND weight > 0 kg.
    const counterweightActive = requestedCounterweight && counterweightKg > 0;
    const maxCounterweightKg = specs.maxCounterweightKg ?? null;
    const effectiveLimitKg = counterweightActive ? withCwKg : noCwKg;

    const ratio = payloadKg / effectiveLimitKg;
    const utilizationPct = roundTo(ratio * 100, 1);
    const warnings: PayloadWarning[] = [...longTube.warnings];

    let status: PayloadSafetyStatus;
    if (payloadKg > effectiveLimitKg) {
      status = "danger";
      warnings.push({
        code: "HARMONIC_OVER_CAPACITY",
        severity: "danger",
        params: { payloadKg, effectiveLimitKg, useCounterweight: counterweightActive },
      });
      if (!counterweightActive && payloadKg <= withCwKg) {
        warnings.push({
          code: "HARMONIC_REQUIRES_COUNTERWEIGHT_KIT",
          severity: "info",
          params: { noCwKg, withCwKg },
        });
      }
    } else if (ratio >= 0.85) {
      status = "caution";
      warnings.push({
        code: "HARMONIC_NEAR_CAPACITY",
        severity: "caution",
        params: { utilizationPct, effectiveLimitKg },
      });
    } else {
      status = "safe";
    }

    const exceedsMaxCounterweight =
      counterweightActive && maxCounterweightKg !== null && counterweightKg > maxCounterweightKg;
    if (exceedsMaxCounterweight) {
      status = "danger";
      warnings.push({
        code: "COUNTERWEIGHT_EXCEEDS_MAX",
        severity: "danger",
        params: { counterweightKg, maxCounterweightKg },
      });
    }

    const momentArmM =
      input.momentArmM !== undefined && Number.isFinite(input.momentArmM) && input.momentArmM > 0
        ? input.momentArmM
        : DEFAULT_PAYLOAD_MOMENT_ARM_M;
    const payloadTorqueNm = roundTo(payloadKg * GRAVITY_M_S2 * momentArmM, 2);
    const cwCounterTorqueNm = counterweightActive ? counterweightKg * GRAVITY_M_S2 * DEFAULT_CW_MOMENT_ARM_M : 0;
    const signedNetTorqueNm = roundTo(payloadTorqueNm - cwCounterTorqueNm, 2);
    const netTorqueNm = roundTo(Math.abs(signedNetTorqueNm), 2);
    const overCounterweighted = counterweightActive && signedNetTorqueNm < OVER_COUNTERWEIGHT_THRESHOLD_NM;

    const maxTorqueNm = specs.maxTorqueNm ?? null;
    const maxTorqueKnown = maxTorqueNm !== null;
    const torqueThresholdNm = maxTorqueNm ?? HARMONIC_REFERENCE_TORQUE_NM;
    const exceedsTorqueLimit = maxTorqueNm !== null && netTorqueNm > maxTorqueNm;

    if (overCounterweighted) {
      status = escalateStatus(status, "caution");
      warnings.push({
        code: "HARMONIC_OVER_COUNTERWEIGHTED",
        severity: exceedsTorqueLimit ? "danger" : "caution",
        params: { signedNetTorqueNm, netTorqueNm, counterweightKg },
      });
    }

    if (!maxTorqueKnown) {
      const aboveRef = netTorqueNm >= HARMONIC_REFERENCE_TORQUE_NM;
      const nearRef = netTorqueNm >= HARMONIC_REFERENCE_TORQUE_NM * 0.8;
      warnings.push({
        code: "HARMONIC_TORQUE_LIMIT_UNKNOWN",
        severity: nearRef ? "caution" : "info",
        params: { netTorqueNm, referenceSafeTorqueNm: HARMONIC_REFERENCE_TORQUE_NM },
      });
      if (aboveRef) {
        status = escalateStatus(status, "tight");
        warnings.push({
          code: "HARMONIC_TORQUE_NEAR_LIMIT",
          severity: "caution",
          params: { netTorqueNm, torqueThresholdNm },
        });
      } else if (nearRef) {
        status = escalateStatus(status, "caution");
        warnings.push({
          code: "HARMONIC_TORQUE_NEAR_LIMIT",
          severity: "caution",
          params: { netTorqueNm, torqueThresholdNm },
        });
      }
    } else if (exceedsTorqueLimit) {
      status = "danger";
      warnings.push({
        code: "HARMONIC_TORQUE_LIMIT_EXCEEDED",
        severity: "danger",
        params: { netTorqueNm, maxTorqueNm },
      });
    } else if (netTorqueNm >= maxTorqueNm * 0.8) {
      status = escalateStatus(status, netTorqueNm >= maxTorqueNm * 0.9 ? "tight" : "caution");
      warnings.push({
        code: "HARMONIC_TORQUE_NEAR_LIMIT",
        severity: "caution",
        params: { netTorqueNm, torqueThresholdNm },
      });
    }

    const highTipRisk = payloadKg >= specs.mountHeadWeightKg * 1.5 || (!counterweightActive && ratio >= 0.7);
    warnings.push({
      code: "HARMONIC_TRIPOD_TIP_OVER_RISK",
      severity: highTipRisk ? "caution" : "info",
      params: {
        mountHeadWeightKg: specs.mountHeadWeightKg,
        payloadKg,
        useCounterweight: counterweightActive,
      },
    });

    return {
      driveType: "harmonic",
      status,
      payloadKg,
      effectiveLimitKg,
      recommendedPhotoMaxKg: effectiveLimitKg,
      utilizationPct,
      remainingCapacityKg: roundTo(effectiveLimitKg - payloadKg, 2),
      supportsLongExposureEq: true,
      longTubePenaltyApplied: longTube.applied,
      counterweightCheck: {
        useCounterweight: counterweightActive,
        counterweightKg: roundTo(counterweightKg, 2),
        maxCounterweightKg,
        exceedsMaxCounterweight,
        appliedLimitMode: counterweightActive ? "with_counterweight" : "no_counterweight",
      },
      torqueEstimate: {
        momentArmM: roundTo(momentArmM, 3),
        payloadTorqueNm,
        signedNetTorqueNm,
        netTorqueNm,
        overCounterweighted,
        maxTorqueKnown,
        maxTorqueNm,
        referenceSafeTorqueNm: HARMONIC_REFERENCE_TORQUE_NM,
        exceedsTorqueLimit,
      },
      warnings,
    };
  }

  // alt_az mount
  const ratedPayloadKg = specs.ratedPayloadKg;
  if (ratedPayloadKg === undefined || ratedPayloadKg === null || ratedPayloadKg <= 0) {
    throw new Error("alt_az mount requires a positive ratedPayloadKg");
  }

  const ratio = payloadKg / ratedPayloadKg;
  const utilizationPct = roundTo(ratio * 100, 1);
  const warnings: PayloadWarning[] = [
    ...longTube.warnings,
    {
      code: "ALT_AZ_FIELD_ROTATION_LIMIT",
      severity: "caution",
      params: { driveType: "alt_az" },
    },
  ];

  let status: PayloadSafetyStatus = "caution";
  if (ratio > 0.85) {
    status = "danger";
    warnings.push({
      code: "ALT_AZ_OVER_CAPACITY",
      severity: "danger",
      params: { payloadKg, ratedPayloadKg, utilizationPct },
    });
  }

  return {
    driveType: "alt_az",
    status,
    payloadKg,
    effectiveLimitKg: ratedPayloadKg,
    recommendedPhotoMaxKg: roundTo(ratedPayloadKg * 0.6, 2),
    utilizationPct,
    remainingCapacityKg: roundTo(ratedPayloadKg - payloadKg, 2),
    supportsLongExposureEq: false,
    longTubePenaltyApplied: longTube.applied,
    counterweightCheck: null,
    torqueEstimate: null,
    warnings,
  };
}
