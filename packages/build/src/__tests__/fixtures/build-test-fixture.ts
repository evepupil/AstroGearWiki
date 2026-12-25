import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  BrandSchema,
  CameraItemSchema,
  CatalogDatasetSchema,
  FilterItemSchema,
  InterfacePortSchema,
  MountItemSchema,
  OpticalAccessoryItemSchema,
  OpticalRuleOverrideSchema,
  OtaItemSchema,
  SmartTelescopeItemSchema,
  SUPPORTED_LOCALES,
  type CatalogDataset,
} from "@astrogear/catalog";
import { ingestCatalogDataset, openCatalogDatabase } from "@astrogear/storage";
import brandsJson from "../../../../../content/brands.json" with { type: "json" };
import accessoriesFiltersJson from "../../../../astro-core/src/__tests__/fixtures/accessories-filters.json" with { type: "json" };
import camerasJson from "../../../../astro-core/src/__tests__/fixtures/cameras.json" with { type: "json" };
import interfacePortsJson from "../../../../astro-core/src/__tests__/fixtures/interface-ports.json" with { type: "json" };
import mountsJson from "../../../../astro-core/src/__tests__/fixtures/mounts.json" with { type: "json" };
import otasJson from "../../../../astro-core/src/__tests__/fixtures/otas.json" with { type: "json" };
import referenceBrandsJson from "../../../../astro-core/src/__tests__/fixtures/reference-brands.json" with { type: "json" };
import ruleOverridesJson from "../../../../astro-core/src/__tests__/fixtures/rule-overrides.json" with { type: "json" };
import smartTelescopesJson from "../../../../astro-core/src/__tests__/fixtures/smart-telescopes.json" with { type: "json" };

export const REPO_ROOT = resolve(import.meta.dirname, "..", "..", "..", "..", "..");
export const REPO_CONTENT_DIR = join(REPO_ROOT, "content");

function makeLocaleText(text: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const locale of SUPPORTED_LOCALES) {
    map[locale] = text;
  }
  return map;
}

/**
 * Builds a deterministic, Git-tracked CatalogDataset covering all 6 equipment categories,
 * active and bankrupt_legacy brands, interface ports, spacers, and optical rule overrides.
 * Zero dependency on `.gitignore`-d `workspace-data/`.
 */
export function buildTrackedFixtureDataset(): CatalogDataset {
  const brandById = new Map<string, ReturnType<typeof BrandSchema.parse>>();
  for (const raw of [...brandsJson.brands, ...referenceBrandsJson.brands]) {
    const parsed = BrandSchema.parse(raw);
    if (!brandById.has(parsed.id)) {
      brandById.set(parsed.id, parsed);
    }
  }

  const interfacePorts = interfacePortsJson.interfacePorts.map((p) => InterfacePortSchema.parse(p));
  const ruleOverrides = ruleOverridesJson.ruleOverrides.map((r) => OpticalRuleOverrideSchema.parse(r));
  const items = [
    ...smartTelescopesJson.items.map((item) => SmartTelescopeItemSchema.parse(item)),
    ...otasJson.items.map((item) => OtaItemSchema.parse(item)),
    ...mountsJson.items.map((item) => MountItemSchema.parse(item)),
    ...camerasJson.items.map((item) => CameraItemSchema.parse(item)),
    ...accessoriesFiltersJson.items
      .filter((item) => item.category === "optical_accessory")
      .map((item) => OpticalAccessoryItemSchema.parse(item)),
    OpticalAccessoryItemSchema.parse({
      id: "celestron-sct-329in-to-m48-adapter",
      slug: "celestron-sct-329in-to-m48-adapter",
      brandId: "celestron",
      category: "optical_accessory",
      name: 'Celestron EdgeHD 9.25"/11"/14" T-Adapter (91.05mm)',
      weightKg: 0.22,
      priceUsd: 59,
      lifecycleStatus: "active",
      replacementSlugs: [],
      provenance: {
        sourceUrl: "https://www.celestron.com/products/t-adapter-for-edgehd-925-11-and-14",
        sourceType: "official_html",
        verifiedAt: "2026-12-24",
        confidence: "high",
      },
      specs: {
        accessoryType: "adapter",
        opticalLengthMm: 91.05,
        frontPortId: "sct-329in-female",
        rearPortId: "m48x075-male",
        compatibleOtaSlugs: ["celestron-edgehd-925"],
        isSpacerLibraryItem: true,
      },
    }),
    ...accessoriesFiltersJson.items
      .filter((item) => item.category === "filter")
      .map((item) => FilterItemSchema.parse(item)),
  ];

  return CatalogDatasetSchema.parse({
    brands: Array.from(brandById.values()),
    interfacePorts,
    ruleOverrides,
    items,
  });
}

export interface SelfContainedBuildFixture {
  readonly dbPath: string;
  readonly contentDir: string;
  readonly dataset: CatalogDataset;
}

/**
 * Materializes a real SQLite catalog database and self-contained content directory inside `tempRoot`
 * so build pipeline tests exercise SQLite ingestion, curated validation, i18n, sitemaps, and
 * open-data export completely independently of `workspace-data/`.
 */
