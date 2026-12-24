import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CatalogDataset, Locale, SiteConfig } from "@astrogear/catalog";
import type { LoadedCuratedContent } from "../types.js";
import {
  CORE_STATIC_ROUTES,
  buildAbsoluteLocalizedUrl,
  buildTrailingHreflangAlternates,
  getBrandPath,
  getCountryPath,
  getCuratedBackfocusPath,
  getCuratedVsPath,
  getGearDetailPath,
  getGuidePath,
} from "./routes.js";

export interface SitemapShardResult {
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

export async function buildShardedSitemaps(options: BuildSitemapsOptions): Promise<SitemapBuildReport> {
  const { site, dataset, curated, publicDir, lastmod } = options;
  await mkdir(publicDir, { recursive: true });

  const locales = site.supportedLocales;
  const lastmodDate = formatDateOnly(lastmod);

  const uniqueCountries = Array.from(new Set(dataset.brands.map((brand) => brand.countryCode.toLowerCase()))).sort();
  const brandPaths = [...dataset.brands]
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((brand) => getBrandPath(brand.slug));
  const countryPaths = uniqueCountries.map((code) => getCountryPath(code));

  const shardSpecs: readonly { readonly filename: string; readonly routes: readonly string[] }[] = [
    {
      filename: "sitemap-core.xml",
      routes: [...CORE_STATIC_ROUTES, ...brandPaths, ...countryPaths],
    },
    {
      filename: "sitemap-gear.xml",
      routes: [...dataset.items]
        .sort((a, b) => a.slug.localeCompare(b.slug))
        .map((item) => getGearDetailPath(item.category, item.slug)),
    },
    {
      filename: "sitemap-comparisons.xml",
      routes: curated.curatedVs.pairs.map((pair) => getCuratedVsPath(pair.slug)),
    },
    {
      filename: "sitemap-backfocus.xml",
      routes: curated.curatedBackfocus.combos.map((combo) => getCuratedBackfocusPath(combo.slug)),
    },
    {
      filename: "sitemap-editorial.xml",
      routes: curated.guides.guides.map((guide) => getGuidePath(guide.slug)),
    },
  ];

  const shards: SitemapShardResult[] = [];
  let totalLogicalRoutes = 0;
  let totalUrlEntries = 0;

  for (const spec of shardSpecs) {
    const xml = renderUrlSetXml(site.siteOrigin, spec.routes, locales, lastmodDate);
    const buffer = Buffer.from(xml, "utf8");
    const filePath = join(publicDir, spec.filename);
    await writeFile(filePath, buffer);

    const urlEntryCount = spec.routes.length * locales.length;
    totalLogicalRoutes += spec.routes.length;
    totalUrlEntries += urlEntryCount;
    shards.push({
      filename: spec.filename,
      filePath,
      logicalRouteCount: spec.routes.length,
      urlEntryCount,
      sizeBytes: buffer.byteLength,
    });
  }

  const indexXml = renderSitemapIndexXml(
    site.siteOrigin,
    shardSpecs.map((s) => s.filename),
    lastmodDate,
  );
  const indexFilePath = join(publicDir, "sitemap.xml");
  await writeFile(indexFilePath, indexXml, "utf8");

  return {
    indexFilePath,
    shards,
    totalLogicalRoutes,
    totalUrlEntries,
  };
}
