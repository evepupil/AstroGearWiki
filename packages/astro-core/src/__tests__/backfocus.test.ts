import { describe, expect, it } from "vitest";
import type { InterfacePort, OpticalAccessoryItem } from "@astrogear/catalog";
import {
  calculateFilterBackfocusOffsetMm,
  checkOpticalTrainThreads,
  checkPortConnection,
  resolveBackfocusTarget,
  solveBackfocusRig,
} from "../index";
import {
  getSeedAccessory,
  getSeedCamera,
  getSeedFilter,
  getSeedMount,
  getSeedOta,
  getSeedPort,
  SEED_PORTS,
  SEED_RULE_OVERRIDES,
  SEED_SPACER_LIBRARY,
} from "./fixtures";

describe("L2 Backfocus target resolver & +t/3 filter shift", () => {
  it("handles RedCat 51 Petzval exemption vs Askar FRA400 conditional 0.7x reducer", () => {
    const redcat = getSeedOta("william-optics-redcat-51-wifd");
    const fra400 = getSeedOta("askar-fra400");
    const fra400Reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");

    const redcatTarget = resolveBackfocusTarget({ ota: redcat, camera: asi2600 });
    expect(redcatTarget.isStrict).toBe(false);
    expect(redcatTarget.baseTargetMm).toBeNull();
    expect(redcatTarget.resolutionReason).toBe("petzval_exempt");

    const fra400Native = resolveBackfocusTarget({ ota: fra400, camera: asi2600 });
    expect(fra400Native.isStrict).toBe(false);
    expect(fra400Native.resolutionReason).toBe("conditional_reducer_exempt");

    const fra400Reduced = resolveBackfocusTarget({
      ota: fra400,
      camera: asi2600,
      reducerOrFlattener: fra400Reducer,
    });
    expect(fra400Reduced.isStrict).toBe(true);
    expect(fra400Reduced.baseTargetMm).toBe(55.0);
    expect(fra400Reduced.effectiveTargetMm).toBe(55.0);
    expect(fra400Reduced.resolutionReason).toBe("conditional_reducer_active");

    // Rule override matches FRA400 + 0.7x reducer
    const fra400WithOverride = resolveBackfocusTarget({
      ota: fra400,
      camera: asi2600,
      reducerOrFlattener: fra400Reducer,
      ruleOverrides: SEED_RULE_OVERRIDES,
    });
    expect(fra400WithOverride.appliedOverrideId).toBe("override-fra400-07x-bf55");
    expect(fra400WithOverride.effectiveTargetMm).toBe(55.0);
  });

  it('handles Celestron EdgeHD 8" (133.35mm / 105.0mm reduced) and EdgeHD 9.25" (146.05mm)', () => {
    const edgehd8 = getSeedOta("celestron-edgehd-8");
    const edgehd8Reducer = getSeedAccessory("celestron-07x-reducer-edgehd-8");
    const edgehd925 = getSeedOta("celestron-edgehd-925");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");

    const e8Native = resolveBackfocusTarget({ ota: edgehd8, camera: asi2600 });
    expect(e8Native.isStrict).toBe(true);
    expect(e8Native.effectiveTargetMm).toBe(133.35);
    expect(e8Native.resolutionReason).toBe("sct_native");

    const e8Reduced = resolveBackfocusTarget({
      ota: edgehd8,
      camera: asi2600,
      reducerOrFlattener: edgehd8Reducer,
      ruleOverrides: SEED_RULE_OVERRIDES,
    });
    expect(e8Reduced.isStrict).toBe(true);
    expect(e8Reduced.effectiveTargetMm).toBe(105.0);
    expect(e8Reduced.appliedOverrideId).toBe("override-edgehd8-07x-bf105");

    const e925Native = resolveBackfocusTarget({ ota: edgehd925, camera: asi2600 });
    expect(e925Native.effectiveTargetMm).toBe(146.05);
  });

  it("computes +t/3 filter offsets (2mm -> +0.67mm, 3mm -> +1.00mm) and camera flange distances", () => {
    expect(calculateFilterBackfocusOffsetMm(2.0)).toBe(0.67);
    expect(calculateFilterBackfocusOffsetMm(3.0)).toBe(1.0);

    const fra400 = getSeedOta("askar-fra400");
    const fra400Reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");
    const asi533 = getSeedCamera("zwo-asi533mc-pro");
    const canonEf = getSeedCamera("canon-eos-r6-ef-ref");
    const sonyE = getSeedCamera("sony-a7-iv-e-ref");
    const optolong2mm = getSeedFilter("optolong-l-extreme-2in");
    const chroma3mm = getSeedFilter("chroma-ha-3nm-36mm");

    const with2mm = resolveBackfocusTarget({
      ota: fra400,
      reducerOrFlattener: fra400Reducer,
      camera: asi2600,
      filters: [optolong2mm],
      removeTiltPlate: false,
    });
    expect(with2mm.filterOffsetMm).toBe(0.67);
    expect(with2mm.effectiveTargetMm).toBe(55.67);
    expect(with2mm.cameraFlangeMm).toBe(17.5);
    expect(with2mm.availableForTrainBeforeCameraMm).toBe(38.17);

    const with3mmTiltRemoved = resolveBackfocusTarget({
      ota: fra400,
      reducerOrFlattener: fra400Reducer,
      camera: asi2600,
      filters: [chroma3mm],
      removeTiltPlate: true,
    });
    expect(with3mmTiltRemoved.filterOffsetMm).toBe(1.0);
    expect(with3mmTiltRemoved.effectiveTargetMm).toBe(56.0);
    expect(with3mmTiltRemoved.cameraFlangeMm).toBe(12.5);
    expect(with3mmTiltRemoved.tiltPlateRemoved).toBe(true);
    expect(with3mmTiltRemoved.availableForTrainBeforeCameraMm).toBe(43.5);

    const asi533NoTilt = resolveBackfocusTarget({
      ota: fra400,
      reducerOrFlattener: fra400Reducer,
      camera: asi533,
      removeTiltPlate: true,
    });
    expect(asi533NoTilt.cameraFlangeMm).toBe(6.5);

    const canonRes = resolveBackfocusTarget({
      ota: fra400,
      reducerOrFlattener: fra400Reducer,
      camera: canonEf,
    });
    expect(canonRes.cameraFlangeMm).toBe(44.0);
    expect(canonRes.availableForTrainBeforeCameraMm).toBe(11.0);

    const sonyRes = resolveBackfocusTarget({
      ota: fra400,
      reducerOrFlattener: fra400Reducer,
      camera: sonyE,
    });
    expect(sonyRes.cameraFlangeMm).toBe(18.0);
    expect(sonyRes.availableForTrainBeforeCameraMm).toBe(37.0);
  });
});