export async function createSelfContainedBuildFixture(tempRoot: string): Promise<SelfContainedBuildFixture> {
  const dataset = buildTrackedFixtureDataset();
  const dbPath = join(tempRoot, "fixture-astrogear.sqlite");
  const db = openCatalogDatabase(dbPath);
  try {
    ingestCatalogDataset(db, dataset);
  } finally {
    db.close();
  }

  const contentDir = join(tempRoot, "content");
  const i18nDestDir = join(contentDir, "i18n");
  await mkdir(i18nDestDir, { recursive: true });

  await Promise.all([
    copyFile(join(REPO_CONTENT_DIR, "site.json"), join(contentDir, "site.json")),
    copyFile(join(REPO_CONTENT_DIR, "retailers.json"), join(contentDir, "retailers.json")),
    copyFile(join(REPO_CONTENT_DIR, "glossary.json"), join(contentDir, "glossary.json")),
  ]);

  const i18nSourceDir = join(REPO_CONTENT_DIR, "i18n");
  const i18nFiles = await readdir(i18nSourceDir);
  await Promise.all(
    i18nFiles
      .filter((name) => name.endsWith(".json"))
      .map((name) => copyFile(join(i18nSourceDir, name), join(i18nDestDir, name))),
  );

  const curatedVs = {
    version: "1.0.0",
    pairs: [
      {
        slug: "seestar-s50-vs-dwarf-3",
        category: "smart_telescope",
        leftSlug: "zwo-seestar-s50",
        rightSlug: "dwarflab-dwarf-3",
        titles: makeLocaleText("Seestar S50 vs DWARF 3"),
        verdicts: makeLocaleText("Portable smart telescope field-of-view and weight comparison."),
      },
      {
        slug: "am5n-vs-eq6-r-pro",
        category: "mount",
        leftSlug: "zwo-am5n",
        rightSlug: "sky-watcher-eq6-r-pro",
        titles: makeLocaleText("ZWO AM5N vs Sky-Watcher EQ6-R Pro"),
        verdicts: makeLocaleText("Harmonic strain-wave vs traditional worm-drive equatorial mount comparison."),
      },
    ],
  };

  const curatedBackfocus = {
    version: "1.0.0",
    combos: [
      {
        slug: "redcat-51-with-zwo-asi2600mc-pro",
        otaSlug: "william-optics-redcat-51-wifd",
        cameraSlug: "zwo-asi2600mc-pro",
        reducerSlug: null,
        filterSlug: null,
        removeTiltPlate: false,
        titles: makeLocaleText("RedCat 51 WIFD + ASI2600MC Pro"),
        summaries: makeLocaleText("Petzval astrograph free-focus mechanical coupling guide."),
      },
      {
        slug: "askar-fra400-07x-with-zwo-asi2600mc-pro",
        otaSlug: "askar-fra400",
        cameraSlug: "zwo-asi2600mc-pro",
        reducerSlug: "askar-fra400-07x-reducer",
        filterSlug: "chroma-ha-3nm-36mm",
        removeTiltPlate: false,
        titles: makeLocaleText("Askar FRA400 0.7x + ASI2600MC Pro + 3mm Filter"),
        summaries: makeLocaleText("Strict 56.0mm backfocus stack with +1.0mm filter glass compensation."),
      },
      {
        slug: "celestron-edgehd-925-with-zwo-asi2600mc-pro",
        otaSlug: "celestron-edgehd-925",
        cameraSlug: "zwo-asi2600mc-pro",
        reducerSlug: null,
        filterSlug: null,
        removeTiltPlate: false,
        titles: makeLocaleText('EdgeHD 9.25" + ASI2600MC Pro (146.05mm)'),
        summaries: makeLocaleText("Exact 146.05mm backfocus chain verified to 0.01mm precision."),
      },
    ],
  };

  const guides = {
    version: "1.0.0",
    guides: [
      {
        slug: "backfocus-fundamentals",
        category: "backfocus",
        updatedAt: "2026-12-24",
        readingMinutes: 6,
        relatedTool: "rig-builder",
        relatedSlugs: ["askar-fra400", "zwo-asi2600mc-pro", "celestron-edgehd-8"],
        titles: makeLocaleText("Backfocus Fundamentals"),
        summaries: makeLocaleText("Understanding strict backfocus, Petzval exemption, and +t/3 filter compensation."),
        sections: [
          {
            headings: makeLocaleText("Checking Backfocus & Thread Pitch"),
            bodies: makeLocaleText("Always verify thread pitch and mechanical optical length before ordering spacers."),
          },
        ],
      },
    ],
  };

  await Promise.all([
    writeFile(join(contentDir, "curated-vs.json"), JSON.stringify(curatedVs, null, 2), "utf8"),
    writeFile(join(contentDir, "curated-backfocus.json"), JSON.stringify(curatedBackfocus, null, 2), "utf8"),
    writeFile(join(contentDir, "guides.json"), JSON.stringify(guides, null, 2), "utf8"),
  ]);

  return { dbPath, contentDir, dataset };
}
