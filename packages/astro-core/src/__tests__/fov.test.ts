import { describe, expect, it } from "vitest";
import {
  calculateOpticalFov,
  compareSmartTelescopes,
  DEEP_SKY_TARGETS,
  diagnoseImageCircleVignetting,
  diagnoseSampling,
  getDeepSkyTargetById,
  listDeepSkyTargets,
} from "../index";
import { getSeedAccessory, getSeedCamera, getSeedOta, getSeedSmart } from "./fixtures";

describe("L2 FOV targets library", () => {
  it("contains all required standard deep-sky targets with accurate angular sizes", () => {
    const m31 = getDeepSkyTargetById("m31");
    expect(m31?.angularWidthArcmin).toBe(190);
    expect(m31?.angularHeightArcmin).toBe(60);
    expect(m31?.angularWidthDeg).toBeCloseTo(3.1667, 3);
    expect(m31?.angularHeightDeg).toBeCloseTo(1.0, 3);

    const m42 = getDeepSkyTargetById("m42");
    expect(m42?.angularWidthArcmin).toBe(65);
    expect(m42?.angularHeightArcmin).toBe(60);

    const m45 = getDeepSkyTargetById("m45");
    expect(m45?.angularWidthArcmin).toBe(120);
    expect(m45?.angularHeightArcmin).toBe(120);

    const ngc7000 = getDeepSkyTargetById("ngc7000");
    expect(ngc7000?.angularWidthArcmin).toBe(120);
    expect(ngc7000?.angularHeightArcmin).toBe(100);

    const ngc2244 = getDeepSkyTargetById("ngc2244");
    expect(ngc2244?.angularWidthArcmin).toBe(80);
    expect(ngc2244?.angularHeightArcmin).toBe(80);

    const moon = getDeepSkyTargetById("full-moon");
    expect(moon?.angularWidthArcmin).toBe(31);
    expect(moon?.angularHeightArcmin).toBe(31);

    expect(DEEP_SKY_TARGETS.length).toBeGreaterThanOrEqual(6);
    expect(listDeepSkyTargets("emission_nebula").length).toBeGreaterThanOrEqual(3);
  });
});

describe("L2 Track A: smart telescope FOV comparison", () => {
  it("compares Seestar S50, DWARF 3, and Vespera II on M31 in native and 2x2 mosaic modes", () => {
    const s50 = getSeedSmart("zwo-seestar-s50");
    const dwarf3 = getSeedSmart("dwarflab-dwarf-3");
    const vespera2 = getSeedSmart("vaonis-vespera-ii");

    const nativeRes = compareSmartTelescopes([s50, dwarf3, vespera2], "m31", { mode: "native" });
    expect(nativeRes.entries).toHaveLength(3);

    const s50Native = nativeRes.entries[0];
    const dwarf3Native = nativeRes.entries[1];
    const vespera2Native = nativeRes.entries[2];

    // M31 is 3.17° x 1.0°; natively all 3 clip M31 along its long axis, while DWARF 3 and Vespera II capture it in 2x2 mosaic.
    expect(s50Native?.nativeFrame.isCropped).toBe(true);
    expect(s50Native?.mosaic2x2Frame?.isCropped).toBe(true); // 2.58° < 3.17°
    expect(s50Native?.framingVerdict).toBe("cropped_even_in_mosaic");
    expect(s50Native?.pixelScaleArcsecPerPx).toBeCloseTo(2.39, 2);

    expect(dwarf3Native?.nativeFrame.isCropped).toBe(true); // 2.93° < 3.17°
    expect(dwarf3Native?.mosaic2x2Frame?.isCropped).toBe(false); // 5.86° x 3.3° fits M31 completely
    expect(dwarf3Native?.framingVerdict).toBe("cropped_use_mosaic");

    expect(vespera2Native?.mosaic2x2Frame?.isCropped).toBe(false); // 4.33° x 2.43° fits M31 completely

    expect(nativeRes.conclusion.mostPortableSlug).toBe("dwarflab-dwarf-3");
    expect(nativeRes.conclusion.longestBatterySlug).toBe("zwo-seestar-s50");
    expect(nativeRes.conclusion.widestNativeFovSlug).toBe("dwarflab-dwarf-3");
    expect(nativeRes.conclusion.summaryPoints.some((p) => p.code === "MOSAIC_REQUIRED")).toBe(true);

    const mosaicRes = compareSmartTelescopes([s50, dwarf3, vespera2], "m31", { mode: "mosaic_2x2" });
    expect(mosaicRes.entries[1]?.activeFrame.isCropped).toBe(false);
    expect(mosaicRes.entries[1]?.activeFrame.targetCapturedPct).toBe(100);
    expect(mosaicRes.entries[1]?.framingVerdict).toBe("fits_comfortably");
  });

  it("validates 1 to 4 smart telescope count bounds", () => {
    const s50 = getSeedSmart("zwo-seestar-s50");
    expect(() => compareSmartTelescopes([], "m42")).toThrow(RangeError);
    expect(() => compareSmartTelescopes([s50, s50, s50, s50, s50], "m42")).toThrow(RangeError);

    const single = compareSmartTelescopes([s50], "full-moon");
    expect(single.entries[0]?.nativeFrame.isCropped).toBe(false);
    expect(single.entries[0]?.framingVerdict).toBe("fits_comfortably");
  });
});

