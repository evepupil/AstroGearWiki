import { describe, expect, it } from "vitest";
import {
  arcminToDeg,
  arcsecToDeg,
  buildHreflangAlternates,
  buildItemFactSentence,
  buildLocalePath,
  CatalogItemSchema,
  computeCategoryMetricStats,
  computePercentile,
  createIcuFormatter,
  degToArcmin,
  degToArcsec,
  filterActiveCatalogItems,
  formatAngleDeg,
  formatDms,
  formatLength,
  formatWeight,
  inToMm,
  isFieldPresent,
  isLegacyOrClosed,
  isVerificationStale,
  kgToLb,
  lbToKg,
  missingField,
  mmToIn,
  presentField,
  shouldShowBuyButtons,
  SUPPORTED_LOCALES,
} from "../index.js";

describe("L1 units conversion and formatting", () => {
  it("preserves round-trip accuracy for mm/in, kg/lb, and angles", () => {
    expect(inToMm(mmToIn(55.0))).toBeCloseTo(55.0, 10);
    expect(mmToIn(25.4)).toBeCloseTo(1.0, 10);
    expect(lbToKg(kgToLb(15.0))).toBeCloseTo(15.0, 10);
    expect(arcminToDeg(degToArcmin(1.5))).toBeCloseTo(1.5, 10);
    expect(arcsecToDeg(degToArcsec(0.25))).toBeCloseTo(0.25, 10);
  });

  it("formats lengths, weights, and angles cleanly", () => {
    expect(formatLength(55, "metric", 1)).toBe("55.0 mm");
    expect(formatLength(25.4, "imperial", 2)).toBe("1.00 in");
    expect(formatWeight(5.5, "metric", 2)).toBe("5.50 kg");
    expect(formatWeight(10, "imperial", 1)).toBe("22.0 lb");
    expect(formatAngleDeg(3.2, 2)).toBe("3.20°");
    expect(formatAngleDeg(0.5)).toBe("30.0'");
    expect(formatAngleDeg(1 / 3600)).toBe('1.0"');
    expect(formatDms(1.5)).toBe("1°30'00\"");
  });
});

describe("L1 provenance, missing value taxonomy, and bankruptcy isolation", () => {
  it("distinguishes present values from the three missing reasons", () => {
    const p = presentField(55.0, { verifiedAt: "2026-12-24" });
    const m1 = missingField("undisclosed");
    const m2 = missingField("conflicting", "PDF vs web mismatch");
    const m3 = missingField("not_applicable");

    expect(isFieldPresent(p)).toBe(true);
    expect(isFieldPresent(m1)).toBe(false);
    expect(m2.reason).toBe("conflicting");
    expect(m3.reason).toBe("not_applicable");
  });

  it("detects stale verification dates", () => {
    const ref = new Date("2026-12-24T00:00:00Z");
    expect(isVerificationStale("2026-11-01", ref, 180)).toBe(false);
    expect(isVerificationStale("2025-01-01", ref, 180)).toBe(true);
    expect(isVerificationStale("not-a-date", ref, 180)).toBe(true);
  });

  it("filters bankrupt_legacy and closed_acquired items and disables buy buttons", () => {
    const sample = [
      { id: "a", lifecycleStatus: "active" as const },
      { id: "b", lifecycleStatus: "discontinued" as const },
      { id: "c", lifecycleStatus: "bankrupt_legacy" as const },
      { id: "d", lifecycleStatus: "closed_acquired" as const },
    ];

    expect(filterActiveCatalogItems(sample).map((x) => x.id)).toEqual(["a"]);
    expect(filterActiveCatalogItems(sample, { includeDiscontinued: true }).map((x) => x.id)).toEqual(["a", "b"]);
    expect(filterActiveCatalogItems(sample, { includeLegacy: true }).map((x) => x.id)).toEqual(["a", "c", "d"]);

    expect(isLegacyOrClosed("bankrupt_legacy")).toBe(true);
    expect(isLegacyOrClosed("closed_acquired")).toBe(true);
    expect(isLegacyOrClosed("active")).toBe(false);

    expect(shouldShowBuyButtons("active")).toBe(true);
    expect(shouldShowBuyButtons("discontinued")).toBe(false);
    expect(shouldShowBuyButtons("bankrupt_legacy")).toBe(false);
    expect(shouldShowBuyButtons("closed_acquired")).toBe(false);
  });
});