describe("L2 Thread pitch & gender compatibility checker", () => {
  it("blocks M42x0.75 vs M42x1.0 and M68x1.0 vs 0.75 pitch conflicts", () => {
    const m42T2Male = getSeedPort("m42x075-male");
    const m42VintageFemale = getSeedPort("m42x100-female");

    const m42PitchConflict = checkPortConnection(m42T2Male, m42VintageFemale);
    expect(m42PitchConflict.compatible).toBe(false);
    expect(m42PitchConflict.blocking).toBe(true);
    expect(m42PitchConflict.code).toBe("THREAD_PITCH_MISMATCH");

    // Defensive check for M68x1.0 vs erroneous 0.75 pitch
    const m68x100Male = getSeedPort("m68x100-male");
    const badM68Pitch075: InterfacePort = {
      id: "m68-bad-075-female",
      label: "Non-standard M68x0.75 Female",
      threadStandard: "M68x1.0",
      diameterMm: 68,
      pitchMm: 0.75,
      gender: "female",
    };
    const m68PitchConflict = checkPortConnection(m68x100Male, badM68Pitch075);
    expect(m68PitchConflict.compatible).toBe(false);
    expect(m68PitchConflict.code).toBe("THREAD_PITCH_MISMATCH");
  });

  it("blocks male-to-male / female-to-female gender conflicts and diameter mismatches with adapter specs", () => {
    const m42Female = getSeedPort("m42x075-female");
    const m42Male = getSeedPort("m42x075-male");
    const m54Male = getSeedPort("m54x075-male");
    const m48Female = getSeedPort("m48x075-female");

    expect(checkPortConnection(m42Male, m42Female).code).toBe("COMPATIBLE");

    const femaleClash = checkPortConnection(m42Female, m42Female);
    expect(femaleClash.compatible).toBe(false);
    expect(femaleClash.code).toBe("GENDER_CONFLICT");
    expect(femaleClash.requiredAdapter?.adapterKind).toBe("gender_changer");

    const stepDown = checkPortConnection(m54Male, m48Female);
    expect(stepDown.compatible).toBe(false);
    expect(stepDown.code).toBe("DIAMETER_MISMATCH_NEEDS_ADAPTER");
    expect(stepDown.requiredAdapter?.frontThreadStandard).toBe("M54x0.75");
    expect(stepDown.requiredAdapter?.frontGender).toBe("female");
    expect(stepDown.requiredAdapter?.rearThreadStandard).toBe("M48x0.75");
    expect(stepDown.requiredAdapter?.rearGender).toBe("male");

    const trainReport = checkOpticalTrainThreads(
      [
        { label: "OTA to Spacer", upstreamPortId: "m48x075-male", downstreamPortId: "m48x075-female" },
        { label: "Spacer to Vintage Trap", upstreamPortId: "m42x075-male", downstreamPortId: "m42x100-female" },
      ],
      SEED_PORTS,
    );
    expect(trainReport.isValid).toBe(false);
    expect(trainReport.blockingIssues).toHaveLength(1);
    expect(trainReport.blockingIssues[0]?.result.code).toBe("THREAD_PITCH_MISMATCH");
  });
});

