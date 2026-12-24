import { describe, expect, it } from "vitest";
import { evaluateMountPayload, sumImagingPayloadKg } from "../index.js";
import { getSeedMount } from "./fixtures.js";

describe("L2 Mount payload safety engine", () => {
  it("evaluates EQ6-R Pro german_worm across <=50% safe, 50-60% caution, 60-65% tight, >65% danger", () => {
    const eq6r = getSeedMount("sky-watcher-eq6-r-pro"); // ratedPayloadKg = 20.0

    const safe = evaluateMountPayload({ mount: eq6r, payloadKg: 9.5 });
    expect(safe.status).toBe("safe");
    expect(safe.utilizationPct).toBe(47.5);
    expect(safe.effectiveLimitKg).toBe(20);
    expect(safe.recommendedPhotoMaxKg).toBe(12);

    const caution = evaluateMountPayload({ mount: eq6r, payloadKg: 11.5 });
    expect(caution.status).toBe("caution");
    expect(caution.warnings.some((w) => w.code === "WORM_PHOTO_CAUTION_ZONE")).toBe(true);

    const tight = evaluateMountPayload({ mount: eq6r, payloadKg: 12.6 });
    expect(tight.status).toBe("tight");
    expect(tight.warnings.some((w) => w.code === "WORM_PHOTO_TIGHT_ZONE")).toBe(true);

    const danger = evaluateMountPayload({ mount: eq6r, payloadKg: 14.0 });
    expect(danger.status).toBe("danger");
    expect(danger.warnings.some((w) => w.code === "WORM_PHOTO_OVERLOAD")).toBe(true);
  });

  it("attaches wind and moment-arm warnings for long tubes (>=700mm) or long focal lengths (>=1000mm)", () => {
    const eq6r = getSeedMount("sky-watcher-eq6-r-pro");
    const longNewt = evaluateMountPayload({
      mount: eq6r,
      payloadKg: 8.5,
      tubeLengthMm: 820,
      focalLengthMm: 1000,
    });

    expect(longNewt.status).toBe("safe");
    expect(longNewt.longTubePenaltyApplied).toBe(true);
    const codes = longNewt.warnings.map((w) => w.code);
    expect(codes).toContain("LONG_TUBE_WIND_AND_MOMENT_ARM");
    expect(codes).toContain("LONG_FOCAL_GUIDING_SENSITIVITY");
  });

  it("strictly separates ZWO AM5N no-CW (15kg) vs with-CW (20kg) limits and validates max counterweight (5kg)", () => {
    const am5n = getSeedMount("zwo-am5n"); // noCw = 15, withCw = 20, maxCw = 5

    // 17kg WITHOUT counterweight MUST fail against 15kg limit, never applying 20kg limit
    const overNoCw = evaluateMountPayload({
      mount: am5n,
      payloadKg: 17.0,
      useCounterweight: false,
    });
    expect(overNoCw.effectiveLimitKg).toBe(15);
    expect(overNoCw.status).toBe("danger");
    expect(overNoCw.counterweightCheck?.appliedLimitMode).toBe("no_counterweight");
    expect(overNoCw.warnings.map((w) => w.code)).toContain("HARMONIC_OVER_CAPACITY");
    expect(overNoCw.warnings.map((w) => w.code)).toContain("HARMONIC_REQUIRES_COUNTERWEIGHT_KIT");
    expect(overNoCw.warnings.map((w) => w.code)).toContain("HARMONIC_TRIPOD_TIP_OVER_RISK");

    // 13.5kg without counterweight = 90% -> caution
    const cautionNoCw = evaluateMountPayload({
      mount: am5n,
      payloadKg: 13.5,
      useCounterweight: false,
    });
    expect(cautionNoCw.status).toBe("caution");
    expect(cautionNoCw.utilizationPct).toBe(90);

    // 17kg WITH 4kg counterweight -> 85% of 20kg -> caution (legal CW <= 5kg)
    const withLegalCw = evaluateMountPayload({
      mount: am5n,
      payloadKg: 17.0,
      useCounterweight: true,
      counterweightKg: 4.0,
    });
    expect(withLegalCw.effectiveLimitKg).toBe(20);
    expect(withLegalCw.status).toBe("caution");
    expect(withLegalCw.counterweightCheck?.exceedsMaxCounterweight).toBe(false);

    // Exceeding AM5N 5kg counterweight cap -> danger
    const excessiveCw = evaluateMountPayload({
      mount: am5n,
      payloadKg: 16.0,
      useCounterweight: true,
      counterweightKg: 6.5,
    });
    expect(excessiveCw.status).toBe("danger");
    expect(excessiveCw.counterweightCheck?.exceedsMaxCounterweight).toBe(true);
    expect(excessiveCw.warnings.map((w) => w.code)).toContain("COUNTERWEIGHT_EXCEEDS_MAX");
  });

  it("evaluates Sky-Watcher Wave 150i (15kg / 25kg) harmonic dual track and torque boundary", () => {
    const wave150i = getSeedMount("sky-watcher-wave-150i"); // noCw = 15, withCw = 25, maxCw = 10, maxTorque = 35

    const heavyWithCw = evaluateMountPayload({
      mount: wave150i,
      payloadKg: 20.0,
      useCounterweight: true,
      counterweightKg: 8.0,
    });
    expect(heavyWithCw.effectiveLimitKg).toBe(25);
    expect(heavyWithCw.utilizationPct).toBe(80);
    expect(heavyWithCw.status).toBe("safe");
    expect(heavyWithCw.torqueEstimate?.exceedsTorqueLimit).toBe(false);

    // Large moment arm without CW triggers torque limit exceeded (>35 N·m)
    const highTorque = evaluateMountPayload({
      mount: wave150i,
      payloadKg: 14.0,
      useCounterweight: false,
      momentArmM: 0.3,
    });
    expect(highTorque.torqueEstimate?.exceedsTorqueLimit).toBe(true);
    expect(highTorque.status).toBe("danger");
    expect(highTorque.warnings.map((w) => w.code)).toContain("HARMONIC_TORQUE_LIMIT_EXCEEDED");
  });

  it("flags alt_az mount with field rotation restriction for long-exposure imaging", () => {
    const res = evaluateMountPayload({
      mount: {
        driveType: "alt_az",
        mountHeadWeightKg: 4.5,
        ratedPayloadKg: 10.0,
        tripodRequired: true,
        gotoSupported: true,
      },
      payloadKg: sumImagingPayloadKg([3.5, 0.7, 0.4]),
    });

    expect(res.driveType).toBe("alt_az");
    expect(res.supportsLongExposureEq).toBe(false);
    expect(res.status).toBe("caution");
    expect(res.warnings.map((w) => w.code)).toContain("ALT_AZ_FIELD_ROTATION_LIMIT");
  });
});