describe("L2 Track B: optical FOV, sampling diagnosis, and vignetting", () => {
  it("computes exact effective focal length, focal ratio, atan FOV, and image scale for catalog gear", () => {
    const fra400 = getSeedOta("askar-fra400");
    const reducer07x = getSeedAccessory("askar-fra400-07x-reducer");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");

    const res = calculateOpticalFov({
      ota: fra400,
      reducerOrBarlow: reducer07x,
      camera: asi2600,
      binning: 1,
      seeingArcsec: 2.5,
      target: "m31",
    });

    expect(res.effectiveFocalLengthMm).toBe(280);
    expect(res.effectiveFocalRatio).toBeCloseTo(3.89, 2);
    // Exact 2*atan(23.5/(2*280))*180/PI = 4.8059 deg
    expect(res.fovWidthDeg).toBeCloseTo(4.8059, 3);
    expect(res.fovHeightDeg).toBeCloseTo(3.2117, 3);
    // 206.265 * 3.76 / 280 = 2.77"/px
    expect(res.imageScaleArcsecPerPx).toBeCloseTo(2.77, 2);
    expect(res.sampling.tier).toBe("undersampled");
    expect(res.vignetting?.status).toBe("safe"); // 28.3 / 44 = 64.3%
    expect(res.targetFraming?.isCropped).toBe(false);
  });

  it("classifies all 5 sampling tiers dynamically with seeing (1.5 / 2.5 / 3.5) and binning (1-4)", () => {
    // At 2.5" seeing: Nyquist band is 0.83" - 1.67", severely oversampled < 0.50", severely undersampled > 3.75"
    expect(diagnoseSampling(0.38, 2.5).tier).toBe("severely_oversampled");
    expect(diagnoseSampling(0.7, 2.5).tier).toBe("oversampled");
    expect(diagnoseSampling(1.2, 2.5).tier).toBe("optimal");
    expect(diagnoseSampling(2.4, 2.5).tier).toBe("undersampled");
    expect(diagnoseSampling(4.2, 2.5).tier).toBe("severely_undersampled");

    // Same 0.76"/px scale is optimal under 1.5" seeing (0.50"-1.00") and oversampled under 2.5" seeing
    expect(diagnoseSampling(0.76, 1.5).tier).toBe("optimal");
    expect(diagnoseSampling(0.76, 2.5).tier).toBe("oversampled");
    expect(diagnoseSampling(1.94, 3.5).tier).toBe("optimal"); // 3.5/3=1.17 to 3.5/1.5=2.33

    // EdgeHD 8" (2032mm) + ASI2600 (3.76um): Bin 1 = 0.38"/px (severely oversampled), Bin 3 = 1.15"/px (optimal at 2.5")
    const edgehd8 = getSeedOta("celestron-edgehd-8");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");
    const bin1 = calculateOpticalFov({ ota: edgehd8, camera: asi2600, binning: 1, seeingArcsec: 2.5 });
    expect(bin1.sampling.tier).toBe("severely_oversampled");
    expect(bin1.sampling.recommendedBinning).toBe(3);

    const bin3 = calculateOpticalFov({ ota: edgehd8, camera: asi2600, binning: 3, seeingArcsec: 2.5 });
    expect(bin3.sampling.tier).toBe("optimal");
  });

  it("supports custom numeric inputs and diagnoses image circle vignetting across safe/caution/danger", () => {
    const custom = calculateOpticalFov({
      ota: { apertureMm: 100, focalLengthMm: 500, imageCircleMm: 44 },
      camera: { sensorWidthMm: 23.5, sensorHeightMm: 15.7, pixelSizeUm: 3.76 },
      magnificationFactor: 2.0,
      binning: 1,
      seeingArcsec: 2.5,
    });
    expect(custom.effectiveFocalLengthMm).toBe(1000);
    expect(custom.effectiveFocalRatio).toBe(10);

    // Safe: ASI2600 (28.3mm) on 44mm circle
    expect(diagnoseImageCircleVignetting(28.3, 44).status).toBe("safe");
    // Caution: Canon Full-Frame (43.27mm) on 44mm circle (98.3%)
    const edge = diagnoseImageCircleVignetting(43.27, 44);
    expect(edge.status).toBe("caution");
    expect(edge.coverageRatioPct).toBeCloseTo(98.3, 1);
    // Danger: Canon Full-Frame (43.27mm) on Meade LX90 28mm circle (154.5%)
    const meade = getSeedOta("meade-lx90-8-acf");
    const canonR6 = getSeedCamera("canon-eos-r6-ef-ref");
    const vig = calculateOpticalFov({ ota: meade, camera: canonR6 });
    expect(vig.vignetting?.status).toBe("danger");
    expect(vig.vignetting?.code).toBe("IMAGE_CIRCLE_EXCEEDED_VIGNETTING");
  });

  it("computes custom_mosaic with overlap percentage, respects maxMosaic bounds, and guards against NaN/Infinity", () => {
    const s50 = getSeedSmart("zwo-seestar-s50"); // native 0.73 x 1.29, maxMosaic 1.46 x 2.58
    const dwarf3 = getSeedSmart("dwarflab-dwarf-3");

    // 2x2 mosaic with 20% overlap -> factor = 2 - 1 * 0.2 = 1.8x native (below 2.0x maxMosaic cap)
    const custom20 = compareSmartTelescopes([s50, dwarf3], "m31", {
      mode: "custom_mosaic",
      mosaicCols: 2,
      mosaicRows: 2,
      mosaicOverlapPct: 20,
    });
    expect(custom20.entries[0]?.activeModeApplied).toBe("custom_mosaic");
    expect(custom20.entries[0]?.activeFrame.widthDeg).toBeCloseTo(s50.specs.nativeFovWdeg * 1.8, 2);
    expect(custom20.entries[0]?.activeFrame.heightDeg).toBeCloseTo(s50.specs.nativeFovHdeg * 1.8, 2);

    // 3x3 mosaic with 0% overlap clamps to maxMosaicFovWdeg/Hdeg
    const clamped = compareSmartTelescopes([s50], "m31", {
      mode: "custom_mosaic",
      mosaicCols: 3,
      mosaicRows: 3,
      mosaicOverlapPct: 0,
    });
    expect(clamped.entries[0]?.activeFrame.widthDeg).toBeCloseTo(s50.specs.maxMosaicFovWdeg ?? 0, 2);
    expect(clamped.entries[0]?.activeFrame.heightDeg).toBeCloseTo(s50.specs.maxMosaicFovHdeg ?? 0, 2);

    // Non-finite numeric inputs throw RangeError instead of propagating NaN
    expect(() => compareSmartTelescopes([s50], "m31", { mode: "custom_mosaic", mosaicOverlapPct: Number.NaN })).toThrow(
      RangeError,
    );
    expect(() => diagnoseSampling(Number.NaN, 2.5)).toThrow(RangeError);
    expect(() => diagnoseSampling(1.2, Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => diagnoseImageCircleVignetting(Number.NaN, 44)).toThrow(RangeError);
    expect(() =>
      calculateOpticalFov({
        ota: { apertureMm: Number.NaN, focalLengthMm: 500 },
        camera: { sensorWidthMm: 23.5, sensorHeightMm: 15.7, pixelSizeUm: 3.76 },
      }),
    ).toThrow(RangeError);
  });
});
