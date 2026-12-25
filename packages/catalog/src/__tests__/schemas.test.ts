import { describe, expect, it } from "vitest";
import {
  BrandSchema,
  buildItemFactSentence,
  CameraSpecsSchema,
  CatalogItemSchema,
  FilterSpecsSchema,
  getItemFactMetadata,
  InterfacePortSchema,
  MountSpecsSchema,
  OpticalAccessorySpecsSchema,
  OtaSpecsSchema,
  RetailerProgramSchema,
  SmartTelescopeSpecsSchema,
  SUPPORTED_LOCALES,
  validateCatalogDatasetIntegrity,
  type Brand,
  type CatalogDataset,
  type InterfacePort,
} from "../index";

const SAMPLE_PROVENANCE = {
  sourceUrl: "https://www.zwoastro.com/product/seestar-s50/",
  sourceType: "official_api" as const,
  verifiedAt: "2026-12-24",
  confidence: "high" as const,
};

describe("L1 interface port and thread pitch validation", () => {
  it("accepts metric threads with explicit matching diameter and pitch", () => {
    const t2 = InterfacePortSchema.parse({
      id: "m42x075-male",
      label: "M42x0.75 Male",
      threadStandard: "M42x0.75",
      diameterMm: 42,
      pitchMm: 0.75,
      gender: "male",
    });
    expect(t2.pitchMm).toBe(0.75);

    const vintageM42 = InterfacePortSchema.parse({
      id: "m42x100-female",
      label: "M42x1.0 Female",
      threadStandard: "M42x1.0",
      diameterMm: 42,
      pitchMm: 1.0,
      gender: "female",
    });
    expect(vintageM42.pitchMm).toBe(1.0);
  });

  it("rejects bare metric thread names without pitch", () => {
    const res = InterfacePortSchema.safeParse({
      id: "bad-m42",
      label: "M42 without pitch",
      threadStandard: "M42",
      diameterMm: 42,
      pitchMm: 0.75,
      gender: "male",
    });
    expect(res.success).toBe(false);
  });

  it("rejects metric thread when pitchMm is omitted or mismatched (M68x1.0 vs 0.75)", () => {
    const missingPitch = InterfacePortSchema.safeParse({
      id: "m48-no-pitch",
      label: "M48 missing pitch",
      threadStandard: "M48x0.75",
      diameterMm: 48,
      gender: "female",
    });
    expect(missingPitch.success).toBe(false);

    const wrongPitch = InterfacePortSchema.safeParse({
      id: "m68-wrong-pitch",
      label: "M68 wrong pitch",
      threadStandard: "M68x1.0",
      diameterMm: 68,
      pitchMm: 0.75,
      gender: "male",
    });
    expect(wrongPitch.success).toBe(false);
  });
});