describe("L1 summary stats and fact sentence", () => {
  it("computes percentiles, quartile ranges, and factual item sentences", () => {
    expect(computePercentile(20, [10, 20, 30, 40])).toBe(37.5);
    const stats = computeCategoryMetricStats([10, 20, 30, 40, 50], (n) => n);
    expect(stats).toEqual({
      count: 5,
      min: 10,
      p25: 20,
      median: 30,
      p75: 40,
      max: 50,
    });

    const mount = CatalogItemSchema.parse({
      id: "zwo-am5n",
      slug: "zwo-am5n",
      brandId: "zwo",
      category: "mount",
      name: "AM5N",
      lifecycleStatus: "active",
      provenance: {
        sourceUrl: "https://www.zwoastro.com/product/zwo-am5n/",
        sourceType: "official_api",
        verifiedAt: "2026-12-24",
        confidence: "high",
      },
      specs: {
        driveType: "harmonic",
        mountHeadWeightKg: 5.5,
        harmonicNoCwKg: 15,
        harmonicWithCwKg: 20,
        tripodRequired: true,
        gotoSupported: true,
      },
    });
    const sentence = buildItemFactSentence(mount, "ZWO");
    expect(sentence).toContain("15 kg without counterweight");
    expect(sentence).toContain("20 kg with counterweight");
  });
});

describe("L1 six-locale ICU formatting and hreflang routing", () => {
  it("formats ICU plurals across all six supported locales", () => {
    const patterns: Record<(typeof SUPPORTED_LOCALES)[number], string> = {
      en: "{count, plural, =0 {No spacers} one {# spacer} other {# spacers}}",
      de: "{count, plural, =0 {Keine Hülsen} one {# Hülse} other {# Hülsen}}",
      fr: "{count, plural, =0 {Aucune bague} one {# bague} other {# bagues}}",
      es: "{count, plural, =0 {Sin espaciadores} one {# espaciador} other {# espaciadores}}",
      ja: "{count, plural, =0 {不要} other {#個}}",
      zh: "{count, plural, =0 {无需} other {#个}}",
    };

    for (const locale of SUPPORTED_LOCALES) {
      const fmt = createIcuFormatter(locale, { spacers: patterns[locale] });
      expect(fmt.format("spacers", { count: 0 }).length).toBeGreaterThan(0);
      expect(fmt.format("spacers", { count: 1 })).toContain("1");
      expect(fmt.format("spacers", { count: 3 })).toContain("3");
    }
  });

  it("builds unprefixed en routes, prefixed five-locale routes, and bidirectional hreflang links", () => {
    expect(buildLocalePath("en", "/")).toBe("/");
    expect(buildLocalePath("en", "/fov-simulator")).toBe("/fov-simulator");
    expect(buildLocalePath("de", "/")).toBe("/de");
    expect(buildLocalePath("ja", "/gear/ota/askar-fra400")).toBe("/ja/gear/ota/askar-fra400");

    const alternates = buildHreflangAlternates("https://astrogearwiki.com/", "/gear/ota/askar-fra400");
    expect(alternates).toHaveLength(7);
    expect(alternates.find((a) => a.hreflang === "en")?.href).toBe("https://astrogearwiki.com/gear/ota/askar-fra400");
    expect(alternates.find((a) => a.hreflang === "de")?.href).toBe(
      "https://astrogearwiki.com/de/gear/ota/askar-fra400",
    );
    expect(alternates.find((a) => a.hreflang === "zh-Hans")?.href).toBe(
      "https://astrogearwiki.com/zh/gear/ota/askar-fra400",
    );
    expect(alternates.find((a) => a.hreflang === "x-default")?.href).toBe(
      "https://astrogearwiki.com/gear/ota/askar-fra400",
    );
  });
});
