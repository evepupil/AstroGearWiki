import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { loadFullDataset, openCatalogDatabase } from "@astrogear/storage";
import { exportOpenDataBundle } from "../index.js";

const WORKSPACE_ROOT = resolve(import.meta.dirname, "..", "..", "..", "..");
const DB_PATH = join(WORKSPACE_ROOT, "workspace-data", "astrogear.sqlite");

const FORBIDDEN_AFFILIATE_PATTERNS = [
  /astroshop\.eu/i,
  /agenaastro\.com/i,
  /highpointscientific\.com/i,
  /awin1\.com/i,
  /refersion/i,
  /amzn\.to/i,
  /amazon\./i,
  /[?&]tag=/i,
  /[?&]aff=/i,
  /[?&]rfsn=/i,
  /[?&]affiliate_id=/i,
  /rel="sponsored/i,
];

describe("open-data-export", () => {
  const tempDirs: string[] = [];

  afterAll(async () => {
    for (const dir of tempDirs) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("exports all 10 open-astro-gear-db files with valid row counts and zero affiliate links", async () => {
    const db = openCatalogDatabase(DB_PATH, { readonly: true, runMigrations: false });
    const dataset = loadFullDataset(db);
    db.close();

    const outDir = await mkdtemp(join(tmpdir(), "astrogear-opendata-test-"));
    tempDirs.push(outDir);

    const result = await exportOpenDataBundle({
      dataset,
      outputDir: outDir,
      generatedAt: "2026-12-24T00:00:00.000Z",
      siteOrigin: "https://astrogearwiki.com",
    });

    const expectedFiles = [
      "catalog.json",
      "smart-telescopes.csv",
      "otas.csv",
      "mounts.csv",
      "cameras.csv",
      "accessories.csv",
      "filters.csv",
      "schema.json",
      "LICENSE-CC-BY-4.0.txt",
      "manifest.json",
    ];

    expect(result.summary.license).toBe("CC-BY-4.0");
    expect(result.summary.totalItems).toBe(dataset.items.length);
    expect(result.summary.totalBrands).toBe(dataset.brands.length);
    expect(result.summary.files.map((f) => f.name)).toEqual(expectedFiles);

    for (const filename of expectedFiles) {
      const fullPath = join(outDir, filename);
      expect(existsSync(fullPath)).toBe(true);
      const content = await readFile(fullPath, "utf8");
      expect(content.length).toBeGreaterThan(0);

      for (const pattern of FORBIDDEN_AFFILIATE_PATTERNS) {
        expect(content, `${filename} must not match ${pattern.source}`).not.toMatch(pattern);
      }
    }

    // Check CSV line counts match category item counts (+1 header)
    const csvCategoryPairs: readonly [string, string][] = [
      ["smart-telescopes.csv", "smart_telescope"],
      ["otas.csv", "ota"],
      ["mounts.csv", "mount"],
      ["cameras.csv", "camera"],
      ["accessories.csv", "optical_accessory"],
      ["filters.csv", "filter"],
    ];

    for (const [csvName, category] of csvCategoryPairs) {
      const expectedRows = dataset.items.filter((item) => item.category === category).length;
      const csvText = await readFile(join(outDir, csvName), "utf8");
      const nonEmptyLines = csvText.trim().split("\n");
      expect(nonEmptyLines.length).toBe(expectedRows + 1);
    }

    // Verify catalog.json omits retailers config
    const catalogJson = JSON.parse(await readFile(join(outDir, "catalog.json"), "utf8")) as Record<string, unknown>;
    expect(catalogJson["license"]).toBe("CC-BY-4.0");
    expect(catalogJson["retailers"]).toBeUndefined();
  });
});
