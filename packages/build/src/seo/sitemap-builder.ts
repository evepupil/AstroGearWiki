import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CatalogDataset, Locale, SiteConfig } from "@astrogear/catalog";
import type { LoadedCuratedContent } from "../types.js";
import {
  CORE_STATIC_ROUTES,
  buildAbsoluteLocalizedUrl,
  buildTrailingHreflangAlternates,
  ensureTrailingSlash,
  getBrandPath,
  getCountryPath,
  getCuratedBackfocusPath,
  getCuratedVsPath,
  getGearDetailPath,
  getGuidePath,
} from "./routes.js";

export const LEGACY_CATEGORY_SITEMAP_SHARDS = [
  "sitemap-core.xml",
  "sitemap-gear.xml",
  "sitemap-comparisons.xml",
  "sitemap-backfocus.xml",
  "sitemap-editorial.xml",
] as const;

export interface SitemapShardResult {
  readonly locale: Locale;
  readonly filename: string;
  readonly filePath: string;
  readonly logicalRouteCount: number;
  readonly urlEntryCount: number;
  readonly sizeBytes: number;
}

export interface SitemapBuildReport {
  readonly indexFilePath: string;
  readonly shards: readonly SitemapShardResult[];
  readonly totalLogicalRoutes: number;
  readonly totalUrlEntries: number;
}

export interface BuildSitemapsOptions {
  readonly site: SiteConfig;
  readonly dataset: CatalogDataset;
  readonly curated: LoadedCuratedContent;
  readonly publicDir: string;
  readonly lastmod: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatDateOnly(isoTimestamp: string): string {
  return isoTimestamp.slice(0, 10);
}

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function renderLocaleUrlSetXml(
  siteOrigin: string,
  locale: Locale,
  logicalPaths: readonly string[],
  allLocales: readonly Locale[],
  lastmodDate: string,
): string {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];

  for (const pathname of logicalPaths) {
    const alternates = buildTrailingHreflangAlternates(siteOrigin, pathname, allLocales);
    const alternateXml = alternates
      .map(
        (alt) =>
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`,
      )
      .join("\n");

    const loc = buildAbsoluteLocalizedUrl(siteOrigin, locale, pathname);
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    lines.push(`    <lastmod>${escapeXml(lastmodDate)}</lastmod>`);
    lines.push(alternateXml);
    lines.push("  </url>");
  }

  lines.push("</urlset>");
  lines.push("");
  return lines.join("\n");
}

export function renderUrlSetXml(
  siteOrigin: string,
  logicalPaths: readonly string[],
  locales: readonly Locale[],
  lastmodDate: string,
): string {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];

  for (const pathname of logicalPaths) {
    const alternates = buildTrailingHreflangAlternates(siteOrigin, pathname, locales);
    const alternateXml = alternates
      .map(
        (alt) =>
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`,
      )
      .join("\n");

    for (const locale of locales) {
      const loc = buildAbsoluteLocalizedUrl(siteOrigin, locale, pathname);
      lines.push("  <url>");
      lines.push(`    <loc>${escapeXml(loc)}</loc>`);
      lines.push(`    <lastmod>${escapeXml(lastmodDate)}</lastmod>`);
      lines.push(alternateXml);
      lines.push("  </url>");
    }
  }

  lines.push("</urlset>");
  lines.push("");
  return lines.join("\n");
}

export function renderSitemapIndexXml(
  siteOrigin: string,
  shardFilenames: readonly string[],
  lastmodDate: string,
): string {
  const cleanOrigin = siteOrigin.replace(/\/+$/, "");
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const filename of shardFilenames) {
    lines.push("  <sitemap>");
    lines.push(`    <loc>${escapeXml(`${cleanOrigin}/${filename}`)}</loc>`);
    lines.push(`    <lastmod>${escapeXml(lastmodDate)}</lastmod>`);
    lines.push("  </sitemap>");
  }

  lines.push("</sitemapindex>");
  lines.push("");
  return lines.join("\n");
}

export function collectCanonicalLogicalRoutes(dataset: CatalogDataset, curated: LoadedCuratedContent): string[] {
  const uniqueCountries = Array.from(new Set(dataset.brands.map((brand) => brand.countryCode.toLowerCase()))).sort(
    compareAscii,
  );
  const brandPaths = dataset.brands.map((brand) => getBrandPath(brand.slug));
  const countryPaths = uniqueCountries.map((code) => getCountryPath(code));
  const gearPaths = dataset.items.map((item) => getGearDetailPath(item.category, item.slug));
  const vsPaths = curated.curatedVs.pairs.map((pair) => getCuratedVsPath(pair.slug));
  const backfocusPaths = curated.curatedBackfocus.combos.map((combo) => getCuratedBackfocusPath(combo.slug));
  const guidePaths = curated.guides.guides.map((guide) => getGuidePath(guide.slug));

  const normalized = [
    ...CORE_STATIC_ROUTES,
    ...brandPaths,
    ...countryPaths,
    ...gearPaths,
    ...vsPaths,
    ...backfocusPaths,
    ...guidePaths,
  ].map((route) => ensureTrailingSlash(route));

  return Array.from(new Set(normalized)).sort(compareAscii);
}

export async function buildShardedSitemaps(options: BuildSitemapsOptions): Promise<SitemapBuildReport> {
  const { site, dataset, curated, publicDir, lastmod } = options;
  await mkdir(publicDir, { recursive: true });

  const locales = site.supportedLocales;
  const lastmodDate = formatDateOnly(lastmod);
  const canonicalRoutes = collectCanonicalLogicalRoutes(dataset, curated);

  const shards: SitemapShardResult[] = [];
  let totalUrlEntries = 0;

  for (const locale of locales) {
    const filename = `sitemap-${locale}.xml`;
    const xml = renderLocaleUrlSetXml(site.siteOrigin, locale, canonicalRoutes, locales, lastmodDate);
    const buffer = Buffer.from(xml, "utf8");
    const filePath = join(publicDir, filename);
    await writeFile(filePath, buffer);

    const urlEntryCount = canonicalRoutes.length;
    totalUrlEntries += urlEntryCount;
    shards.push({
      locale,
      filename,
      filePath,
      logicalRouteCount: canonicalRoutes.length,
      urlEntryCount,
      sizeBytes: buffer.byteLength,
    });
  }

  const indexXml = renderSitemapIndexXml(
    site.siteOrigin,
    shards.map((s) => s.filename),
    lastmodDate,
  );
  const indexFilePath = join(publicDir, "sitemap.xml");
  await writeFile(indexFilePath, indexXml, "utf8");

  // Clean up legacy category-based sitemap shards so stale files cannot coexist with locale shards
  const activeFilenames = new Set(shards.map((s) => s.filename));
  await Promise.all(
    LEGACY_CATEGORY_SITEMAP_SHARDS.filter((legacyFilename) => !activeFilenames.has(legacyFilename)).map(
      (legacyFilename) => rm(join(publicDir, legacyFilename), { force: true }),
    ),
  );

  return {
    indexFilePath,
    shards,
    totalLogicalRoutes: canonicalRoutes.length,
    totalUrlEntries,
  };
}
