import { describe, expect, it } from "vitest";
import {
  buildItemEngineeringSummary,
  buildItemFactSentence,
  CatalogItemSchema,
  SUPPORTED_LOCALES,
  type ItemEngineeringPortInfo,
} from "../index";

function toFiveGrams(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.×+/−-]+/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  const grams = new Set<string>();
  for (let i = 0; i <= tokens.length - 5; i += 1) {
    grams.add(tokens.slice(i, i + 5).join(" "));
  }
  return grams;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  let inter = 0;
  for (const g of a) {
    if (b.has(g)) {
      inter += 1;
    }
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

const baseProvenance = {
  sourceUrl: "https://example.com/spec",
  sourceType: "official_api" as const,
  verifiedAt: "2026-12-24",
  confidence: "high" as const,
};

const M42F: ItemEngineeringPortInfo = {
  id: "m42x075-female",
  label: "M42×0.75 (T2) Female",
  threadStandard: "M42x0.75",
  diameterMm: 42,
  pitchMm: 0.75,
  gender: "female",
};
const M42M: ItemEngineeringPortInfo = {
  id: "m42x075-male",
  label: "M42×0.75 (T2) Male",
  threadStandard: "M42x0.75",
  diameterMm: 42,
  pitchMm: 0.75,
  gender: "male",
};
const M48F: ItemEngineeringPortInfo = {
  id: "m48x075-female",
  label: "M48×0.75 Female",
  threadStandard: "M48x0.75",
  diameterMm: 48,
  pitchMm: 0.75,
  gender: "female",
};
const M48M: ItemEngineeringPortInfo = {
  id: "m48x075-male",
  label: "M48×0.75 Male",
  threadStandard: "M48x0.75",
  diameterMm: 48,
  pitchMm: 0.75,
  gender: "male",
};
const M54F: ItemEngineeringPortInfo = {
  id: "m54x075-female",
  label: "M54×0.75 Female",
  threadStandard: "M54x0.75",
  diameterMm: 54,
  pitchMm: 0.75,
  gender: "female",
};
const M54M: ItemEngineeringPortInfo = {
  id: "m54x075-male",
  label: "M54×0.75 Male",
  threadStandard: "M54x0.75",
  diameterMm: 54,
  pitchMm: 0.75,
  gender: "male",
};

describe("buildItemFactSentence prefix deduplication", () => {
  it("avoids repeating brand name when item name already starts with the brand", () => {
    const spacer = CatalogItemSchema.parse({
      id: "svbony-spacer-m42-1mm",
      slug: "svbony-spacer-m42-1mm",
      brandId: "svbony",
      category: "optical_accessory",
      name: "SVBONY M42×0.75 1mm Fine Spacer Ring",
      lifecycleStatus: "active",
      provenance: baseProvenance,
      specs: {
        accessoryType: "spacer",
        opticalLengthMm: 1,
        frontPortId: "m42x075-female",
        rearPortId: "m42x075-male",
        compatibleOtaSlugs: [],
        isSpacerLibraryItem: true,
      },
    });
    const sentence = buildItemFactSentence(spacer, "SVBONY", "en");
    expect(sentence.startsWith("SVBONY M42×0.75 1mm Fine Spacer Ring")).toBe(true);
    expect(sentence).not.toContain("SVBONY SVBONY");
  });
});

describe("buildItemEngineeringSummary", () => {
  const svbony1 = CatalogItemSchema.parse({
    id: "svbony-spacer-m42-1mm",
    slug: "svbony-spacer-m42-1mm",
    brandId: "svbony",
    category: "optical_accessory",
    name: "SVBONY M42×0.75 1mm Fine Spacer Ring",
    lifecycleStatus: "active",
    provenance: baseProvenance,
    specs: {
      accessoryType: "spacer",
      opticalLengthMm: 1,
      frontPortId: "m42x075-female",
      rearPortId: "m42x075-male",
      compatibleOtaSlugs: [],
      isSpacerLibraryItem: true,
    },
  });

  const svbony2 = CatalogItemSchema.parse({
    id: "svbony-spacer-m42-2mm",
    slug: "svbony-spacer-m42-2mm",
    brandId: "svbony",
    category: "optical_accessory",
    name: "SVBONY M42×0.75 2mm Fine Spacer Ring",
    lifecycleStatus: "active",
    provenance: baseProvenance,
    specs: {
      accessoryType: "spacer",
      opticalLengthMm: 2,
      frontPortId: "m42x075-female",
      rearPortId: "m42x075-male",
      compatibleOtaSlugs: [],
      isSpacerLibraryItem: true,
    },
  });

  const baaderM48_10 = CatalogItemSchema.parse({
    id: "baader-m48-spacer-10mm",
    slug: "baader-m48-spacer-10mm",
    brandId: "baader",
    category: "optical_accessory",
    name: "Baader M48×0.75 10mm Extension Tube",
    lifecycleStatus: "active",
    provenance: baseProvenance,
    specs: {
      accessoryType: "spacer",
      opticalLengthMm: 10,
      frontPortId: "m48x075-female",
      rearPortId: "m48x075-male",
      compatibleOtaSlugs: [],
      isSpacerLibraryItem: true,
    },
  });

  const baaderM54_10 = CatalogItemSchema.parse({
    id: "baader-m54-spacer-10mm",
    slug: "baader-m54-spacer-10mm",
    brandId: "baader",
    category: "optical_accessory",
    name: "Baader M54×0.75 10mm Extension Tube",
    lifecycleStatus: "active",
    provenance: baseProvenance,
    specs: {
      accessoryType: "spacer",
      opticalLengthMm: 10,
      frontPortId: "m54x075-female",
      rearPortId: "m54x075-male",
      compatibleOtaSlugs: [],
      isSpacerLibraryItem: true,
    },
  });

  const efw36 = CatalogItemSchema.parse({
    id: "zwo-efw-7x36mm",
    slug: "zwo-efw-7x36mm",
    brandId: "zwo",
    category: "optical_accessory",
    name: "ZWO EFW 7×36mm",
    lifecycleStatus: "active",
    provenance: baseProvenance,
    specs: {
      accessoryType: "filter_wheel",
      opticalLengthMm: 20,
      frontPortId: "m42x075-female",
      rearPortId: "m42x075-female",
      compatibleOtaSlugs: [],
      isSpacerLibraryItem: false,
    },
  });

  const efw125 = CatalogItemSchema.parse({
    id: "zwo-efw-8x125in",
    slug: "zwo-efw-8x125in",
    brandId: "zwo",
    category: "optical_accessory",
    name: 'ZWO EFW 8×1.25"',
    lifecycleStatus: "active",
    provenance: baseProvenance,
    specs: {
      accessoryType: "filter_wheel",
      opticalLengthMm: 20,
      frontPortId: "m42x075-female",
      rearPortId: "m42x075-female",
      compatibleOtaSlugs: [],
      isSpacerLibraryItem: false,
    },
  });

  const sampleOta = CatalogItemSchema.parse({
    id: "askar-103apo",
    slug: "askar-103apo",
    brandId: "askar-sharpstar",
    category: "ota",
    name: "103APO",
    lifecycleStatus: "active",
    provenance: baseProvenance,
    specs: {
      opticalDesign: "refractor_triplet",
      apertureMm: 103,
      focalLengthMm: 700,
      focalRatio: 6.8,
      imageCircleMm: 44,
      tubeLengthMm: 600,
      backfocusMode: "conditional_reducer",
      reducedBackfocusMm: 55,
      rearPortId: "m48x075-male",
      conditionalReducerSlugs: ["askar-103apo-08x-reducer"],
    },
  });

  const sampleCam = CatalogItemSchema.parse({
    id: "zwo-asi2600mc-pro",
    slug: "zwo-asi2600mc-pro",
    brandId: "zwo",
    category: "camera",
    name: "ASI2600MC Pro",
    lifecycleStatus: "active",
    provenance: baseProvenance,
    specs: {
      cameraType: "cooled_cmos",
      colorType: "osc",
      sensorName: "Sony IMX571",
      sensorWidthMm: 23.5,
      sensorHeightMm: 15.7,
      diagonalMm: 28.3,
      pixelSizeUm: 3.76,
      resolutionW: 6248,
      resolutionH: 4176,
      bitDepth: 16,
      flangeDistanceMm: 17.5,
      hasRemovableTiltPlate: true,
      flangeWithoutTiltMm: 12.5,
      frontPortId: "m42x075-female",
    },
  });

  const sampleReducer = CatalogItemSchema.parse({
    id: "askar-103apo-08x-reducer",
    slug: "askar-103apo-08x-reducer",
    brandId: "askar-sharpstar",
    category: "optical_accessory",
    name: "0.8× Reducer/Flattener",
    lifecycleStatus: "active",
    provenance: baseProvenance,
    specs: {
      accessoryType: "reducer_flattener",
      magnificationFactor: 0.8,
      targetBackfocusOverrideMm: 55,
      opticalLengthMm: 0,
      frontPortId: "m48x075-female",
      rearPortId: "m48x075-male",
      compatibleOtaSlugs: ["askar-103apo"],
      isSpacerLibraryItem: false,
    },
  });

  const sampleFilter = CatalogItemSchema.parse({
    id: "baader-uv-ir-cut-2in",
    slug: "baader-uv-ir-cut-2in",
    brandId: "baader",
    category: "filter",
    name: 'Baader UV/IR Cut 2"',
    lifecycleStatus: "active",
    provenance: baseProvenance,
    specs: {
      filterType: "uv_ir_cut",
      sizeSpec: "2in_mounted",
      thicknessMm: 2,
      refractiveIndex: 1.5,
    },
  });

  it("generates non-empty localized engineering notes across all 6 locales", () => {
    for (const locale of SUPPORTED_LOCALES) {
      const summary = buildItemEngineeringSummary(svbony1, {
        brandName: "SVBONY",
        locale,
        frontPort: M42F,
        rearPort: M42M,
        pairedCameras: [sampleCam as Extract<typeof sampleCam, { category: "camera" }>],
      });
      expect(summary.heading.length).toBeGreaterThan(2);
      expect(summary.paragraphs.length).toBeGreaterThan(0);
      expect(summary.paragraphs.join(" ")).toContain("36.5");
    }
  });

  it("computes accurate reducer focal length, speed gain, and filter refraction math", () => {
    const reducerSummary = buildItemEngineeringSummary(sampleReducer, {
      brandName: "Askar / Sharpstar",
      locale: "en",
      frontPort: M48F,
      rearPort: M48M,
      pairedOtas: [sampleOta as Extract<typeof sampleOta, { category: "ota" }>],
      pairedCameras: [sampleCam as Extract<typeof sampleCam, { category: "camera" }>],
    });
    const text = reducerSummary.paragraphs.join(" ");
    expect(text).toContain("560 mm");
    expect(text).toContain("f/5.44");
    expect(text).toContain("37.50 mm");

    const filterSummary = buildItemEngineeringSummary(sampleFilter, {
      brandName: "Baader",
      locale: "en",
    });
    expect(filterSummary.paragraphs.join(" ")).toContain("+0.67 mm");
    expect(filterSummary.paragraphs.join(" ")).toContain("55.67 mm");
  });

  it("keeps 5-gram Jaccard similarity low across same-series spacers and filter wheels", () => {
    const s1 = buildItemEngineeringSummary(svbony1, {
      brandName: "SVBONY",
      locale: "en",
      frontPort: M42F,
      rearPort: M42M,
    }).paragraphs.join(" ");
    const s2 = buildItemEngineeringSummary(svbony2, {
      brandName: "SVBONY",
      locale: "en",
      frontPort: M42F,
      rearPort: M42M,
    }).paragraphs.join(" ");
    expect(jaccard(toFiveGrams(s1), toFiveGrams(s2))).toBeLessThan(0.35);

    const b48 = buildItemEngineeringSummary(baaderM48_10, {
      brandName: "Baader",
      locale: "en",
      frontPort: M48F,
      rearPort: M48M,
    }).paragraphs.join(" ");
    const b54 = buildItemEngineeringSummary(baaderM54_10, {
      brandName: "Baader",
      locale: "en",
      frontPort: M54F,
      rearPort: M54M,
    }).paragraphs.join(" ");
    expect(jaccard(toFiveGrams(b48), toFiveGrams(b54))).toBeLessThan(0.3);

    const w36 = buildItemEngineeringSummary(efw36, {
      brandName: "ZWO",
      locale: "en",
      frontPort: M42F,
      rearPort: M42F,
    }).paragraphs.join(" ");
    const w125 = buildItemEngineeringSummary(efw125, {
      brandName: "ZWO",
      locale: "en",
      frontPort: M42F,
      rearPort: M42F,
    }).paragraphs.join(" ");
    expect(jaccard(toFiveGrams(w36), toFiveGrams(w125))).toBeLessThan(0.25);
  });
});
