import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  isLegacyOrClosed,
  MessageCatalogSchema,
  RetailersConfigSchema,
  SiteConfigSchema,
  SUPPORTED_LOCALES,
  validateCatalogDatasetIntegrity,
  type Brand,
  type CatalogDataset,
  type CatalogItem,
  type Locale,
  type RetailersConfig,
  type SiteConfig,
} from "@astrogear/catalog";
import { listAssets, loadFullDataset, openCatalogDatabase, type StoredAsset } from "@astrogear/storage";
import { evaluateRealImageGate, type RealImageGateResult } from "../gate/verify-output.js";
import { assertCuratedContentValid, loadCuratedContentFromDir } from "../seo/curated-validator.js";
import { buildShardedSitemaps, type SitemapBuildReport } from "../seo/sitemap-builder.js";
import {
  MAX_CATALOG_CORE_BYTES,
  buildEditorialBundleForLocale,
  type CatalogCoreBundle,
  type EditorialLocaleBundle,
} from "../types.js";
import {
  exportBrandMarks,
  exportProductImages,
  generateTargetImages,
  type BrandMarkExportReport,
  type ProductImageExportReport,
  type TargetImagePipelineReport,
} from "./image-pipeline.js";
import { exportLlmsAndCrawlerFiles, type LlmsExportReport } from "./llms-export.js";
import { exportOpenDataBundle, type OpenDataExportResult } from "./open-data-export.js";

export interface CatalogExportOptions {
  readonly workspaceRoot?: string;
  readonly dbPath?: string;
  readonly dataset?: CatalogDataset;
  readonly assets?: readonly StoredAsset[];
  readonly contentDir?: string;
  readonly generatedDir?: string;
  readonly publicDir?: string;
  readonly mediaDir?: string;
  readonly targetStagingDir?: string;
  readonly generatedAt?: string;
  readonly skipTargetImages?: boolean;
  readonly skipProductImages?: boolean;
  readonly skipBrandMarks?: boolean;
  readonly enforceRealImageGate?: boolean;
}

export interface GeneratedFileMetric {
  readonly filePath: string;
  readonly sizeBytes: number;
}

export interface CatalogExportReport {
  readonly generatedAt: string;
  readonly catalogCorePath: string;
  readonly catalogCoreBytes: number;
  readonly catalogCoreLimitBytes: number;
  readonly i18nFiles: readonly GeneratedFileMetric[];
  readonly editorialFiles: readonly GeneratedFileMetric[];
  readonly openData: OpenDataExportResult;
  readonly productImages: ProductImageExportReport | null;
  readonly brandMarks: BrandMarkExportReport | null;
  readonly targetImages: TargetImagePipelineReport | null;
  readonly imageCoverage: RealImageGateResult;
  readonly llms: LlmsExportReport;
  readonly sitemaps: SitemapBuildReport;
  readonly counts: {
    readonly brands: number;
    readonly interfacePorts: number;
    readonly ruleOverrides: number;
    readonly items: number;
    readonly curatedVs: number;
    readonly curatedBackfocus: number;
    readonly glossary: number;
    readonly guides: number;
  };
}

async function loadAndValidateI18nCatalogs(
  contentDir: string,
  locales: readonly Locale[],
): Promise<Map<Locale, Record<string, string>>> {
  const catalogs = new Map<Locale, Record<string, string>>();
  for (const locale of locales) {
    const filePath = join(contentDir, "i18n", `${locale}.json`);
    const raw = JSON.parse(await readFile(filePath, "utf8")) as unknown;
    const parsed = MessageCatalogSchema.parse(raw);
    catalogs.set(locale, parsed);
  }

  const enCatalog = catalogs.get("en");
  if (enCatalog === undefined) {
    throw new Error('Missing canonical English i18n catalog ("content/i18n/en.json")');
  }
  const enKeys = Object.keys(enCatalog);
  for (const [locale, messages] of catalogs.entries()) {
    if (locale === "en") {
      continue;
    }
    const missing = enKeys.filter((key) => !Object.prototype.hasOwnProperty.call(messages, key));
    if (missing.length > 0) {
      throw new Error(
        `Locale "${locale}" is missing ${String(missing.length)} i18n key(s): ${missing.slice(0, 10).join(", ")}`,
      );
    }
  }
  return catalogs;
}

