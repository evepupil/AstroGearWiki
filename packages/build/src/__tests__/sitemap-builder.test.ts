import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, LOCALE_META, SUPPORTED_LOCALES, SiteConfigSchema } from "@astrogear/catalog";
import { LEGACY_CATEGORY_SITEMAP_SHARDS, buildShardedSitemaps, loadCuratedContentFromDir } from "../index.js";
import { createSelfContainedBuildFixture } from "./fixtures/build-test-fixture.js";

describe("sitemap-builder", () => {
  const tempDirs: string[] = [];

  afterAll(async () => {
    for (const dir of tempDirs) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("generates sitemap index + 6 locale shards in supportedLocales order with 6+1 hreflang symmetry, lastmod, and cleans up legacy category shards", async () => {
    const tempRoot = await mkdtemp(join(tmpdir(), "astrogear-sitemap-test-"));
    tempDirs.push(tempRoot);

    const fixture = await createSelfContainedBuildFixture(tempRoot);
    const site = SiteConfigSchema.parse(
      JSON.parse(await readFile(join(fixture.contentDir, "site.json"), "utf8")) as unknown,
    );
    const curated = await loadCuratedContentFromDir(fixture.contentDir);

    const outDir = join(tempRoot, "public");
    await mkdir(outDir, { recursive: true });

    // Seed stale legacy category shards to verify automatic cleanup
    for (const legacyFile of LEGACY_CATEGORY_SITEMAP_SHARDS) {
      await writeFile(join(outDir, legacyFile), "<urlset></urlset>\n", "utf8");
      expect(existsSync(join(outDir, legacyFile))).toBe(true);
    }

    const report = await buildShardedSitemaps({
      site,
      dataset: fixture.dataset,
      curated,
      publicDir: outDir,
      lastmod: "2026-12-24T00:00:00.000Z",
    });

    const expectedShards = site.supportedLocales.map((locale) => `sitemap-${locale}.xml`);
    expect(expectedShards).toEqual([
      "sitemap-en.xml",
      "sitemap-de.xml",
      "sitemap-fr.xml",
      "sitemap-es.xml",
      "sitemap-ja.xml",
      "sitemap-zh.xml",
    ]);
    expect(report.shards.map((s) => s.filename)).toEqual(expectedShards);
    expect(report.shards.map((s) => s.locale)).toEqual(site.supportedLocales);
    expect(report.totalLogicalRoutes).toBeGreaterThan(20);
    expect(report.totalUrlEntries).toBe(report.totalLogicalRoutes * SUPPORTED_LOCALES.length);

    // All 5 legacy category shards must be removed
    for (const legacyFile of LEGACY_CATEGORY_SITEMAP_SHARDS) {
      expect(existsSync(join(outDir, legacyFile))).toBe(false);
    }

    // Verify sitemap.xml index lists the 6 locale shards in exact order with lastmod
    const indexXml = await readFile(report.indexFilePath, "utf8");
    const indexLocs = Array.from(indexXml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
    expect(indexLocs).toEqual(expectedShards.map((shard) => `https://astrogearwiki.com/${shard}`));
    const indexLastmods = Array.from(indexXml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g), (m) => m[1]);
    expect(indexLastmods).toEqual(expectedShards.map(() => "2026-12-24"));
    for (const legacyFile of LEGACY_CATEGORY_SITEMAP_SHARDS) {
      expect(indexXml).not.toContain(legacyFile);
    }

    const expectedHreflangs = [...SUPPORTED_LOCALES.map((loc) => LOCALE_META[loc].hreflang), "x-default"];
    const globalLocToAlternates = new Map<string, Map<string, string>>();

    for (const shard of report.shards) {
      expect(shard.logicalRouteCount).toBe(report.totalLogicalRoutes);
      expect(shard.urlEntryCount).toBe(report.totalLogicalRoutes);

      const xml = await readFile(shard.filePath, "utf8");
      const urlBlocks = xml.match(/<url>[\s\S]*?<\/url>/g) ?? [];
      expect(urlBlocks.length).toBe(report.totalLogicalRoutes);

      const shardLocs: string[] = [];
      for (const block of urlBlocks) {
        const locMatch = /<loc>([^<]+)<\/loc>/.exec(block);
        expect(locMatch?.[1]).toBeDefined();
        const loc = locMatch?.[1] ?? "";
        expect(loc.endsWith("/")).toBe(true);
        shardLocs.push(loc);

        if (shard.locale === DEFAULT_LOCALE) {
          expect(loc.startsWith("https://astrogearwiki.com/")).toBe(true);
          expect(/^https:\/\/astrogearwiki\.com\/(de|fr|es|ja|zh)\//.test(loc)).toBe(false);
        } else {
          expect(loc.startsWith(`https://astrogearwiki.com/${shard.locale}/`)).toBe(true);
        }

        const lastmodMatch = /<lastmod>([^<]+)<\/lastmod>/.exec(block);
        expect(lastmodMatch?.[1]).toBe("2026-12-24");

        const alternates = new Map<string, string>();
        const altRegex = /<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)" \/>/g;
        let match = altRegex.exec(block);
        while (match !== null) {
          const lang = match[1];
          const href = match[2];
          if (lang !== undefined && href !== undefined) {
            alternates.set(lang, href);
          }
          match = altRegex.exec(block);
        }

        expect(alternates.size).toBe(expectedHreflangs.length);
        for (const requiredLang of expectedHreflangs) {
          expect(alternates.has(requiredLang), `${loc} missing hreflang=${requiredLang}`).toBe(true);
        }
        expect(alternates.get("x-default")).toBe(alternates.get("en"));
        expect(alternates.get(LOCALE_META[shard.locale].hreflang)).toBe(loc);
        globalLocToAlternates.set(loc, alternates);
      }

      // Deduplicated & stably sorted within each locale shard
      expect(new Set(shardLocs).size).toBe(shardLocs.length);
      expect(shardLocs).toEqual([...shardLocs].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    }

    // Cross-shard bidirectional hreflang symmetry across all 6 locale sitemaps
    expect(globalLocToAlternates.size).toBe(report.totalUrlEntries);
    for (const [loc, alternates] of globalLocToAlternates.entries()) {
      for (const altHref of alternates.values()) {
        const targetAlts = globalLocToAlternates.get(altHref);
        expect(targetAlts, `Missing target <url> for alternate ${altHref}`).toBeDefined();
        const linksBack = targetAlts !== undefined && Array.from(targetAlts.values()).includes(loc);
        expect(linksBack, `${altHref} must reciprocally reference ${loc}`).toBe(true);
      }
    }
  });
});