describe("L2 Minimum-piece spacer solver & BOM generator", () => {
  it("solves exact 55.0mm (FRA400 + 0.7x + ASI2600) in 2 pieces and 56.0mm (+3mm filter) in 3 pieces", () => {
    const fra400 = getSeedOta("askar-fra400");
    const reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");
    const am5n = getSeedMount("zwo-am5n");
    const chroma3mm = getSeedFilter("chroma-ha-3nm-36mm");

    const exact55 = solveBackfocusRig({
      ota: fra400,
      mount: am5n,
      reducerOrFlattener: reducer,
      camera: asi2600,
      spacerLibrary: SEED_SPACER_LIBRARY,
      ports: SEED_PORTS,
    });

    expect(exact55.status).toBe("solved_exact");
    expect(exact55.achievedBackfocusMm).toBe(55.0);
    expect(exact55.residualMm).toBe(0);
    expect(exact55.solvedSpacers.map((s) => s.slug)).toEqual(["zwo-spacer-m48-16-5mm", "zwo-spacer-m42-21mm"]);
    expect(exact55.threadIssues).toHaveLength(0);
    expect(exact55.bom.imagingPayloadKg).toBeCloseTo(2.56 + 0.35 + 0.7 + 0.04 + 0.04, 2);
    expect(exact55.bom.totalWeightKg).toBeCloseTo(exact55.bom.imagingPayloadKg + 5.5, 2);

    const exact56 = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      camera: asi2600,
      filters: [chroma3mm],
      spacerLibrary: SEED_SPACER_LIBRARY,
      ports: SEED_PORTS,
    });

    expect(exact56.status).toBe("solved_exact");
    expect(exact56.target.effectiveTargetMm).toBe(56.0);
    expect(exact56.achievedBackfocusMm).toBe(56.0);
    expect(exact56.solvedSpacers).toHaveLength(3); // 16.5 + 21 + 1 = 38.5mm
  });

  it("solves within +-0.5mm tolerance for 2mm filter (+0.67mm) and recommends 0.2mm fine shim when short by +0.17mm", () => {
    const fra400 = getSeedOta("askar-fra400");
    const reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");
    const optolong2mm = getSeedFilter("optolong-l-extreme-2in");

    // 55.67mm target -> with standard 16.5 + 21 + 1 = 56.0mm (+0.33mm, within +-0.5mm)
    const solved2mm = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      camera: asi2600,
      filters: [optolong2mm],
      spacerLibrary: SEED_SPACER_LIBRARY,
      ports: SEED_PORTS,
    });
    expect(solved2mm.status).toBe("solved_within_tolerance");
    expect(Math.abs(solved2mm.residualMm ?? 99)).toBeLessThanOrEqual(0.5);

    // Adding a 0.5mm fine spacer yields 16.5 + 21.0 + 0.5 = 38.0mm -> total 55.50mm, shortfall +0.17mm -> suggests 0.2mm shim!
    const spacer05mm: OpticalAccessoryItem = {
      ...getSeedAccessory("svbony-spacer-m42-1mm"),
      id: "svbony-spacer-m42-0-5mm",
      slug: "svbony-spacer-m42-0-5mm",
      name: "SVBONY M42x0.75 0.5mm Spacer",
      specs: {
        ...getSeedAccessory("svbony-spacer-m42-1mm").specs,
        opticalLengthMm: 0.5,
      },
    };
    const withShimAdvice = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      camera: asi2600,
      filters: [optolong2mm],
      spacerLibrary: [...SEED_SPACER_LIBRARY, spacer05mm],
      ports: SEED_PORTS,
    });
    expect(withShimAdvice.status).toBe("solved_within_tolerance");
    expect(withShimAdvice.achievedBackfocusMm).toBe(55.5);
    expect(withShimAdvice.shortfallMm).toBe(0.17);
    expect(withShimAdvice.shimRecommendation.action).toBe("add_shim");
    expect(withShimAdvice.shimRecommendation.suggestedShimMm).toBe(0.2);
  });

  it("bridges threads cleanly for Petzval exempt OTAs and hard-blocks vintage M42x1.0 pitch traps", () => {
    const redcat = getSeedOta("william-optics-redcat-51-wifd");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");

    const petzvalSol = solveBackfocusRig({
      ota: redcat,
      camera: asi2600,
      spacerLibrary: SEED_SPACER_LIBRARY,
      ports: SEED_PORTS,
    });
    expect(petzvalSol.status).toBe("petzval_exempt");
    expect(petzvalSol.solvedSpacers).toHaveLength(1);
    expect(petzvalSol.solvedSpacers[0]?.slug).toBe("zwo-spacer-m48-16-5mm");

    const fra400 = getSeedOta("askar-fra400");
    const reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const oagL = getSeedAccessory("zwo-oag-l");
    const vintageTrap = getSeedAccessory("baader-vintage-m42x1-adapter-trap");

    const blocked = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      fixedAccessories: [oagL, vintageTrap],
      camera: asi2600,
      spacerLibrary: SEED_SPACER_LIBRARY,
      ports: SEED_PORTS,
    });
    expect(blocked.status).toBe("thread_blocked");
    expect(blocked.threadIssues.some((i) => i.code === "THREAD_PITCH_MISMATCH")).toBe(true);
  });

  it("handles strict_fixed OTA, insufficient backfocus tilt-plate hint, and OAG + tilt-removed exact stack", () => {
    const fra400 = getSeedOta("askar-fra400");
    const strictOta = {
      ...fra400,
      id: "triplet-80-strict",
      slug: "triplet-80-strict",
      specs: {
        ...fra400.specs,
        opticalDesign: "refractor_triplet" as const,
        backfocusMode: "strict_fixed" as const,
        nativeBackfocusMm: 55.0,
        conditionalReducerSlugs: [],
        reducedBackfocusMm: null,
      },
    };
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");
    const reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const oagL = getSeedAccessory("zwo-oag-l");

    const strictTarget = resolveBackfocusTarget({ ota: strictOta, camera: asi2600 });
    expect(strictTarget.isStrict).toBe(true);
    expect(strictTarget.effectiveTargetMm).toBe(55.0);
    expect(strictTarget.resolutionReason).toBe("ota_strict_fixed");

    // FRA400 + 0.7x (55mm) + OAG-L (17.5mm) + ASI2600 tilt removed (12.5mm) -> needs exactly 25.0mm (21 + 2 + 2 or 10 + 10 + 5 = 3 pcs)
    const oagSolved = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      fixedAccessories: [oagL],
      camera: asi2600,
      removeTiltPlate: true,
      spacerLibrary: SEED_SPACER_LIBRARY,
      ports: SEED_PORTS,
    });
    expect(oagSolved.status).toBe("solved_exact");
    expect(oagSolved.achievedBackfocusMm).toBe(55.0);
    expect(oagSolved.residualMm).toBe(0);
    expect(oagSolved.solvedSpacers).toHaveLength(3);

    // Oversized fixed accessory (45mm) + ASI2600 (17.5mm) = 62.5mm > 55mm -> insufficient_backfocus + tilt-plate hint
    const thickAccessory: OpticalAccessoryItem = {
      ...oagL,
      id: "thick-rotator-45mm",
      slug: "thick-rotator-45mm",
      name: "Thick 45mm Rotator",
      specs: {
        ...oagL.specs,
        opticalLengthMm: 45.0,
      },
    };
    const tooLong = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      fixedAccessories: [thickAccessory],
      camera: asi2600,
      removeTiltPlate: false,
      spacerLibrary: SEED_SPACER_LIBRARY,
      ports: SEED_PORTS,
    });
    expect(tooLong.status).toBe("insufficient_backfocus");
    expect(tooLong.blockReason).toBe("insufficient_backfocus");
    expect(tooLong.hints).toContain("backfocus.hint.try_removing_camera_tilt_plate");
  });

  it('solves EdgeHD 9.25" to exact 146.05mm (0.01mm precision) and sums 0.25mm fine shims without rounding inflation', () => {
    const edgehd925 = getSeedOta("celestron-edgehd-925");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");
    const celestronSct329ToM48: OpticalAccessoryItem = {
      ...getSeedAccessory("zwo-spacer-m48-16-5mm"),
      id: "celestron-sct-329in-to-m48-adapter",
      slug: "celestron-sct-329in-to-m48-adapter",
      name: 'Celestron EdgeHD 9.25"/11"/14" T-Adapter (91.05mm)',
      specs: {
        accessoryType: "adapter",
        opticalLengthMm: 91.05,
        frontPortId: "sct-329in-female",
        rearPortId: "m48x075-male",
        compatibleOtaSlugs: ["celestron-edgehd-925"],
        isSpacerLibraryItem: true,
      },
    };

    // 91.05 + 16.5 + 21.0 + 17.5 = 146.05mm EXACT (previously rounded to 146.10mm with 0.1mm scale)
    const edge925Sol = solveBackfocusRig({
      ota: edgehd925,
      camera: asi2600,
      spacerLibrary: [...SEED_SPACER_LIBRARY, celestronSct329ToM48],
      ports: SEED_PORTS,
    });
    expect(edge925Sol.status).toBe("solved_exact");
    expect(edge925Sol.achievedBackfocusMm).toBe(146.05);
    expect(edge925Sol.residualMm).toBe(0);
    expect(edge925Sol.shortfallMm).toBe(0);
    expect(edge925Sol.shimRecommendation.action).toBe("none");

    // 0.25mm spacer: two 0.25mm spacers sum to 0.50mm (not 0.60mm)
    const fra400 = getSeedOta("askar-fra400");
    const reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const fine025: OpticalAccessoryItem = {
      ...getSeedAccessory("svbony-spacer-m42-1mm"),
      id: "fine-m42-0-25mm",
      slug: "fine-m42-0-25mm",
      name: "M42 0.25mm Fine Shim",
      specs: {
        ...getSeedAccessory("svbony-spacer-m42-1mm").specs,
        opticalLengthMm: 0.25,
      },
    };
    const exact5550 = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      camera: asi2600,
      customFilterThicknessMm: 1.5, // +0.50mm -> 55.50mm exact target
      spacerLibrary: [...SEED_SPACER_LIBRARY, fine025],
      ports: SEED_PORTS,
    });
    expect(exact5550.status).toBe("solved_exact");
    expect(exact5550.target.effectiveTargetMm).toBe(55.5);
    expect(exact5550.achievedBackfocusMm).toBe(55.5);
    expect(exact5550.residualMm).toBe(0);
  });

  it("auto-inserts transition and M42M->M42M gender-changer adapters for ZWO EFW + ZWO cooled camera", () => {
    const fra400 = getSeedOta("askar-fra400");
    const reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");
    const chroma3mm = getSeedFilter("chroma-ha-3nm-36mm");

    const zwoEfw7x36: OpticalAccessoryItem = {
      ...getSeedAccessory("zwo-oag-l"),
      id: "zwo-efw-7x36mm",
      slug: "zwo-efw-7x36mm",
      name: "ZWO EFW 7x36mm",
      specs: {
        accessoryType: "filter_wheel",
        opticalLengthMm: 20,
        frontPortId: "m42x075-female",
        rearPortId: "m42x075-female",
        compatibleOtaSlugs: [],
        isSpacerLibraryItem: false,
      },
    };
    const m42GenderChanger: OpticalAccessoryItem = {
      ...getSeedAccessory("svbony-spacer-m42-2mm"),
      id: "zwo-m42m-to-m42m-2mm",
      slug: "zwo-m42m-to-m42m-2mm",
      name: "ZWO M42M-M42M 2mm Gender Changer",
      specs: {
        accessoryType: "adapter",
        opticalLengthMm: 2,
        frontPortId: "m42x075-male",
        rearPortId: "m42x075-male",
        compatibleOtaSlugs: [],
        isSpacerLibraryItem: true,
      },
    };

    // FRA400 + 0.7x (56mm w/ 3mm filter) -> [16.5mm M48F->M42M] -> EFW (20mm, M42F->M42F) -> [2mm M42M->M42M] -> ASI2600 (17.5mm, M42F) = 56.00mm EXACT!
    const efwSolved = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      fixedAccessories: [zwoEfw7x36],
      camera: asi2600,
      filters: [chroma3mm],
      spacerLibrary: [...SEED_SPACER_LIBRARY, m42GenderChanger],
      ports: SEED_PORTS,
    });
    expect(efwSolved.status).toBe("solved_exact");
    expect(efwSolved.blockReason).toBeNull();
    expect(efwSolved.threadIssues).toHaveLength(0);
    expect(efwSolved.achievedBackfocusMm).toBe(56.0);
    expect(efwSolved.solvedSpacers.map((s) => s.slug)).toEqual(["zwo-spacer-m48-16-5mm", "zwo-m42m-to-m42m-2mm"]);
    expect(efwSolved.bom.items.some((b) => b.slug === "zwo-m42m-to-m42m-2mm")).toBe(true);
  });

  it("switches camera front port to frontPortWithoutTiltId when removeTiltPlate is true", () => {
    const fra400 = getSeedOta("askar-fra400");
    const reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const asi2600WithM54NoTilt = {
      ...getSeedCamera("zwo-asi2600mc-pro"),
      specs: {
        ...getSeedCamera("zwo-asi2600mc-pro").specs,
        frontPortWithoutTiltId: "m54x075-female",
      },
    };
    const m48ToM54: OpticalAccessoryItem = {
      ...getSeedAccessory("zwo-spacer-m48-16-5mm"),
      id: "zwo-m48f-to-m54m-2mm",
      slug: "zwo-m48f-to-m54m-2mm",
      name: "ZWO M48F-M54M 2mm Adapter",
      specs: {
        accessoryType: "adapter",
        opticalLengthMm: 2,
        frontPortId: "m48x075-female",
        rearPortId: "m54x075-male",
        compatibleOtaSlugs: [],
        isSpacerLibraryItem: true,
      },
    };
    const m54Spacer10: OpticalAccessoryItem = {
      ...m48ToM54,
      id: "baader-m54-spacer-10mm",
      slug: "baader-m54-spacer-10mm",
      name: "Baader M54 10mm Spacer",
      specs: {
        accessoryType: "spacer",
        opticalLengthMm: 10,
        frontPortId: "m54x075-female",
        rearPortId: "m54x075-male",
        compatibleOtaSlugs: [],
        isSpacerLibraryItem: true,
      },
    };
    const m48Spacer20: OpticalAccessoryItem = {
      ...getSeedAccessory("zwo-spacer-m48-16-5mm"),
      id: "svbony-m48-spacer-20mm",
      slug: "svbony-m48-spacer-20mm",
      name: "SVBONY M48 20mm Spacer",
      specs: {
        accessoryType: "spacer",
        opticalLengthMm: 20,
        frontPortId: "m48x075-female",
        rearPortId: "m48x075-male",
        compatibleOtaSlugs: [],
        isSpacerLibraryItem: true,
      },
    };
    const m54Spacer10Half: OpticalAccessoryItem = {
      ...m54Spacer10,
      id: "baader-m54-spacer-10-5mm",
      slug: "baader-m54-spacer-10-5mm",
      name: "M54 10.5mm Spacer",
      specs: {
        ...m54Spacer10.specs,
        opticalLengthMm: 10.5,
      },
    };

    const solvedNoTilt = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      camera: asi2600WithM54NoTilt,
      removeTiltPlate: true,
      spacerLibrary: [...SEED_SPACER_LIBRARY, m48ToM54, m54Spacer10, m54Spacer10Half, m48Spacer20],
      ports: SEED_PORTS,
    });
    expect(solvedNoTilt.cameraFrontPortChangedByTiltRemoval).toBe(true);
    expect(solvedNoTilt.effectiveCameraFrontPortId).toBe("m54x075-female");
    expect(solvedNoTilt.nodes[solvedNoTilt.nodes.length - 1]?.frontPort?.id).toBe("m54x075-female");
    expect(solvedNoTilt.status === "solved_exact" || solvedNoTilt.status === "solved_within_tolerance").toBe(true);
  });

  it("returns needs_flattener_or_reducer for non-Petzval bare OTAs and preserves GT71/GT81 body-specific reducedBackfocusMm", () => {
    const fra400 = getSeedOta("askar-fra400");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");
    const genericReducer55: OpticalAccessoryItem = {
      ...getSeedAccessory("askar-fra400-07x-reducer"),
      id: "william-optics-flat6aiii-08x",
      slug: "william-optics-flat6aiii-08x",
      name: "William Optics Flat6AIII 0.8x",
      specs: {
        ...getSeedAccessory("askar-fra400-07x-reducer").specs,
        magnificationFactor: 0.8,
        targetBackfocusOverrideMm: 55.0,
        compatibleOtaSlugs: ["william-optics-gt71", "william-optics-gt81"],
      },
    };

    const bareTripletRequiresCorrector = {
      ...fra400,
      id: "sky-watcher-esprit-100ed",
      slug: "sky-watcher-esprit-100ed",
      specs: {
        ...fra400.specs,
        opticalDesign: "refractor_triplet" as const,
        backfocusMode: "requires_corrector" as const,
        nativeBackfocusMm: null,
        conditionalReducerSlugs: [],
        reducedBackfocusMm: null,
      },
    };
    const bareRes = resolveBackfocusTarget({ ota: bareTripletRequiresCorrector, camera: asi2600 });
    expect(bareRes.isStrict).toBe(false);
    expect(bareRes.resolutionReason).toBe("needs_flattener_or_reducer");

    const gt71 = {
      ...fra400,
      id: "william-optics-gt71",
      slug: "william-optics-gt71",
      specs: {
        ...fra400.specs,
        opticalDesign: "refractor_triplet" as const,
        backfocusMode: "conditional_reducer" as const,
        nativeBackfocusMm: null,
        conditionalReducerSlugs: ["william-optics-flat6aiii-08x"],
        reducedBackfocusMm: 64.1,
      },
    };
    // Without reducer, non-Petzval GT71 MUST return needs_flattener_or_reducer (never petzval_exempt!)
    const gt71Bare = resolveBackfocusTarget({ ota: gt71, camera: asi2600 });
    expect(gt71Bare.isStrict).toBe(false);
    expect(gt71Bare.resolutionReason).toBe("needs_flattener_or_reducer");

    // With paired Flat6AIII, GT71 keeps body-specific 64.1mm instead of generic 55mm override!
    const gt71WithFlat = resolveBackfocusTarget({
      ota: gt71,
      camera: asi2600,
      reducerOrFlattener: genericReducer55,
    });
    expect(gt71WithFlat.isStrict).toBe(true);
    expect(gt71WithFlat.effectiveTargetMm).toBe(64.1);
    expect(gt71WithFlat.resolutionReason).toBe("conditional_reducer_active");
  });

  it("classifies blockReason accurately, suppresses absurd shims on failure, preserves threadIssues on insufficient_backfocus, excludes trap items, and deduplicates filters", () => {
    const fra400 = getSeedOta("askar-fra400");
    const reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");
    const oagL = getSeedAccessory("zwo-oag-l");
    const vintageTrap = getSeedAccessory("baader-vintage-m42x1-adapter-trap");
    const optolong2mm = getSeedFilter("optolong-l-extreme-2in");

    // 1. Filter deduplication when both filter and filters contain the same slug
    const dedupTarget = resolveBackfocusTarget({
      ota: fra400,
      reducerOrFlattener: reducer,
      camera: asi2600,
      filter: optolong2mm,
      filters: [optolong2mm],
    });
    expect(dedupTarget.filterBreakdown).toHaveLength(1);
    expect(dedupTarget.filterOffsetMm).toBe(0.67);

    // 2. Thread-blocked gender conflict reports blockReason="gender_conflict" and NEVER outputs huge shim
    const m54FemaleCam = {
      ...asi2600,
      specs: { ...asi2600.specs, frontPortId: "m54x075-female" },
    };
    const genderBlocked = solveBackfocusRig({
      ota: {
        ...fra400,
        specs: {
          ...fra400.specs,
          backfocusMode: "strict_fixed",
          nativeBackfocusMm: 56.2,
          rearPortId: "m54x075-female",
        },
      },
      camera: m54FemaleCam,
      spacerLibrary: SEED_SPACER_LIBRARY, // lacks M54M->M54M
      ports: SEED_PORTS,
    });
    expect(genderBlocked.status).toBe("thread_blocked");
    expect(genderBlocked.blockReason).toBe("gender_conflict");
    expect(genderBlocked.shimRecommendation.action).toBe("none");
    expect(genderBlocked.shimRecommendation.suggestedShimMm).toBeNull();

    // 3. Passing vintage M42x1.0 trap inside spacerLibrary must NOT allow auto-solver to pick it
    const m42x1Cam = {
      ...asi2600,
      specs: { ...asi2600.specs, frontPortId: "m42x100-male" },
    };
    const trapExcluded = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      camera: m42x1Cam,
      spacerLibrary: [...SEED_SPACER_LIBRARY, vintageTrap],
      ports: SEED_PORTS,
    });
    expect(trapExcluded.status).toBe("thread_blocked");
    expect(trapExcluded.solvedSpacers.some((s) => s.slug === vintageTrap.slug)).toBe(false);

    // 4. insufficient_backfocus MUST still run full thread check and retain pitch mismatch warnings
    const thickPitchConflictAcc: OpticalAccessoryItem = {
      ...oagL,
      id: "thick-m42x1-acc",
      slug: "thick-m42x1-acc",
      name: "Thick M42x1.0 Pitch Trap",
      specs: {
        ...oagL.specs,
        opticalLengthMm: 45.0,
        rearPortId: "m42x100-male", // clashes with ASI2600 m42x075-female!
      },
    };
    const insufficientWithPitchTrap = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      fixedAccessories: [thickPitchConflictAcc],
      camera: asi2600,
      spacerLibrary: SEED_SPACER_LIBRARY,
      ports: SEED_PORTS,
    });
    expect(insufficientWithPitchTrap.status).toBe("insufficient_backfocus");
    expect(insufficientWithPitchTrap.threadIssues.some((i) => i.code === "THREAD_PITCH_MISMATCH")).toBe(true);

    // 5. allowReuseSameSpacer: false finds exact solution without DP mis-pruning
    const sA1: OpticalAccessoryItem = {
      ...getSeedAccessory("svbony-spacer-m42-10mm"),
      id: "m48-10a",
      slug: "m48-10a",
      priceUsd: 10,
      specs: {
        accessoryType: "spacer",
        opticalLengthMm: 10,
        frontPortId: "m48x075-female",
        rearPortId: "m48x075-male",
        compatibleOtaSlugs: [],
        isSpacerLibraryItem: true,
      },
    };
    const sA2: OpticalAccessoryItem = {
      ...sA1,
      id: "m48-10b",
      slug: "m48-10b",
      priceUsd: 50,
      specs: { ...sA1.specs, opticalLengthMm: 10 },
    };
    const sStep: OpticalAccessoryItem = {
      ...getSeedAccessory("zwo-spacer-m48-16-5mm"),
      id: "m48-to-m42-27-5",
      slug: "m48-to-m42-27-5",
      priceUsd: 20,
      specs: { ...getSeedAccessory("zwo-spacer-m48-16-5mm").specs, opticalLengthMm: 27.5 },
    };
    const noReuseSol = solveBackfocusRig({
      ota: fra400,
      reducerOrFlattener: reducer,
      camera: asi2600, // needs 37.5mm -> 10 + 27.5
      spacerLibrary: [sA1, sA2, sStep],
      ports: SEED_PORTS,
      allowReuseSameSpacer: false,
    });
    expect(noReuseSol.status).toBe("solved_exact");
    expect(noReuseSol.achievedBackfocusMm).toBe(55.0);
  });
});