function loadDatasetAndAssetsFromSqlite(dbPath: string): {
  readonly dataset: CatalogDataset;
  readonly assets: readonly StoredAsset[];
} {
  if (!existsSync(dbPath)) {
    throw new Error(`SQLite catalog database not found at "${dbPath}". Run "pnpm wiki ingest" first.`);
  }
  const db = openCatalogDatabase(dbPath, { readonly: true, runMigrations: false });
  try {
    return {
      dataset: loadFullDataset(db),
      assets: listAssets(db),
    };
  } finally {
    db.close();
  }
}

export async function runCatalogExport(options: CatalogExportOptions = {}): Promise<CatalogExportReport> {
  const workspaceRoot = resolve(options.workspaceRoot ?? process.cwd());
  const contentDir = resolve(options.contentDir ?? join(workspaceRoot, "content"));
  const generatedDir = resolve(options.generatedDir ?? join(workspaceRoot, "apps", "site", "src", "generated"));
  const publicDir = resolve(options.publicDir ?? join(workspaceRoot, "apps", "site", "public"));
  const mediaDir = resolve(options.mediaDir ?? join(workspaceRoot, "workspace-data", "media"));
  const targetStagingDir = resolve(
    options.targetStagingDir ?? join(workspaceRoot, "workspace-data", "media-staging", "targets"),
  );
  const dbPath = resolve(options.dbPath ?? join(workspaceRoot, "workspace-data", "astrogear.sqlite"));
  const generatedAt = options.generatedAt ?? new Date().toISOString();

  // 1. Load & validate site.json and retailers.json
  const site: SiteConfig = SiteConfigSchema.parse(
    JSON.parse(await readFile(join(contentDir, "site.json"), "utf8")) as unknown,
  );
  const retailers: RetailersConfig = RetailersConfigSchema.parse(
    JSON.parse(await readFile(join(contentDir, "retailers.json"), "utf8")) as unknown,
  );

  // 2. Load catalog dataset & assets (either from SQLite or provided directly) and verify integrity
  let dataset: CatalogDataset;
  let storedAssets: readonly StoredAsset[];
  if (options.dataset !== undefined) {
    dataset = options.dataset;
    storedAssets = options.assets ?? [];
  } else {
    const loaded = loadDatasetAndAssetsFromSqlite(dbPath);
    dataset = loaded.dataset;
    storedAssets = options.assets ?? loaded.assets;
  }

  const integrityErrors = validateCatalogDatasetIntegrity(dataset).filter((issue) => issue.severity === "error");
  if (integrityErrors.length > 0) {
    const details = integrityErrors.map((i) => `[${i.code}] ${i.path}: ${i.message}`).join("\n");
    throw new Error(`Catalog dataset integrity check failed:\n${details}`);
  }

  // 3. Load & validate curated content (curated-vs, curated-backfocus, glossary, guides) against dataset
  const curated = await loadCuratedContentFromDir(contentDir);
  const curatedValidation = assertCuratedContentValid(dataset, curated);

  // 4. Load & verify 6-locale i18n catalogs
  const locales = site.supportedLocales.length > 0 ? site.supportedLocales : SUPPORTED_LOCALES;
  const i18nCatalogs = await loadAndValidateI18nCatalogs(contentDir, locales);

  // 5. Export product images (WebP <= 960px) and brand marks (logo + icon WebP)
  const productImages =
    options.skipProductImages === true
      ? null
      : await exportProductImages({
          items: dataset.items,
          assets: storedAssets,
          workspaceRoot,
          mediaDir,
          outputDir: join(publicDir, "catalog-images"),
        });

  const brandMarks =
    options.skipBrandMarks === true
      ? null
      : await exportBrandMarks({
          brands: dataset.brands,
          assets: storedAssets,
          workspaceRoot,
          mediaDir,
          outputDir: join(publicDir, "brand-marks"),
        });

  const exportedItems: readonly CatalogItem[] =
    productImages === null
      ? dataset.items
      : dataset.items.map((item) => {
          const image = productImages.imageBySlug.get(item.slug);
          return image !== undefined ? { ...item, image } : item;
        });

  const exportedBrands: readonly Brand[] =
    brandMarks === null
      ? dataset.brands
      : dataset.brands.map((brand) => {
          const marks = brandMarks.marksBySlug.get(brand.slug);
          if (marks === undefined) {
            return brand;
          }
          return {
            ...brand,
            ...(marks.logo !== undefined ? { logo: marks.logo } : {}),
            ...(marks.icon !== undefined ? { icon: marks.icon } : {}),
          };
        });

  // 6. Export affiliate-free open-astro-gear-db dataset so openDataSummary goes into catalog-core.json
  const openDataDir = join(publicDir, "data", "open-astro-gear-db");
  const openData = await exportOpenDataBundle({
    dataset,
    outputDir: openDataDir,
    generatedAt,
    siteOrigin: site.siteOrigin,
  });

  // 7. Evaluate real-image coverage (and fail immediately if enforceRealImageGate is enabled)
  const imageCoverage = await evaluateRealImageGate({
    assetsRootDir: publicDir,
    items: exportedItems,
    brands: exportedBrands,
    enforced: options.enforceRealImageGate ?? false,
  });
  if (options.enforceRealImageGate === true && !imageCoverage.passed) {
    throw new Error(`Real image coverage gate failed during export:\n${imageCoverage.errors.join("\n")}`);
  }

  // 8. Export catalog-core.json + 6 i18n-<locale>.json + 6 editorial-<locale>.json
  await mkdir(generatedDir, { recursive: true });

  const catalogCoreBundle: CatalogCoreBundle = {
    generatedAt,
    site,
    retailers,
    brands: exportedBrands,
    interfacePorts: dataset.interfacePorts,
    ruleOverrides: dataset.ruleOverrides,
    items: exportedItems,
    openDataSummary: openData.summary,
  };

  const catalogCoreJson = `${JSON.stringify(catalogCoreBundle)}\n`;
  const catalogCoreBuffer = Buffer.from(catalogCoreJson, "utf8");
  if (catalogCoreBuffer.byteLength >= MAX_CATALOG_CORE_BYTES) {
    throw new Error(
      `catalog-core.json size (${String(catalogCoreBuffer.byteLength)} bytes) exceeds hard ceiling of ${String(MAX_CATALOG_CORE_BYTES)} bytes (< 400 KB).`,
    );
  }
  const catalogCorePath = join(generatedDir, "catalog-core.json");
  await writeFile(catalogCorePath, catalogCoreBuffer);

  const i18nFiles: GeneratedFileMetric[] = [];
  const editorialFiles: GeneratedFileMetric[] = [];

  for (const locale of locales) {
    const messages = i18nCatalogs.get(locale);
    if (messages === undefined) {
      throw new Error(`Missing i18n catalog for locale "${locale}"`);
    }
    const i18nPath = join(generatedDir, `i18n-${locale}.json`);
    const i18nBuf = Buffer.from(`${JSON.stringify(messages)}\n`, "utf8");
    await writeFile(i18nPath, i18nBuf);
    i18nFiles.push({ filePath: i18nPath, sizeBytes: i18nBuf.byteLength });

    const editorialBundle: EditorialLocaleBundle = buildEditorialBundleForLocale(locale, curated);
    const editorialPath = join(generatedDir, `editorial-${locale}.json`);
    const editorialBuf = Buffer.from(`${JSON.stringify(editorialBundle)}\n`, "utf8");
    await writeFile(editorialPath, editorialBuf);
    editorialFiles.push({ filePath: editorialPath, sizeBytes: editorialBuf.byteLength });
  }

  // 8b. Export compact locale-agnostic search-index.json to public/ for on-demand Header quick search
  await mkdir(publicDir, { recursive: true });
  const brandByIdForSearch = new Map(exportedBrands.map((brand) => [brand.id, brand]));
  const portByIdForSearch = new Map(dataset.interfacePorts.map((port) => [port.id, port]));
  const staticSearchIndex = {
    items: exportedItems.map((item) => {
      const brandName = brandByIdForSearch.get(item.brandId)?.name ?? "";
      const portTokens: string[] = [];
      if (item.category === "ota") {
        const port = portByIdForSearch.get(item.specs.rearPortId);
        if (port !== undefined) {
          portTokens.push(port.threadStandard, port.label);
        }
      } else if (item.category === "camera") {
        const port = portByIdForSearch.get(item.specs.frontPortId);
        if (port !== undefined) {
          portTokens.push(port.threadStandard, port.label);
        }
      } else if (item.category === "optical_accessory") {
        const front = portByIdForSearch.get(item.specs.frontPortId);
        const rear = portByIdForSearch.get(item.specs.rearPortId);
        if (front !== undefined) portTokens.push(front.threadStandard);
        if (rear !== undefined) portTokens.push(rear.threadStandard);
      }
      return {
        kind: "item" as const,
        slug: item.slug,
        name: item.name,
        brandName,
        category: item.category,
        isLegacy: isLegacyOrClosed(item.lifecycleStatus),
        searchText: `${brandName} ${item.name} ${item.slug} ${item.category} ${portTokens.join(" ")}`.toLowerCase(),
        ...(item.image !== undefined ? { image: item.image } : {}),
      };
    }),
    brands: exportedBrands.map((brand) => ({
      kind: "brand" as const,
      slug: brand.slug,
      name: brand.name,
      countryCode: brand.countryCode,
      isLegacy: isLegacyOrClosed(brand.lifecycleStatus),
      searchText: `${brand.name} ${brand.slug} ${brand.countryCode}`.toLowerCase(),
      ...(brand.icon !== undefined ? { icon: brand.icon } : {}),
    })),
  };
  await writeFile(join(publicDir, "search-index.json"), `${JSON.stringify(staticSearchIndex)}\n`, "utf8");

  // 9. Export 8 deep-sky target WebP images (real aspect-preserved photos <=1200px, synthetic fallback if missing)
  const targetImages =
    options.skipTargetImages === true
      ? null
      : await generateTargetImages(join(publicDir, "images", "targets"), {
          realTargetsDir: targetStagingDir,
        });

  // 10. Export llms.txt, llms-full.txt, robots.txt, and _headers
  const llms = await exportLlmsAndCrawlerFiles({
    site,
    dataset,
    curated,
    openDataSummary: openData.summary,
    publicDir,
    generatedAt,
  });

  // 11. Build strict 6-language sharded Sitemaps
  const sitemaps = await buildShardedSitemaps({
    site,
    dataset,
    curated,
    publicDir,
    lastmod: generatedAt,
  });

  return {
    generatedAt,
    catalogCorePath,
    catalogCoreBytes: catalogCoreBuffer.byteLength,
    catalogCoreLimitBytes: MAX_CATALOG_CORE_BYTES,
    i18nFiles,
    editorialFiles,
    openData,
    productImages,
    brandMarks,
    targetImages,
    imageCoverage,
    llms,
    sitemaps,
    counts: {
      brands: dataset.brands.length,
      interfacePorts: dataset.interfacePorts.length,
      ruleOverrides: dataset.ruleOverrides.length,
      items: dataset.items.length,
      curatedVs: curatedValidation.counts.curatedVs,
      curatedBackfocus: curatedValidation.counts.curatedBackfocus,
      glossary: curatedValidation.counts.glossary,
      guides: curatedValidation.counts.guides,
    },
  };
}