describe("L1 six typed spec sub-table schemas", () => {
  it("validates smart telescope specs and catches focal ratio or missing mosaic bounds", () => {
    const valid = SmartTelescopeSpecsSchema.safeParse({
      apertureMm: 50,
      focalLengthMm: 250,
      focalRatio: 5.0,
      sensorName: "IMX462",
      sensorWidthMm: 3.13,
      sensorHeightMm: 5.57,
      pixelSizeUm: 2.9,
      resolutionW: 1080,
      resolutionH: 1920,
      nativeFovWdeg: 0.73,
      nativeFovHdeg: 1.29,
      supportsMosaic: true,
      maxMosaicFovWdeg: 1.46,
      maxMosaicFovHdeg: 2.58,
      batteryHours: 6,
      builtInFilters: ["UV/IR Cut"],
      eqModeSupported: true,
      totalWeightKg: 2.5,
    });
    expect(valid.success).toBe(true);

    const badMosaic = SmartTelescopeSpecsSchema.safeParse({
      apertureMm: 50,
      focalLengthMm: 250,
      focalRatio: 5.0,
      sensorName: "IMX462",
      sensorWidthMm: 3.13,
      sensorHeightMm: 5.57,
      pixelSizeUm: 2.9,
      resolutionW: 1080,
      resolutionH: 1920,
      nativeFovWdeg: 0.73,
      nativeFovHdeg: 1.29,
      supportsMosaic: true,
      eqModeSupported: true,
      totalWeightKg: 2.5,
    });
    expect(badMosaic.success).toBe(false);
  });

  it("enforces OTA conditional reducer (FRA400), strict_fixed, and focal ratio physics", () => {
    const validFra400 = OtaSpecsSchema.safeParse({
      opticalDesign: "refractor_petzval",
      apertureMm: 72,
      focalLengthMm: 400,
      focalRatio: 5.6,
      imageCircleMm: 44,
      tubeLengthMm: 317,
      backfocusMode: "conditional_reducer",
      conditionalReducerSlugs: ["askar-fra400-07x-reducer"],
      reducedBackfocusMm: 55.0,
      rearPortId: "m48x075-male",
    });
    expect(validFra400.success).toBe(true);

    const missingReducedBf = OtaSpecsSchema.safeParse({
      opticalDesign: "refractor_petzval",
      apertureMm: 72,
      focalLengthMm: 400,
      focalRatio: 5.6,
      imageCircleMm: 44,
      tubeLengthMm: 317,
      backfocusMode: "conditional_reducer",
      conditionalReducerSlugs: ["askar-fra400-07x-reducer"],
      rearPortId: "m48x075-male",
    });
    expect(missingReducedBf.success).toBe(false);

    const missingStrictBf = OtaSpecsSchema.safeParse({
      opticalDesign: "refractor_triplet",
      apertureMm: 80,
      focalLengthMm: 480,
      focalRatio: 6.0,
      imageCircleMm: 44,
      tubeLengthMm: 400,
      backfocusMode: "strict_fixed",
      rearPortId: "m48x075-male",
    });
    expect(missingStrictBf.success).toBe(false);

    const badFocalRatio = OtaSpecsSchema.safeParse({
      opticalDesign: "refractor_petzval",
      apertureMm: 51,
      focalLengthMm: 250,
      focalRatio: 12.0,
      imageCircleMm: 45,
      tubeLengthMm: 298,
      backfocusMode: "none_petzval",
      rearPortId: "m48x075-male",
    });
    expect(badFocalRatio.success).toBe(false);
  });

  it("enforces harmonic dual payload limits and german_worm rated payload", () => {
    const validHarmonic = MountSpecsSchema.safeParse({
      driveType: "harmonic",
      mountHeadWeightKg: 5.5,
      harmonicNoCwKg: 15,
      harmonicWithCwKg: 20,
      maxCounterweightKg: 5,
      tripodRequired: true,
      gotoSupported: true,
    });
    expect(validHarmonic.success).toBe(true);

    const missingNoCw = MountSpecsSchema.safeParse({
      driveType: "harmonic",
      mountHeadWeightKg: 5.5,
      harmonicWithCwKg: 20,
      tripodRequired: true,
      gotoSupported: true,
    });
    expect(missingNoCw.success).toBe(false);

    const invertedHarmonic = MountSpecsSchema.safeParse({
      driveType: "harmonic",
      mountHeadWeightKg: 5.5,
      harmonicNoCwKg: 20,
      harmonicWithCwKg: 15,
      tripodRequired: true,
      gotoSupported: true,
    });
    expect(invertedHarmonic.success).toBe(false);

    const missingWormPayload = MountSpecsSchema.safeParse({
      driveType: "german_worm",
      mountHeadWeightKg: 17.3,
      tripodRequired: true,
      gotoSupported: true,
    });
    expect(missingWormPayload.success).toBe(false);
  });

  it("validates camera removable tilt plate flange distance and sensor diagonal", () => {
    const validCam = CameraSpecsSchema.safeParse({
      cameraType: "cooled_cmos",
      colorType: "osc",
      sensorName: "IMX571",
      sensorWidthMm: 23.5,
      sensorHeightMm: 15.7,
      diagonalMm: 28.3,
      resolutionW: 6248,
      resolutionH: 4176,
      pixelSizeUm: 3.76,
      bitDepth: 16,
      flangeDistanceMm: 17.5,
      hasRemovableTiltPlate: true,
      flangeWithoutTiltMm: 12.5,
      frontPortId: "m42x075-female",
    });
    expect(validCam.success).toBe(true);

    const badTiltFlange = CameraSpecsSchema.safeParse({
      cameraType: "cooled_cmos",
      colorType: "osc",
      sensorName: "IMX571",
      sensorWidthMm: 23.5,
      sensorHeightMm: 15.7,
      diagonalMm: 28.3,
      resolutionW: 6248,
      resolutionH: 4176,
      pixelSizeUm: 3.76,
      bitDepth: 16,
      flangeDistanceMm: 17.5,
      hasRemovableTiltPlate: true,
      flangeWithoutTiltMm: 18.0,
      frontPortId: "m42x075-female",
    });
    expect(badTiltFlange.success).toBe(false);
  });

  it("validates optical accessory reducer magnification and filter thickness", () => {
    const badReducer = OpticalAccessorySpecsSchema.safeParse({
      accessoryType: "reducer_flattener",
      magnificationFactor: 1.5,
      opticalLengthMm: 0,
      frontPortId: "m68x100-female",
      rearPortId: "m48x075-male",
    });
    expect(badReducer.success).toBe(false);

    const validFilter = FilterSpecsSchema.parse({
      filterType: "dual_narrowband",
      sizeSpec: "2in_mounted",
      thicknessMm: 2.0,
    });
    expect(validFilter.refractiveIndex).toBe(1.5);
  });

  it("flags active equipment under a bankrupt_legacy brand and missing port references", () => {
    const orionBrand: Brand = BrandSchema.parse({
      id: "orion",
      slug: "orion",
      name: "Orion",
      countryCode: "US",
      crawlTrack: "pdf_curated",
      lifecycleStatus: "bankrupt_legacy",
    });
    const port: InterfacePort = InterfacePortSchema.parse({
      id: "m48x075-male",
      label: "M48x0.75 Male",
      threadStandard: "M48x0.75",
      diameterMm: 48,
      pitchMm: 0.75,
      gender: "male",
    });

    const invalidActiveLegacyItem = CatalogItemSchema.parse({
      id: "orion-active-oops",
      slug: "orion-active-oops",
      brandId: "orion",
      category: "ota",
      name: "Orion Test OTA",
      lifecycleStatus: "active",
      provenance: SAMPLE_PROVENANCE,
      specs: {
        opticalDesign: "refractor_doublet",
        apertureMm: 80,
        focalLengthMm: 600,
        focalRatio: 7.5,
        imageCircleMm: 35,
        tubeLengthMm: 580,
        backfocusMode: "strict_fixed",
        nativeBackfocusMm: 55,
        rearPortId: "non-existent-port",
      },
    });

    const dataset: CatalogDataset = {
      brands: [orionBrand],
      interfacePorts: [port],
      ruleOverrides: [],
      items: [invalidActiveLegacyItem],
    };

    const issues = validateCatalogDatasetIntegrity(dataset);
    const codes = issues.map((issue) => issue.code);
    expect(codes).toContain("ACTIVE_ITEM_UNDER_LEGACY_BRAND");
    expect(codes).toContain("UNKNOWN_PORT_ID");
  });

  it("supports requires_corrector OTA mode, camera frontPortWithoutTiltId integrity check, and retailer searchUrlTemplate", () => {
    const bareTriplet = OtaSpecsSchema.safeParse({
      opticalDesign: "refractor_triplet",
      apertureMm: 100,
      focalLengthMm: 550,
      focalRatio: 5.5,
      imageCircleMm: 44,
      tubeLengthMm: 460,
      backfocusMode: "requires_corrector",
      nativeBackfocusMm: null,
      conditionalReducerSlugs: [],
      reducedBackfocusMm: null,
      rearPortId: "m48x075-male",
    });
    expect(bareTriplet.success).toBe(true);

    const retailer = RetailerProgramSchema.parse({
      id: "amazon-us",
      name: "Amazon US",
      regions: ["NA"],
      priority: 3,
      commissionRatePct: 3,
      cookieWindowDays: 1,
      attributionModel: "session",
      baseUrl: "https://www.amazon.com",
      searchUrlTemplate: "https://www.amazon.com/s?k={query}",
      supportedCategories: ["ota", "camera"],
    });
    expect(retailer.searchUrlTemplate).toBe("https://www.amazon.com/s?k={query}");

    const brand: Brand = BrandSchema.parse({
      id: "zwo",
      slug: "zwo",
      name: "ZWO",
      countryCode: "CN",
      crawlTrack: "zwo_api",
      lifecycleStatus: "active",
    });
    const m42f: InterfacePort = InterfacePortSchema.parse({
      id: "m42x075-female",
      label: "M42x0.75 Female",
      threadStandard: "M42x0.75",
      diameterMm: 42,
      pitchMm: 0.75,
      gender: "female",
    });

    const camWithMissingNoTiltPort = CatalogItemSchema.parse({
      id: "zwo-cam-bad-notilt",
      slug: "zwo-cam-bad-notilt",
      brandId: "zwo",
      category: "camera",
      name: "ASI Test",
      lifecycleStatus: "active",
      provenance: SAMPLE_PROVENANCE,
      specs: {
        cameraType: "cooled_cmos",
        colorType: "osc",
        sensorName: "IMX571",
        sensorWidthMm: 23.5,
        sensorHeightMm: 15.7,
        diagonalMm: 28.3,
        resolutionW: 6248,
        resolutionH: 4176,
        pixelSizeUm: 3.76,
        bitDepth: 16,
        flangeDistanceMm: 17.5,
        hasRemovableTiltPlate: true,
        flangeWithoutTiltMm: 12.5,
        frontPortId: "m42x075-female",
        frontPortWithoutTiltId: "nonexistent-m54-port",
      },
    });

    const integrityIssues = validateCatalogDatasetIntegrity({
      brands: [brand],
      interfacePorts: [m42f],
      ruleOverrides: [],
      items: [camWithMissingNoTiltPort],
    });
    expect(integrityIssues.some((i) => i.code === "UNKNOWN_PORT_ID" && i.path.includes("frontPortWithoutTiltId"))).toBe(
      true,
    );
  });

  it("formats accurate enum labels and localized 6-language fact sentences in summary/index.ts", () => {
    const edgehdItem = CatalogItemSchema.parse({
      id: "celestron-edgehd-925",
      slug: "celestron-edgehd-925",
      brandId: "celestron",
      category: "ota",
      name: 'EdgeHD 9.25"',
      lifecycleStatus: "active",
      provenance: SAMPLE_PROVENANCE,
      specs: {
        opticalDesign: "edgehd",
        apertureMm: 235,
        focalLengthMm: 2350,
        focalRatio: 10,
        imageCircleMm: 42,
        tubeLengthMm: 559,
        backfocusMode: "sct_native_or_reduced",
        nativeBackfocusMm: 146.05,
        rearPortId: "sct-329in-male",
      },
    });
    const camItem = CatalogItemSchema.parse({
      id: "zwo-asi2600mc-pro",
      slug: "zwo-asi2600mc-pro",
      brandId: "zwo",
      category: "camera",
      name: "ASI2600MC Pro",
      lifecycleStatus: "active",
      provenance: SAMPLE_PROVENANCE,
      specs: {
        cameraType: "cooled_cmos",
        colorType: "osc",
        sensorName: "IMX571",
        sensorWidthMm: 23.5,
        sensorHeightMm: 15.7,
        diagonalMm: 28.3,
        resolutionW: 6248,
        resolutionH: 4176,
        pixelSizeUm: 3.76,
        bitDepth: 16,
        flangeDistanceMm: 17.5,
        hasRemovableTiltPlate: true,
        flangeWithoutTiltMm: 12.5,
        frontPortId: "m42x075-female",
      },
    });

    // English default remains backward-compatible and uses fixed enum keys (not raw "edgehd" or "cooled cmos")
    const enOta = buildItemFactSentence(edgehdItem, "Celestron");
    expect(enOta).toContain("EdgeHD aplanatic SCT");
    const enCam = buildItemFactSentence(camItem, "ZWO");
    expect(enCam).toContain("cooled CMOS astronomy");
    expect(getItemFactMetadata(camItem, "ZWO", "zh").typeLabel).toContain("CMOS");

    // Non-English locales produce distinct localized sentences (not English verbatim)
    for (const locale of SUPPORTED_LOCALES) {
      const sentence = buildItemFactSentence(camItem, "ZWO", locale);
      expect(sentence.length).toBeGreaterThan(20);
      if (locale !== "en") {
        expect(sentence).not.toBe(enCam);
      }
    }
  });
});
