import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { DEEP_SKY_TARGETS } from "@astrogear/astro-core";
import { SUPPORTED_LOCALES } from "@astrogear/catalog";
import {
  MAX_CATALOG_CORE_BYTES,
  assertCuratedContentValid,
  loadCuratedContentFromDir,
  runCatalogExport,
  validateCuratedContent,
  type CatalogCoreBundle,
  type EditorialLocaleBundle,
} from "../index.js";
import { createSelfContainedBuildFixture } from "./fixtures/build-test-fixture.js";

describe("catalog-export & curated-validator", () => {
  const tempDirs: string[] = [];

  afterAll(async () => {
    for (const dir of tempDirs) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("exports catalog-core.json (<400KB), 6-locale i18n/editorial bundles, target WebPs, llms.txt, robots.txt, _headers, and sitemaps without workspace-data", async () => {
    const tempRoot = await mkdtemp(join(tmpdir(), "astrogear-export-test-"));
    tempDirs.push(tempRoot);

    const fixture = await createSelfContainedBuildFixture(tempRoot);
    const generatedDir = join(tempRoot, "generated");
    const publicDir = join(tempRoot, "public");

    const report = await runCatalogExport({
      workspaceRoot: tempRoot,
      dbPath: fixture.dbPath,
      contentDir: fixture.contentDir,
      generatedDir,
      publicDir,
      generatedAt: "2026-12-24T00:00:00.000Z",
    });

    expect(report.catalogCoreBytes).toBeGreaterThan(10_000);
    expect(report.catalogCoreBytes).toBeLessThan(MAX_CATALOG_CORE_BYTES);
    expect(report.counts.items).toBe(fixture.dataset.items.length);
    expect(report.counts.brands).toBe(fixture.dataset.brands.length);

    const coreBundle = JSON.parse(await readFile(report.catalogCorePath, "utf8")) as CatalogCoreBundle;
    expect(coreBundle.generatedAt).toBe("2026-12-24T00:00:00.000Z");
    expect(coreBundle.site.domain).toBe("astrogearwiki.com");
    expect(coreBundle.retailers.retailers.length).toBeGreaterThan(0);
    expect(coreBundle.items.length).toBe(report.counts.items);
    expect(coreBundle.openDataSummary.license).toBe("CC-BY-4.0");
    expect(coreBundle.openDataSummary.totalItems).toBe(report.counts.items);
    expect(coreBundle.openDataSummary.files.length).toBe(10);

    for (const locale of SUPPORTED_LOCALES) {
      const i18nPath = join(generatedDir, `i18n-${locale}.json`);
      const editorialPath = join(generatedDir, `editorial-${locale}.json`);
      expect(existsSync(i18nPath)).toBe(true);
      expect(existsSync(editorialPath)).toBe(true);

      const messages = JSON.parse(await readFile(i18nPath, "utf8")) as Record<string, string>;
      expect(Object.keys(messages).length).toBeGreaterThan(400);

      const editorial = JSON.parse(await readFile(editorialPath, "utf8")) as EditorialLocaleBundle;
      expect(editorial.locale).toBe(locale);
      expect(editorial.curatedVs.length).toBe(report.counts.curatedVs);
      expect(editorial.curatedBackfocus.length).toBe(report.counts.curatedBackfocus);
      expect(editorial.glossary.length).toBe(report.counts.glossary);
      expect(editorial.guides.length).toBe(report.counts.guides);
    }

    // Verify all 8 target WebP images are valid WebP files
    expect(report.targetImages?.files.length).toBe(DEEP_SKY_TARGETS.length);
    for (const target of DEEP_SKY_TARGETS) {
      const imgPath = join(publicDir, "images", "targets", `${target.id}.webp`);
      expect(existsSync(imgPath)).toBe(true);
      const imgBuffer = await readFile(imgPath);
      const meta = await sharp(imgBuffer).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.width).toBeGreaterThanOrEqual(400);
      expect(meta.width).toBeLessThanOrEqual(1200);
      expect(meta.height).toBeGreaterThanOrEqual(400);
      expect(meta.height).toBeLessThanOrEqual(1200);
    }
    expect(report.productImages).not.toBeNull();
    expect(report.brandMarks).not.toBeNull();
    expect(report.imageCoverage.smartTelescope.activeTotal).toBeGreaterThan(0);

    // Verify robots.txt, _headers, llms.txt, llms-full.txt
    const robotsTxt = await readFile(join(publicDir, "robots.txt"), "utf8");
    expect(robotsTxt).toContain("GPTBot");
    expect(robotsTxt).toContain("ClaudeBot");
    expect(robotsTxt).toContain("PerplexityBot");
    expect(robotsTxt).toContain("Google-Extended");
    expect(robotsTxt).toContain("Sitemap: https://astrogearwiki.com/sitemap.xml");

    const headersTxt = await readFile(join(publicDir, "_headers"), "utf8");
    expect(headersTxt).toContain("https://:project.:subdomain.workers.dev/*");
    expect(headersTxt).not.toContain("https://*.workers.dev/*");
    expect(headersTxt).toContain("X-Robots-Tag: noindex, nofollow");
    expect(headersTxt).toContain("X-Frame-Options: DENY");
    expect(headersTxt).toContain("/_next/static/*");

    const llmsTxt = await readFile(join(publicDir, "llms.txt"), "utf8");
    expect(llmsTxt).toContain("AstroGearWiki");
    expect(llmsTxt).toContain("/fov-simulator/");
    expect(llmsTxt).toContain("/rig-builder/");
    expect(llmsTxt).toContain("/llms-full.txt");

    const llmsFullTxt = await readFile(join(publicDir, "llms-full.txt"), "utf8");
    expect(llmsFullTxt).toContain("Pre-Computed Backfocus Solutions");
    expect(llmsFullTxt).toContain("zwo-seestar-s50");
  }, 60_000);

  it("curated-validator fails immediately on missing slugs AND unsolvable backfocus combos", async () => {
    const tempRoot = await mkdtemp(join(tmpdir(), "astrogear-curated-val-"));
    tempDirs.push(tempRoot);

    const fixture = await createSelfContainedBuildFixture(tempRoot);
    const curated = await loadCuratedContentFromDir(fixture.contentDir);
    expect(validateCuratedContent(fixture.dataset, curated).valid).toBe(true);

    const firstVs = curated.curatedVs.pairs[0];
    const firstBf = curated.curatedBackfocus.combos[0];
    const firstGuide = curated.guides.guides[0];
    expect(firstVs).toBeDefined();
    expect(firstBf).toBeDefined();
    expect(firstGuide).toBeDefined();

    if (firstVs === undefined || firstBf === undefined || firstGuide === undefined) {
      return;
    }

    const brokenCurated = {
      ...curated,
      curatedVs: {
        ...curated.curatedVs,
        pairs: [{ ...firstVs, leftSlug: "nonexistent-scope-999" }],
      },
      curatedBackfocus: {
        ...curated.curatedBackfocus,
        combos: [{ ...firstBf, cameraSlug: "nonexistent-cam-999" }],
      },
      guides: {
        ...curated.guides,
        guides: [{ ...firstGuide, relatedSlugs: ["nonexistent-mount-999"] }],
      },
    };

    const result = validateCuratedContent(fixture.dataset, brokenCurated);
    expect(result.valid).toBe(false);
    expect(result.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(["MISSING_LEFT_SLUG", "MISSING_CAMERA_SLUG", "MISSING_GUIDE_RELATED_SLUG"]),
    );
    expect(() => assertCuratedContentValid(fixture.dataset, brokenCurated)).toThrow(
      /Curated content validation failed/,
    );

    // Hard solvability gate: strip spacer library so a strict combo becomes thread_blocked / unsolvable
    const datasetWithoutSpacers = {
      ...fixture.dataset,
      items: fixture.dataset.items.filter(
        (item) => !(item.category === "optical_accessory" && item.specs.isSpacerLibraryItem),
      ),
    };
    const unsolvableCheck = validateCuratedContent(datasetWithoutSpacers, curated);
    expect(unsolvableCheck.valid).toBe(false);
    expect(unsolvableCheck.issues.some((i) => i.code === "UNSOLVABLE_BACKFOCUS_COMBO")).toBe(true);
    expect(() => assertCuratedContentValid(datasetWithoutSpacers, curated)).toThrow(/UNSOLVABLE_BACKFOCUS_COMBO/);
  });
});
