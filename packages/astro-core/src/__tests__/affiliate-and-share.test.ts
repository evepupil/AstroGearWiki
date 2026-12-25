import { describe, expect, it } from "vitest";
import {
  AFFILIATE_REL_ATTRIBUTE,
  calculateOpticalFov,
  compareSmartTelescopes,
  decodeFovShareParams,
  decodeRigShareParams,
  DEFAULT_FOV_SMART_STATE,
  DEFAULT_RIG_BUILDER_STATE,
  encodeFovShareParams,
  encodeRigShareParams,
  evaluateMountPayload,
  exportOpticalFovMarkdown,
  exportRigBuilderMarkdown,
  exportSmartCompareMarkdown,
  routeAffiliateLinks,
  solveBackfocusRig,
} from "../index";
import {
  getSeedAccessory,
  getSeedBrand,
  getSeedCamera,
  getSeedFilter,
  getSeedMount,
  getSeedOta,
  getSeedSmart,
  RETAILERS_CONFIG,
  SEED_PORTS,
  SEED_SPACER_LIBRARY,
} from "./fixtures";

describe("L2 Region-aware compliant affiliate router", () => {
  const svbonySpacer = getSeedAccessory("svbony-spacer-m42-10mm");

  it("routes EU to Astroshop.eu #1 (10% first-click) with SVBONY/Astroshop accessory boost", () => {
    const fra400 = getSeedOta("askar-fra400");
    const res = routeAffiliateLinks({
      item: fra400,
      brand: getSeedBrand("askar-sharpstar"),
      region: "EU",
      retailersConfig: RETAILERS_CONFIG,
      affiliateIds: { "astroshop-eu": "agw123", "svbony-direct": "sv456" },
      recommendedAccessories: [svbonySpacer],
    });

    expect(res.buyButtonsBlocked).toBe(false);
    expect(res.links[0]?.retailerId).toBe("astroshop-eu");
    expect(res.links[0]?.commissionRatePct).toBe(10);
    expect(res.links[0]?.attributionModel).toBe("first_click");
    expect(res.links[0]?.rel).toBe(AFFILIATE_REL_ATTRIBUTE);
    expect(res.links[0]?.url).toContain("affiliate_id=agw123");
    expect(res.accessoryBoostLinks.length).toBeGreaterThanOrEqual(1);
    expect(res.accessoryBoostLinks[0]?.rel).toBe(AFFILIATE_REL_ATTRIBUTE);
  });

  it("routes NA with Agena + HPS dual buttons and demotes/flags HPS 0% commission SKUs", () => {
    const fra400 = getSeedOta("askar-fra400");
    const normalNa = routeAffiliateLinks({
      item: fra400,
      brand: getSeedBrand("askar-sharpstar"),
      region: "NA",
      retailersConfig: RETAILERS_CONFIG,
    });
    expect(normalNa.hasDualButtonNaPair).toBe(true);
    expect(normalNa.links[0]?.retailerId).toBe("agena-astro");
    expect(normalNa.links[1]?.retailerId).toBe("high-point-scientific");
    expect(normalNa.links[1]?.isZeroCommissionFlagged).toBe(false);

    // Seestar S50 & AM5N are flagged 0% commission on HPS -> Agena strictly #1, HPS demoted & flagged
    const s50 = getSeedSmart("zwo-seestar-s50");
    const zeroCommNa = routeAffiliateLinks({
      item: s50,
      brand: getSeedBrand("zwo"),
      region: "NA",
      retailersConfig: RETAILERS_CONFIG,
    });
    expect(zeroCommNa.links[0]?.retailerId).toBe("agena-astro");
    const hpsLink = zeroCommNa.links.find((l) => l.retailerId === "high-point-scientific");
    expect(hpsLink?.isZeroCommissionFlagged).toBe(true);
    expect(hpsLink?.demoted).toBe(true);
    expect(hpsLink?.commissionRatePct).toBe(0);
    expect(hpsLink?.priorityRank ?? 0).toBeGreaterThan(2);

    // Extra runtime hpsZeroCommissionSlugs override also demotes HPS and preserves Agena #1
    const customZeroNa = routeAffiliateLinks({
      item: fra400,
      brand: getSeedBrand("askar-sharpstar"),
      region: "NA",
      retailersConfig: RETAILERS_CONFIG,
      hpsZeroCommissionSlugs: ["askar-fra400"],
    });
    expect(customZeroNa.links[0]?.retailerId).toBe("agena-astro");
    expect(customZeroNa.links.find((l) => l.retailerId === "high-point-scientific")?.demoted).toBe(true);
  });

  it("routes UK via Amazon UK + direct/SVBONY (avoiding EU VAT) and JP via Amazon JP while blocking Rakuten", () => {
    const s50 = getSeedSmart("zwo-seestar-s50");

    const ukRes = routeAffiliateLinks({
      item: s50,
      brand: getSeedBrand("zwo"),
      region: "UK",
      retailersConfig: RETAILERS_CONFIG,
      recommendedAccessories: [svbonySpacer],
    });
    expect(ukRes.links[0]?.retailerId).toBe("amazon-uk");
    expect(ukRes.links.some((l) => l.retailerId === "astroshop-eu")).toBe(false);
    expect(ukRes.links.some((l) => l.retailerId === "zwo-direct")).toBe(true);
    expect(ukRes.regionPolicyNoteCode).toBe("UK_POST_BREXIT_VAT_AVOIDANCE");
    expect(ukRes.accessoryBoostRetailers[0]?.retailerId).toBe("svbony-direct");

    const jpRes = routeAffiliateLinks({
      item: getSeedOta("celestron-edgehd-8"),
      brand: getSeedBrand("celestron"),
      region: "JP",
      retailersConfig: RETAILERS_CONFIG,
    });
    expect(jpRes.links[0]?.retailerId).toBe("amazon-jp");
    expect(jpRes.links.some((l) => l.retailerId === "rakuten-jp")).toBe(false);
    expect(jpRes.blockedRetailers.some((b) => b.retailerId === "rakuten-jp")).toBe(true);
  });

  it("forces empty buy links and replacement hints for bankrupt_legacy Orion and Meade gear", () => {
    const orionMount = getSeedMount("orion-sirius-eq-g");
    const orionBrand = getSeedBrand("orion");

    const orionRes = routeAffiliateLinks({
      item: orionMount,
      brand: orionBrand,
      region: "NA",
      retailersConfig: RETAILERS_CONFIG,
    });
    expect(orionRes.buyButtonsBlocked).toBe(true);
    expect(orionRes.blockReason).toBe("bankrupt_or_closed_legacy");
    expect(orionRes.links).toHaveLength(0);
    expect(orionRes.replacementBrandSlug).toBe("sky-watcher");
    expect(orionRes.replacementItemSlugs).toContain("sky-watcher-eq6-r-pro");

    const meadeOta = getSeedOta("meade-lx90-8-acf");
    const meadeRes = routeAffiliateLinks({
      item: meadeOta,
      brand: getSeedBrand("meade"),
      region: "EU",
      retailersConfig: RETAILERS_CONFIG,
    });
    expect(meadeRes.buyButtonsBlocked).toBe(true);
    expect(meadeRes.links).toHaveLength(0);
    expect(meadeRes.replacementItemSlugs).toContain("celestron-edgehd-8");
  });
});

