import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { LOCALE_META, SUPPORTED_LOCALES, SiteConfigSchema } from "@astrogear/catalog";
import { loadFullDataset, openCatalogDatabase } from "@astrogear/storage";
import { buildShardedSitemaps, loadCuratedContentFromDir } from "../index.js";

const WORKSPACE_ROOT = resolve(import.meta.dirname, "..", "..", "..", "..");
const CONTENT_DIR = join(WORKSPACE_ROOT, "content");
const DB_PATH = join(WORKSPACE_ROOT, "workspace-data", "astrogear.sqlite");

describe("sitemap-builder", () => {
  const tempDirs: string[] = [];

  afterAll(async () => {
    for (const dir of tempDirs) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("generates sitemap index + 5 shards with strict 6-language bidirectional hreflang symmetry", async () => {
    const db = openCatalogDatabase(DB_PATH, { readonly: true, runMigrations: false });
    const dataset = loadFullDataset(db);
    db.close();

    const site = SiteConfigSchema.parse(JSON.parse(await readFile(join(CONTENT_DIR, "site.json"), "utf8")) as unknown);
    const curated = await loadCuratedContentFromDir(CONTENT_DIR);

    const outDir = await mkdtemp(join(tmpdir(), "astrogear-sitemap-test-"));
    tempDirs.push(outDir);

    const report = await buildShardedSitemaps({
      site,
      dataset,
      curated,
      publicDir: outDir,
      lastmod: "2026-12-24T00:00:00.000Z",
    });

    const expectedShards = [
      "sitemap-core.xml",
      "sitemap-gear.xml",
      "sitemap-comparisons.xml",
      "sitemap-backfocus.xml",
      "sitemap-editorial.xml",
    ];
    expect(report.shards.map((s) => s.filename)).toEqual(expectedShards);
    expect(report.totalUrlEntries).toBe(report.totalLogicalRoutes * SUPPORTED_LOCALES.length);

    const indexXml = await readFile(report.indexFilePath, "utf8");
    for (const shard of expectedShards) {
      expect(indexXml).toContain(`<loc>https://astrogearwiki.com/${shard}</loc>`);
    }

    const expectedHreflangs = [...SUPPORTED_LOCALES.map((loc) => LOCALE_META[loc].hreflang), "x-default"];

    for (const shard of report.shards) {
      const xml = await readFile(shard.filePath, "utf8");
      const urlBlocks = xml.match(/<url>[\s\S]*?<\/url>/g) ?? [];
      expect(urlBlocks.length).toBe(shard.urlEntryCount);

      // Build map of loc -> Map<hreflang, href> and assert complete bidirectional symmetry
      const locToAlternates = new Map<string, Map<string, string>>();
      for (const block of urlBlocks) {
        const locMatch = /<loc>([^<]+)<\/loc>/.exec(block);
        expect(locMatch?.[1]).toBeDefined();
        const loc = locMatch?.[1] ?? "";
        expect(loc.endsWith("/")).toBe(true);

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

        for (const requiredLang of expectedHreflangs) {
          expect(alternates.has(requiredLang), `${loc} missing hreflang=${requiredLang}`).toBe(true);
        }
        expect(alternates.get("x-default")).toBe(alternates.get("en"));
        locToAlternates.set(loc, alternates);
      }

      // Every alternate href must exist as a <loc> and link back to the source <loc>
      for (const [loc, alternates] of locToAlternates.entries()) {
        for (const altHref of alternates.values()) {
          const targetAlts = locToAlternates.get(altHref);
          expect(targetAlts, `Missing target <url> for alternate ${altHref}`).toBeDefined();
          const linksBack = targetAlts !== undefined && Array.from(targetAlts.values()).includes(loc);
          expect(linksBack, `${altHref} must reciprocally reference ${loc}`).toBe(true);
        }
      }
    }
  });
});