describe("L2 Share URL codec & clean CloudyNights/Reddit Markdown export", () => {
  it("round-trips FOV and Rig Builder URL params and safely recovers from corrupt/invalid queries", () => {
    const encodedSmart = encodeFovShareParams({
      mode: "smart",
      smartSlugs: ["zwo-seestar-s50", "dwarflab-dwarf-3"],
      targetId: "ngc7000",
      mosaic: "2x2",
      rotationDeg: 45,
    });
    const decodedSmart = decodeFovShareParams(encodedSmart);
    expect(decodedSmart.recoveredFromInvalidInput).toBe(false);
    expect(decodedSmart.state).toEqual({
      mode: "smart",
      smartSlugs: ["zwo-seestar-s50", "dwarflab-dwarf-3"],
      targetId: "ngc7000",
      mosaic: "2x2",
      rotationDeg: 45,
    });

    const encodedCustom = encodeFovShareParams({
      mode: "custom",
      otaSlug: "askar-fra400",
      reducerSlug: "askar-fra400-07x-reducer",
      cameraSlug: "zwo-asi2600mc-pro",
      binning: 2,
      seeingArcsec: 1.5,
      targetId: "m42",
      rotationDeg: 90,
    });
    const decodedCustom = decodeFovShareParams(encodedCustom);
    expect(decodedCustom.recoveredFromInvalidInput).toBe(false);
    expect(decodedCustom.state.mode).toBe("custom");
    if (decodedCustom.state.mode === "custom") {
      expect(decodedCustom.state.binning).toBe(2);
      expect(decodedCustom.state.seeingArcsec).toBe(1.5);
    }

    // Empty query returns clean defaults without flagging recovery
    expect(decodeFovShareParams("").recoveredFromInvalidInput).toBe(false);
    expect(decodeFovShareParams("").state).toEqual(DEFAULT_FOV_SMART_STATE);

    // Corrupt query recovers cleanly to default preset
    const recoveredFov = decodeFovShareParams("?m=bogus&s=BAD%ZZ&b=99");
    expect(recoveredFov.recoveredFromInvalidInput).toBe(true);
    expect(recoveredFov.state).toEqual(DEFAULT_FOV_SMART_STATE);
    expect(recoveredFov.issues.length).toBeGreaterThan(0);

    // Rig builder round-trip and corrupt fallback
    const encodedRig = encodeRigShareParams({
      otaSlug: "askar-fra400",
      mountSlug: "zwo-am5n",
      cameraSlug: "zwo-asi2600mc-pro",
      reducerSlug: "askar-fra400-07x-reducer",
      accessorySlugs: ["zwo-oag-l"],
      filterSlugs: ["optolong-l-extreme-2in"],
      removeTiltPlate: true,
      useCounterweight: true,
      counterweightKg: 4,
      extraPayloadKg: 0.8,
    });
    const decodedRig = decodeRigShareParams(encodedRig);
    expect(decodedRig.recoveredFromInvalidInput).toBe(false);
    expect(decodedRig.state.removeTiltPlate).toBe(true);
    expect(decodedRig.state.counterweightKg).toBe(4);

    const corruptRig = decodeRigShareParams("?o=INVALID SLUG!&mt=$$$&cw=maybe&cwk=-50");
    expect(corruptRig.recoveredFromInvalidInput).toBe(true);
    expect(corruptRig.state.otaSlug).toBe(DEFAULT_RIG_BUILDER_STATE.otaSlug);
    expect(corruptRig.state.mountSlug).toBe(DEFAULT_RIG_BUILDER_STATE.mountSlug);

    // Unknown slug rejected by allowlist triggers safe recovery
    const unknownOtaRig = decodeRigShareParams("?o=non-existent-ota&mt=zwo-am5n", {
      otas: new Set(["william-optics-redcat-51-wifd", "askar-fra400"]),
      mounts: new Set(["zwo-am5n"]),
    });
    expect(unknownOtaRig.recoveredFromInvalidInput).toBe(true);
    expect(unknownOtaRig.state.otaSlug).toBe(DEFAULT_RIG_BUILDER_STATE.otaSlug);
    expect(unknownOtaRig.state.mountSlug).toBe("zwo-am5n");

    // Readable long-form corrupt params also recover cleanly with recovery notice
    const corruptLongFov = decodeFovShareParams("?mode=broken&target=nope&scopes=bad", {
      smartTelescopes: new Set(["zwo-seestar-s50", "dwarflab-dwarf-3"]),
    });
    expect(corruptLongFov.recoveredFromInvalidInput).toBe(true);
    expect(corruptLongFov.state).toEqual(DEFAULT_FOV_SMART_STATE);

    const corruptLongRig = decodeRigShareParams("?ota=bad&mount=bad&cam=bad", {
      otas: new Set(["william-optics-redcat-51-wifd", "askar-fra400"]),
      mounts: new Set(["zwo-am5n"]),
      cameras: new Set(["zwo-asi2600mc-pro"]),
    });
    expect(corruptLongRig.recoveredFromInvalidInput).toBe(true);
    expect(corruptLongRig.state.otaSlug).toBe(DEFAULT_RIG_BUILDER_STATE.otaSlug);
    expect(corruptLongRig.state.mountSlug).toBe(DEFAULT_RIG_BUILDER_STATE.mountSlug);
    expect(corruptLongRig.state.cameraSlug).toBe(DEFAULT_RIG_BUILDER_STATE.cameraSlug);
  });

  it("exports clean zero-commercial-link Markdown tables for CloudyNights and Reddit", () => {
    const smartRes = compareSmartTelescopes(
      [getSeedSmart("zwo-seestar-s50"), getSeedSmart("dwarflab-dwarf-3")],
      "m31",
      { mode: "mosaic_2x2" },
    );
    const smartMd = exportSmartCompareMarkdown(smartRes);
    expect(smartMd).toContain("| Seestar S50 |");
    expect(smartMd).toContain("| DWARF 3 |");
    expect(smartMd).not.toMatch(/https?:\/\/|affiliate|rfsn=|ref=|tag=|sponsored/i);

    const fra400 = getSeedOta("askar-fra400");
    const reducer = getSeedAccessory("askar-fra400-07x-reducer");
    const asi2600 = getSeedCamera("zwo-asi2600mc-pro");
    const am5n = getSeedMount("zwo-am5n");
    const filter = getSeedFilter("chroma-ha-3nm-36mm");

    const optical = calculateOpticalFov({
      ota: fra400,
      reducerOrBarlow: reducer,
      camera: asi2600,
      seeingArcsec: 2.5,
      target: "m31",
    });
    const opticalMd = exportOpticalFovMarkdown(optical, {
      otaName: fra400.name,
      reducerName: reducer.name,
      cameraName: asi2600.name,
    });
    expect(opticalMd).toContain("280.0 mm");
    expect(opticalMd).not.toMatch(/https?:\/\/|affiliate|rfsn=|ref=|tag=|sponsored/i);

    const backfocus = solveBackfocusRig({
      ota: fra400,
      mount: am5n,
      reducerOrFlattener: reducer,
      camera: asi2600,
      filters: [filter],
      spacerLibrary: SEED_SPACER_LIBRARY,
      ports: SEED_PORTS,
    });
    const mountEval = evaluateMountPayload({
      mount: am5n,
      payloadKg: backfocus.bom.imagingPayloadKg,
      useCounterweight: false,
    });
    const rigMd = exportRigBuilderMarkdown({
      mountName: am5n.name,
      backfocus,
      mountEvaluation: mountEval,
      opticalResult: optical,
    });
    expect(rigMd).toContain("#### Mount Payload Safety");
    expect(rigMd).toContain("#### Optical Train & Backfocus Stack");
    expect(rigMd).toContain("#### Bill of Materials");
    expect(rigMd).toContain("56.00 mm");
    expect(rigMd).not.toMatch(/https?:\/\/|affiliate|rfsn=|ref=|tag=|sponsored/i);

    // Ensure ZERO raw internal enum keys leak into Markdown exports
    const leakedEnums = [
      "fits_comfortably",
      "too_wide_small_target",
      "cropped_use_mosaic",
      "cropped_even_in_mosaic",
      "german_worm",
      "no_counterweight",
      "with_counterweight",
      "solved_exact",
      "solved_within_tolerance",
      "LONG_FOCAL_GUIDING_SENSITIVITY",
      "HARMONIC_TRIPOD_TIP_OVER_RISK",
      "bayonet_body",
      "bayonet_lens",
      "SCT_2in",
      "COMPATIBLE",
    ];
    for (const rawEnum of leakedEnums) {
      expect(smartMd).not.toContain(rawEnum);
      expect(opticalMd).not.toContain(rawEnum);
      expect(rigMd).not.toContain(rawEnum);
    }
    expect(smartMd).toContain("Fits comfortably");
    expect(rigMd).toContain("Harmonic (Strain-Wave)");
    expect(rigMd).toContain("Exact backfocus match");
  });
});
