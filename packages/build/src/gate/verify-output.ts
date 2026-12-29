import { existsSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { join, posix, relative, resolve } from "node:path";
import { LOCALE_META, SUPPORTED_LOCALES, type Brand, type CatalogItem, type Locale } from "@astrogear/catalog";
import { GEAR_CATEGORY_SEGMENTS } from "../seo/routes.js";
import { MAX_CATALOG_CORE_BYTES, MAX_CLOUDFLARE_WORKERS_FILES, type CatalogCoreBundle } from "../types.js";
import { verifyCleanTools, type CleanToolsVerificationResult } from "./verify-clean-tools.js";

export const MIN_REAL_WEBP_BYTES = 500;
export const SMART_TELESCOPE_MIN_COVERAGE = 1.0;
export const CORE_CATEGORY_MIN_COVERAGE = 0.85;
export const CORE_COMBINED_MIN_COVERAGE = 0.88;
export const MIN_ACTIVE_BRANDS_WITH_MARKS = 15;

export interface BrokenLinkIssue {
  readonly sourceFile: string;
  readonly href: string;
  readonly resolvedCandidate: string;
}

export interface MissingTrailingSlashIssue {
  readonly sourceFile: string;
  readonly href: string;
}

export interface DuplicateMetaIssue {
  readonly value: string;
  readonly pages: readonly string[];
}

export interface MissingMetaPageIssue {
  readonly sourceFile: string;
  readonly missingTitle: boolean;
  readonly missingDescription: boolean;
}

export interface HreflangIssue {
  readonly sourceFile: string;
  readonly code: "MISSING_HREFLANG" | "TARGET_FILE_NOT_FOUND" | "NON_RECIPROCAL_HREFLANG";
  readonly detail: string;
}

export interface LegacySponsoredIssue {
  readonly sourceFile: string;
  readonly slug: string;
  readonly match: string;
}

export interface CategoryCoverageMetric {
  readonly activeTotal: number;
  readonly activeCovered: number;
  readonly ratio: number;
  readonly minRequired: number;
  readonly passed: boolean;
  readonly missingSlugs: readonly string[];
}

export interface DeclaredImageAssetIssue {
  readonly kind: "item_image" | "brand_logo" | "brand_icon";
  readonly slug: string;
  readonly src: string;
  readonly reason: "NOT_WEBP" | "MISSING_FILE" | "TOO_SMALL";
  readonly sizeBytes?: number;
}

export interface RealImageGateResult {
  readonly enforced: boolean;
  readonly passed: boolean;
  readonly smartTelescope: CategoryCoverageMetric;
  readonly ota: CategoryCoverageMetric;
  readonly mount: CategoryCoverageMetric;
  readonly camera: CategoryCoverageMetric;
  readonly coreCombined: CategoryCoverageMetric;
  readonly activeBrandsTotal: number;
  readonly activeBrandsWithMarks: number;
  readonly minActiveBrandsWithMarks: number;
  readonly brandMarksPassed: boolean;
  readonly assetIssues: readonly DeclaredImageAssetIssue[];
  readonly errors: readonly string[];
}

export interface VerifyOutputOptions {
  readonly outDir: string;
  readonly catalogCorePath?: string;
  readonly siteOrigin?: string;
  readonly locales?: readonly Locale[];
  readonly maxFiles?: number;
  readonly maxCatalogCoreBytes?: number;
  readonly bankruptLegacySlugs?: readonly string[];
  readonly requireAllToolPages?: boolean;
  readonly enforceRealImageGate?: boolean;
}

export interface HeadersWildcardIssue {
  readonly line: number;
  readonly rule: string;
  readonly wildcardCount: number;
}

export interface CssTextTokenIssue {
  readonly file: string;
  readonly match: string;
}

export interface VerifyOutputReport {
  readonly passed: boolean;
  readonly outDir: string;
  readonly totalFiles: number;
  readonly maxFiles: number;
  readonly htmlFileCount: number;
  readonly indexableHtmlCount: number;
  readonly reachableHtmlCount: number;
  readonly catalogCoreBytes: number | null;
  readonly maxCatalogCoreBytes: number;
  readonly headersCheck: {
    readonly exists: boolean;
    readonly hasWorkersDevNoindex: boolean;
    readonly wildcardIssues: readonly HeadersWildcardIssue[];
  };
  readonly cssTextTokenIssues: readonly CssTextTokenIssue[];
  readonly brokenLinks: readonly BrokenLinkIssue[];
  readonly missingTrailingSlashLinks: readonly MissingTrailingSlashIssue[];
  readonly orphanPages: readonly string[];
  readonly duplicateTitles: readonly DuplicateMetaIssue[];
  readonly duplicateDescriptions: readonly DuplicateMetaIssue[];
  readonly missingMetaPages: readonly MissingMetaPageIssue[];
  readonly hreflangIssues: readonly HreflangIssue[];
  readonly legacySponsoredIssues: readonly LegacySponsoredIssue[];
  readonly cleanTools: CleanToolsVerificationResult;
  readonly realImageGate: RealImageGateResult;
  readonly errors: readonly string[];
}

async function collectAllFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectAllFiles(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

function parseAttributes(tagContent: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match = attrRegex.exec(tagContent);
  while (match !== null) {
    const name = match[1]?.toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    if (name !== undefined) {
      attrs[name] = value;
    }
    match = attrRegex.exec(tagContent);
  }
  return attrs;
}

const STATIC_FILE_EXTENSIONS = new Set<string>([
  ".json",
  ".csv",
  ".txt",
  ".xml",
  ".webp",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".avif",
  ".svg",
  ".ico",
  ".pdf",
  ".html",
  ".htm",
  ".css",
  ".js",
  ".mjs",
  ".cjs",
  ".map",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".zip",
  ".gz",
  ".br",
  ".mp4",
  ".webm",
  ".mp3",
  ".wav",
  ".rss",
  ".atom",
  ".webmanifest",
  ".wasm",
  ".md",
]);

const NAMED_HTML_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  times: "×",
  middot: "·",
  hellip: "…",
  copy: "©",
  reg: "®",
  trade: "™",
  laquo: "«",
  raquo: "»",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

function decodeHtmlEntities(value: string): string {
  return value.replace(/&(?:#x([0-9a-fA-F]+)|#([0-9]+)|([a-zA-Z]+));/g, (full, hex, dec, named) => {
    if (typeof hex === "string") {
      const cp = Number.parseInt(hex, 16);
      if (Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff) {
        return String.fromCodePoint(cp);
      }
      return full;
    }
    if (typeof dec === "string") {
      const cp = Number.parseInt(dec, 10);
      if (Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff) {
        return String.fromCodePoint(cp);
      }
      return full;
    }
    if (typeof named === "string") {
      const replacement = NAMED_HTML_ENTITIES[named.toLowerCase()];
      if (replacement !== undefined) {
        return replacement;
      }
    }
    return full;
  });
}

function extractHeadHtml(html: string): string {
  const headMatch = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html);
  return headMatch?.[1] ?? html;
}

function extractPageTitle(html: string): string | null {
  const head = extractHeadHtml(html);
  const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(head);
  if (titleMatch?.[1] === undefined) {
    return null;
  }
  return decodeHtmlEntities(titleMatch[1]).replace(/\s+/g, " ").trim();
}

function extractMetaDescription(html: string): string | null {
  const head = extractHeadHtml(html);
  const metaRegex = /<meta\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi;
  let match = metaRegex.exec(head);
  while (match !== null) {
    const attrs = parseAttributes(match[1] ?? "");
    if (attrs["name"]?.trim().toLowerCase() === "description") {
      const content = attrs["content"];
      if (content !== undefined) {
        return decodeHtmlEntities(content).replace(/\s+/g, " ").trim();
      }
    }
    match = metaRegex.exec(head);
  }
  return null;
}

function hasStaticFileExtension(pathWithoutQueryOrHash: string): boolean {
  const lastSlash = pathWithoutQueryOrHash.lastIndexOf("/");
  const lastSegment = lastSlash === -1 ? pathWithoutQueryOrHash : pathWithoutQueryOrHash.slice(lastSlash + 1);
  const dotIdx = lastSegment.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === lastSegment.length - 1) {
    return false;
  }
  const ext = lastSegment.slice(dotIdx).toLowerCase();
  return STATIC_FILE_EXTENSIONS.has(ext);
}

function isMissingTrailingSlashRouteHref(href: string): boolean {
  const stripped = href.split(/[?#]/)[0] ?? "";
  if (stripped === "" || stripped === "/" || stripped.endsWith("/")) {
    return false;
  }
  if (hasStaticFileExtension(stripped)) {
    return false;
  }
  return true;
}

function extractAnchorHrefs(html: string): string[] {
  const hrefs: string[] = [];
  const anchorRegex = /<a\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi;
  let match = anchorRegex.exec(html);
  while (match !== null) {
    const attrs = parseAttributes(match[1] ?? "");
    const href = attrs["href"];
    if (href !== undefined) {
      hrefs.push(href.trim());
    }
    match = anchorRegex.exec(html);
  }
  return hrefs;
}

function extractHreflangLinks(html: string): Map<string, string> {
  const result = new Map<string, string>();
  const linkRegex = /<link\b([^>]*)>/gi;
  let match = linkRegex.exec(html);
  while (match !== null) {
    const attrs = parseAttributes(match[1] ?? "");
    const rel = attrs["rel"]?.toLowerCase().split(/\s+/) ?? [];
    const hreflang = attrs["hreflang"];
    const href = attrs["href"];
    if (rel.includes("alternate") && hreflang !== undefined && href !== undefined) {
      result.set(hreflang, href.trim());
    }
    match = linkRegex.exec(html);
  }
  return result;
}

function extractCanonicalHref(html: string): string | null {
  const linkRegex = /<link\b([^>]*)>/gi;
  let match = linkRegex.exec(html);
  while (match !== null) {
    const attrs = parseAttributes(match[1] ?? "");
    const rel = attrs["rel"]?.toLowerCase().split(/\s+/) ?? [];
    const href = attrs["href"];
    if (rel.includes("canonical") && href !== undefined) {
      return href.trim();
    }
    match = linkRegex.exec(html);
  }
  return null;
}

function isIgnorableHref(href: string): boolean {
  if (href === "" || href.startsWith("#")) {
    return true;
  }
  const lower = href.toLowerCase();
  return (
    lower.startsWith("http://") ||
    lower.startsWith("https://") ||
    lower.startsWith("//") ||
    lower.startsWith("mailto:") ||
    lower.startsWith("tel:") ||
    lower.startsWith("javascript:") ||
    lower.startsWith("data:")
  );
}

function normalizePosixRelPath(filePath: string, rootDir: string): string {
  return relative(rootDir, filePath).replace(/\\/g, "/");
}

function resolveRouteUrlToHtmlRelPath(urlHref: string, siteOrigin: string): string | null {
  let pathname: string;
  if (urlHref.startsWith("/")) {
    pathname = urlHref;
  } else {
    const cleanOrigin = siteOrigin.replace(/\/+$/, "");
    if (!urlHref.startsWith(cleanOrigin)) {
      return null;
    }
    pathname = urlHref.slice(cleanOrigin.length) || "/";
  }

  const stripped = pathname.split(/[?#]/)[0] ?? "/";
  if (stripped === "/" || stripped === "") {
    return "index.html";
  }
  const trimmed = stripped.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.endsWith(".html")) {
    return trimmed;
  }
  return `${trimmed}/index.html`;
}

function checkInternalTargetExists(
  href: string,
  sourceRelPath: string,
  allRelFiles: ReadonlySet<string>,
): { readonly ok: boolean; readonly candidate: string } {
  const stripped = href.split(/[?#]/)[0] ?? "";
  let decoded: string;
  try {
    decoded = decodeURIComponent(stripped);
  } catch {
    decoded = stripped;
  }

  let normalizedPath: string;
  if (decoded.startsWith("/")) {
    normalizedPath = posix.normalize(decoded).replace(/^\/+/, "");
  } else {
    const baseDir = posix.dirname(sourceRelPath);
    const joined = baseDir === "." ? decoded : `${baseDir}/${decoded}`;
    normalizedPath = posix.normalize(joined).replace(/^\/+/, "");
  }

  if (normalizedPath === "" || normalizedPath === "." || normalizedPath === "./") {
    return { ok: allRelFiles.has("index.html"), candidate: "index.html" };
  }

  const withoutTrailing = normalizedPath.replace(/\/+$/, "");
  if (withoutTrailing === "" || withoutTrailing === ".") {
    return { ok: allRelFiles.has("index.html"), candidate: "index.html" };
  }
  if (allRelFiles.has(withoutTrailing)) {
    return { ok: true, candidate: withoutTrailing };
  }
  const asDirIndex = `${withoutTrailing}/index.html`;
  if (allRelFiles.has(asDirIndex)) {
    return { ok: true, candidate: asDirIndex };
  }
  const asHtml = `${withoutTrailing}.html`;
  if (allRelFiles.has(asHtml)) {
    return { ok: true, candidate: asHtml };
  }

  return { ok: false, candidate: asDirIndex };
}

function isErrorPageRelPath(relPath: string): boolean {
  const normalized = relPath.toLowerCase();
  return (
    normalized === "404.html" ||
    normalized === "404/index.html" ||
    normalized === "_not-found.html" ||
    normalized === "_not-found/index.html" ||
    normalized === "global-not-found.html" ||
    normalized === "global-not-found/index.html" ||
    normalized.endsWith("/404.html") ||
    normalized.endsWith("/404/index.html") ||
    normalized.endsWith("/_not-found.html") ||
    normalized.endsWith("/_not-found/index.html")
  );
}

function extractLegacySlugFromGearRelPath(
  relPath: string,
  legacySlugs: ReadonlySet<string>,
  categorySegments: ReadonlySet<string>,
): string | null {
  const parts = relPath.split("/");
  const gearIdx = parts.indexOf("gear");
  if (gearIdx === -1) {
    return null;
  }
  const categorySeg = parts[gearIdx + 1];
  const slugSeg = parts[gearIdx + 2];
  if (categorySeg === undefined || slugSeg === undefined) {
    return null;
  }
  if (!categorySegments.has(categorySeg)) {
    return null;
  }
  return legacySlugs.has(slugSeg) ? slugSeg : null;
}

function verifyWorkersDevNoindexHeaders(headersContent: string): boolean {
  const lines = headersContent.split(/\r?\n/);
  let inWorkersDevBlock = false;
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }
    if (!rawLine.startsWith(" ") && !rawLine.startsWith("\t")) {
      inWorkersDevBlock = /\.workers\.dev/i.test(trimmed);
      continue;
    }
    if (inWorkersDevBlock && /^x-robots-tag\s*:\s*.*noindex.*nofollow/i.test(trimmed)) {
      return true;
    }
  }
  return false;
}

function findHeadersWildcardIssues(headersContent: string): HeadersWildcardIssue[] {
  const issues: HeadersWildcardIssue[] = [];
  const lines = headersContent.split(/\r?\n/);
  for (let idx = 0; idx < lines.length; idx += 1) {
    const rawLine = lines[idx] ?? "";
    const trimmed = rawLine.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }
    // Only non-indented lines are Cloudflare _headers URL match patterns
    if (rawLine.startsWith(" ") || rawLine.startsWith("\t")) {
      continue;
    }
    const wildcardCount = (trimmed.match(/\*/g) ?? []).length;
    if (wildcardCount > 1) {
      issues.push({
        line: idx + 1,
        rule: trimmed,
        wildcardCount,
      });
    }
  }
  return issues;
}

async function validateDeclaredWebpAsset(
  assetsRootDir: string,
  kind: DeclaredImageAssetIssue["kind"],
  slug: string,
  src: string,
): Promise<DeclaredImageAssetIssue | null> {
  const cleanSrc = src.split(/[?#]/)[0] ?? src;
  if (!cleanSrc.toLowerCase().endsWith(".webp")) {
    return { kind, slug, src, reason: "NOT_WEBP" };
  }
  const relPath = cleanSrc.replace(/^\/+/, "");
  const fullPath = join(assetsRootDir, relPath);
  if (!existsSync(fullPath)) {
    return { kind, slug, src, reason: "MISSING_FILE" };
  }
  const fileStat = await stat(fullPath);
  if (fileStat.size <= MIN_REAL_WEBP_BYTES) {
    return { kind, slug, src, reason: "TOO_SMALL", sizeBytes: fileStat.size };
  }
  return null;
}

function emptyCategoryCoverage(minRequired: number): CategoryCoverageMetric {
  return {
    activeTotal: 0,
    activeCovered: 0,
    ratio: 0,
    minRequired,
    passed: false,
    missingSlugs: [],
  };
}

function createSkippedRealImageGate(): RealImageGateResult {
  return {
    enforced: false,
    passed: true,
    smartTelescope: { ...emptyCategoryCoverage(SMART_TELESCOPE_MIN_COVERAGE), passed: true },
    ota: { ...emptyCategoryCoverage(CORE_CATEGORY_MIN_COVERAGE), passed: true },
    mount: { ...emptyCategoryCoverage(CORE_CATEGORY_MIN_COVERAGE), passed: true },
    camera: { ...emptyCategoryCoverage(CORE_CATEGORY_MIN_COVERAGE), passed: true },
    coreCombined: { ...emptyCategoryCoverage(CORE_COMBINED_MIN_COVERAGE), passed: true },
    activeBrandsTotal: 0,
    activeBrandsWithMarks: 0,
    minActiveBrandsWithMarks: MIN_ACTIVE_BRANDS_WITH_MARKS,
    brandMarksPassed: true,
    assetIssues: [],
    errors: [],
  };
}

function buildCategoryMetric(
  items: readonly CatalogItem[],
  validImageSlugs: ReadonlySet<string>,
  minRequired: number,
): CategoryCoverageMetric {
  const activeTotal = items.length;
  const missingSlugs: string[] = [];
  let activeCovered = 0;
  for (const item of items) {
    if (validImageSlugs.has(item.slug)) {
      activeCovered += 1;
    } else {
      missingSlugs.push(item.slug);
    }
  }
  const ratio = activeTotal === 0 ? 0 : activeCovered / activeTotal;
  const passed = activeTotal > 0 && (minRequired >= 1 ? activeCovered === activeTotal : ratio >= minRequired);
  return {
    activeTotal,
    activeCovered,
    ratio,
    minRequired,
    passed,
    missingSlugs,
  };
}

function formatPct(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

export async function evaluateRealImageGate(options: {
  readonly assetsRootDir: string;
  readonly items: readonly CatalogItem[];
  readonly brands: readonly Brand[];
  readonly enforced?: boolean;
}): Promise<RealImageGateResult> {
  const enforced = options.enforced ?? true;
  const assetIssues: DeclaredImageAssetIssue[] = [];
  const validItemImageSlugs = new Set<string>();
  const validBrandMarkSlugs = new Set<string>();

  for (const item of options.items) {
    if (item.image === undefined) {
      continue;
    }
    const issue = await validateDeclaredWebpAsset(options.assetsRootDir, "item_image", item.slug, item.image.src);
    if (issue !== null) {
      assetIssues.push(issue);
    } else {
      validItemImageSlugs.add(item.slug);
    }
  }

  for (const brand of options.brands) {
    let brandHasValidMark = false;
    if (brand.logo !== undefined) {
      const issue = await validateDeclaredWebpAsset(options.assetsRootDir, "brand_logo", brand.slug, brand.logo.src);
      if (issue !== null) {
        assetIssues.push(issue);
      } else {
        brandHasValidMark = true;
      }
    }
    if (brand.icon !== undefined) {
      const issue = await validateDeclaredWebpAsset(options.assetsRootDir, "brand_icon", brand.slug, brand.icon.src);
      if (issue !== null) {
        assetIssues.push(issue);
      } else {
        brandHasValidMark = true;
      }
    }
    if (brandHasValidMark) {
      validBrandMarkSlugs.add(brand.slug);
    }
  }

  const activeItems = options.items.filter((item) => item.lifecycleStatus === "active");
  const activeSmart = activeItems.filter((item) => item.category === "smart_telescope");
  const activeOta = activeItems.filter((item) => item.category === "ota");
  const activeMount = activeItems.filter((item) => item.category === "mount");
  const activeCamera = activeItems.filter((item) => item.category === "camera");
  const activeCore = [...activeSmart, ...activeOta, ...activeMount, ...activeCamera];

  const smartTelescope = buildCategoryMetric(activeSmart, validItemImageSlugs, SMART_TELESCOPE_MIN_COVERAGE);
  const ota = buildCategoryMetric(activeOta, validItemImageSlugs, CORE_CATEGORY_MIN_COVERAGE);
  const mount = buildCategoryMetric(activeMount, validItemImageSlugs, CORE_CATEGORY_MIN_COVERAGE);
  const camera = buildCategoryMetric(activeCamera, validItemImageSlugs, CORE_CATEGORY_MIN_COVERAGE);
  const coreCombined = buildCategoryMetric(activeCore, validItemImageSlugs, CORE_COMBINED_MIN_COVERAGE);

  const activeBrands = options.brands.filter((brand) => brand.lifecycleStatus === "active");
  const activeBrandsWithMarks = activeBrands.filter((brand) => validBrandMarkSlugs.has(brand.slug)).length;
  const brandMarksPassed = activeBrandsWithMarks >= MIN_ACTIVE_BRANDS_WITH_MARKS;

  const gateErrors: string[] = [];
  if (!smartTelescope.passed) {
    gateErrors.push(
      `Real image gate: active smart_telescope coverage is ${formatPct(smartTelescope.ratio)} (${String(smartTelescope.activeCovered)}/${String(smartTelescope.activeTotal)}), required 100.0%`,
    );
  }
  if (!ota.passed) {
    gateErrors.push(
      `Real image gate: active ota coverage is ${formatPct(ota.ratio)} (${String(ota.activeCovered)}/${String(ota.activeTotal)}), required >= 85.0%`,
    );
  }
  if (!mount.passed) {
    gateErrors.push(
      `Real image gate: active mount coverage is ${formatPct(mount.ratio)} (${String(mount.activeCovered)}/${String(mount.activeTotal)}), required >= 85.0%`,
    );
  }
  if (!camera.passed) {
    gateErrors.push(
      `Real image gate: active camera coverage is ${formatPct(camera.ratio)} (${String(camera.activeCovered)}/${String(camera.activeTotal)}), required >= 85.0%`,
    );
  }
  if (!coreCombined.passed) {
    gateErrors.push(
      `Real image gate: combined active core equipment coverage is ${formatPct(coreCombined.ratio)} (${String(coreCombined.activeCovered)}/${String(coreCombined.activeTotal)}), required >= 88.0%`,
    );
  }
  if (!brandMarksPassed) {
    gateErrors.push(
      `Real image gate: active brands with logo/icon marks is ${String(activeBrandsWithMarks)}/${String(activeBrands.length)}, required >= ${String(MIN_ACTIVE_BRANDS_WITH_MARKS)}`,
    );
  }
  if (assetIssues.length > 0) {
    gateErrors.push(
      `Real image gate: ${String(assetIssues.length)} declared WebP asset(s) are missing, non-WebP, or <= ${String(MIN_REAL_WEBP_BYTES)} bytes`,
    );
  }

  return {
    enforced,
    passed: enforced ? gateErrors.length === 0 : true,
    smartTelescope,
    ota,
    mount,
    camera,
    coreCombined,
    activeBrandsTotal: activeBrands.length,
    activeBrandsWithMarks,
    minActiveBrandsWithMarks: MIN_ACTIVE_BRANDS_WITH_MARKS,
    brandMarksPassed,
    assetIssues,
    errors: gateErrors,
  };
}

export async function verifyStaticOutput(options: VerifyOutputOptions): Promise<VerifyOutputReport> {
  const outDir = resolve(options.outDir);
  const locales = options.locales ?? SUPPORTED_LOCALES;
  const maxFiles = options.maxFiles ?? MAX_CLOUDFLARE_WORKERS_FILES;
  const maxCatalogCoreBytes = options.maxCatalogCoreBytes ?? MAX_CATALOG_CORE_BYTES;
  const enforceRealImageGate = options.enforceRealImageGate ?? true;
  const errors: string[] = [];

  if (!existsSync(outDir)) {
    return {
      passed: false,
      outDir,
      totalFiles: 0,
      maxFiles,
      htmlFileCount: 0,
      indexableHtmlCount: 0,
      reachableHtmlCount: 0,
      catalogCoreBytes: null,
      maxCatalogCoreBytes,
      headersCheck: { exists: false, hasWorkersDevNoindex: false, wildcardIssues: [] },
      cssTextTokenIssues: [],
      brokenLinks: [],
      missingTrailingSlashLinks: [],
      orphanPages: [],
      duplicateTitles: [],
      duplicateDescriptions: [],
      missingMetaPages: [],
      hreflangIssues: [],
      legacySponsoredIssues: [],
      cleanTools: { passed: false, checkedFiles: [], missingFiles: [], violations: [] },
      realImageGate: createSkippedRealImageGate(),
      errors: [`Static output directory does not exist: ${outDir}`],
    };
  }

  let siteOrigin = options.siteOrigin ?? "https://astrogearwiki.com";
  let catalogCoreBytes: number | null = null;
  let restrictedSponsoredSlugs = new Set<string>(options.bankruptLegacySlugs ?? []);
  let coreBundle: Partial<CatalogCoreBundle> | null = null;

  if (options.catalogCorePath !== undefined && existsSync(options.catalogCorePath)) {
    const coreStat = await stat(options.catalogCorePath);
    catalogCoreBytes = coreStat.size;
    if (catalogCoreBytes >= maxCatalogCoreBytes) {
      errors.push(
        `catalog-core.json size (${String(catalogCoreBytes)} bytes) exceeds ceiling (${String(maxCatalogCoreBytes)} bytes)`,
      );
    }

    coreBundle = JSON.parse(await readFile(options.catalogCorePath, "utf8")) as Partial<CatalogCoreBundle>;
    if (options.siteOrigin === undefined && coreBundle.site?.siteOrigin !== undefined) {
      siteOrigin = coreBundle.site.siteOrigin;
    }
    if (options.bankruptLegacySlugs === undefined && coreBundle.items !== undefined) {
      restrictedSponsoredSlugs = new Set<string>(
        coreBundle.items
          .filter(
            (item) =>
              item.lifecycleStatus === "bankrupt_legacy" ||
              item.lifecycleStatus === "closed_acquired" ||
              item.lifecycleStatus === "discontinued",
          )
          .map((item) => item.slug),
      );
    }
  } else if (options.catalogCorePath !== undefined) {
    errors.push(`catalog-core.json not found at ${options.catalogCorePath}`);
  }

  let realImageGate: RealImageGateResult;
  if (!enforceRealImageGate) {
    realImageGate = createSkippedRealImageGate();
  } else if (coreBundle?.items === undefined || coreBundle.brands === undefined) {
    realImageGate = {
      enforced: true,
      passed: false,
      smartTelescope: emptyCategoryCoverage(SMART_TELESCOPE_MIN_COVERAGE),
      ota: emptyCategoryCoverage(CORE_CATEGORY_MIN_COVERAGE),
      mount: emptyCategoryCoverage(CORE_CATEGORY_MIN_COVERAGE),
      camera: emptyCategoryCoverage(CORE_CATEGORY_MIN_COVERAGE),
      coreCombined: emptyCategoryCoverage(CORE_COMBINED_MIN_COVERAGE),
      activeBrandsTotal: 0,
      activeBrandsWithMarks: 0,
      minActiveBrandsWithMarks: MIN_ACTIVE_BRANDS_WITH_MARKS,
      brandMarksPassed: false,
      assetIssues: [],
      errors: [
        "Real image gate requires catalog-core.json with items and brands arrays to verify product image and brand mark coverage",
      ],
    };
  } else {
    realImageGate = await evaluateRealImageGate({
      assetsRootDir: outDir,
      items: coreBundle.items,
      brands: coreBundle.brands,
      enforced: true,
    });
  }

  const allFiles = await collectAllFiles(outDir);
  const totalFiles = allFiles.length;
  if (totalFiles >= maxFiles) {
    errors.push(
      `Total static output files (${String(totalFiles)}) must stay strictly below ${String(maxFiles)} (Cloudflare Workers free asset cap)`,
    );
  }

  const allRelFiles = new Set<string>(allFiles.map((file) => normalizePosixRelPath(file, outDir)));
  const htmlFiles = allFiles.filter((file) => file.toLowerCase().endsWith(".html"));

  // _headers check (Cloudflare single-wildcard + *.workers.dev noindex)
  const headersPath = join(outDir, "_headers");
  const headersExists = existsSync(headersPath);
  let hasWorkersDevNoindex = false;
  let wildcardIssues: HeadersWildcardIssue[] = [];
  if (!headersExists) {
    errors.push(`Missing _headers file in static output (${headersPath})`);
  } else {
    const headersText = await readFile(headersPath, "utf8");
    wildcardIssues = findHeadersWildcardIssues(headersText);
    if (wildcardIssues.length > 0) {
      const details = wildcardIssues
        .map((issue) => `line ${String(issue.line)} ("${issue.rule}", ${String(issue.wildcardCount)} wildcards)`)
        .join("; ");
      errors.push(`_headers rules must contain at most 1 "*" wildcard per URL pattern: ${details}`);
    }
    hasWorkersDevNoindex = verifyWorkersDevNoindexHeaders(headersText);
    if (!hasWorkersDevNoindex) {
      errors.push("_headers must inject X-Robots-Tag: noindex, nofollow for *.workers.dev");
    }
  }

  // Compiled CSS check: forbid Tailwind v4 text-[var(--text-*)] miscompiled as color:var(--text-*)
  const cssTextTokenIssues: CssTextTokenIssue[] = [];
  const cssChunkFiles = allFiles.filter((file) => {
    const rel = normalizePosixRelPath(file, outDir);
    return rel.startsWith("_next/static/chunks/") && rel.toLowerCase().endsWith(".css");
  });
  const badCssTextVarRegex = /color\s*:\s*var\(--text-[a-z0-9-]+\)/gi;
  for (const cssFile of cssChunkFiles) {
    const cssRel = normalizePosixRelPath(cssFile, outDir);
    const cssText = await readFile(cssFile, "utf8");
    badCssTextVarRegex.lastIndex = 0;
    let cssMatch = badCssTextVarRegex.exec(cssText);
    while (cssMatch !== null) {
      cssTextTokenIssues.push({ file: cssRel, match: cssMatch[0] });
      cssMatch = badCssTextVarRegex.exec(cssText);
    }
  }
  if (cssTextTokenIssues.length > 0) {
    errors.push(
      `Found ${String(cssTextTokenIssues.length)} Tailwind v4 color:var(--text-*) misparsed font-size rule(s) in compiled CSS chunks`,
    );
  }

  // Scan HTML pages: broken links, trailing-slash links, BFS reachability graph, unique title/description, hreflang symmetry, and bankrupt_legacy sponsored check
  const brokenLinks: BrokenLinkIssue[] = [];
  const missingTrailingSlashLinks: MissingTrailingSlashIssue[] = [];
  const hreflangIssues: HreflangIssue[] = [];
  const legacySponsoredIssues: LegacySponsoredIssue[] = [];
  const missingMetaPages: MissingMetaPageIssue[] = [];

  const requiredHreflangs = [...locales.map((locale) => LOCALE_META[locale].hreflang), "x-default"];
  const pageHreflangMap = new Map<string, Map<string, string>>();
  const pageCanonicalMap = new Map<string, string | null>();
  const indexableHtmlSet = new Set<string>();
  const outgoingHtmlLinks = new Map<string, Set<string>>();
  const titleToPages = new Map<string, string[]>();
  const descriptionToPages = new Map<string, string[]>();
  const categorySegments = new Set<string>(Object.values(GEAR_CATEGORY_SEGMENTS));
  const sponsoredRegex = /\brel\s*=\s*["'][^"']*\bsponsored\b[^"']*["']/gi;

  for (const htmlFile of htmlFiles) {
    const relPath = normalizePosixRelPath(htmlFile, outDir);
    if (!isErrorPageRelPath(relPath)) {
      indexableHtmlSet.add(relPath);
    }
  }

  for (const htmlFile of htmlFiles) {
    const relPath = normalizePosixRelPath(htmlFile, outDir);
    const html = await readFile(htmlFile, "utf8");
    const isIndexable = indexableHtmlSet.has(relPath);

    // 1. Internal links: existence, trailing slash, and BFS adjacency graph
    const hrefs = extractAnchorHrefs(html);
    const linkedHtmlTargets = new Set<string>();
    for (const href of hrefs) {
      if (isIgnorableHref(href)) {
        continue;
      }
      if (isMissingTrailingSlashRouteHref(href)) {
        missingTrailingSlashLinks.push({
          sourceFile: relPath,
          href,
        });
      }
      const check = checkInternalTargetExists(href, relPath, allRelFiles);
      if (!check.ok) {
        brokenLinks.push({
          sourceFile: relPath,
          href,
          resolvedCandidate: check.candidate,
        });
      } else if (check.candidate.toLowerCase().endsWith(".html") && indexableHtmlSet.has(check.candidate)) {
        linkedHtmlTargets.add(check.candidate);
      }
    }
    if (isIndexable) {
      outgoingHtmlLinks.set(relPath, linkedHtmlTargets);
    }

    // 2. Collect hreflang, canonical, title & meta description for non-error indexable pages
    if (isIndexable) {
      const alternates = extractHreflangLinks(html);
      pageHreflangMap.set(relPath, alternates);
      pageCanonicalMap.set(relPath, extractCanonicalHref(html));

      for (const expectedLang of requiredHreflangs) {
        if (!alternates.has(expectedLang)) {
          hreflangIssues.push({
            sourceFile: relPath,
            code: "MISSING_HREFLANG",
            detail: `Missing <link rel="alternate" hreflang="${expectedLang}">`,
          });
        }
      }

      const pageTitle = extractPageTitle(html);
      const pageDescription = extractMetaDescription(html);
      const missingTitle = pageTitle === null || pageTitle === "";
      const missingDescription = pageDescription === null || pageDescription === "";
      if (missingTitle || missingDescription) {
        missingMetaPages.push({
          sourceFile: relPath,
          missingTitle,
          missingDescription,
        });
      }
      if (!missingTitle) {
        const pages = titleToPages.get(pageTitle);
        if (pages !== undefined) {
          pages.push(relPath);
        } else {
          titleToPages.set(pageTitle, [relPath]);
        }
      }
      if (!missingDescription) {
        const pages = descriptionToPages.get(pageDescription);
        if (pages !== undefined) {
          pages.push(relPath);
        } else {
          descriptionToPages.set(pageDescription, [relPath]);
        }
      }
    }

    // 3. Bankrupt/closed/discontinued zero rel="sponsored" check
    const legacySlug = extractLegacySlugFromGearRelPath(relPath, restrictedSponsoredSlugs, categorySegments);
    if (legacySlug !== null) {
      sponsoredRegex.lastIndex = 0;
      let match = sponsoredRegex.exec(html);
      while (match !== null) {
        legacySponsoredIssues.push({
          sourceFile: relPath,
          slug: legacySlug,
          match: match[0],
        });
        match = sponsoredRegex.exec(html);
      }
    }
  }

  // Static <a href> BFS reachability from / (index.html)
  const reachableHtmlSet = new Set<string>();
  if (indexableHtmlSet.has("index.html")) {
    const queue: string[] = ["index.html"];
    reachableHtmlSet.add("index.html");
    let headIdx = 0;
    while (headIdx < queue.length) {
      const current = queue[headIdx];
      headIdx += 1;
      if (current === undefined) {
        continue;
      }
      const neighbors = outgoingHtmlLinks.get(current);
      if (neighbors === undefined) {
        continue;
      }
      for (const next of neighbors) {
        if (!reachableHtmlSet.has(next)) {
          reachableHtmlSet.add(next);
          queue.push(next);
        }
      }
    }
  }
  const orphanPages = Array.from(indexableHtmlSet)
    .filter((relPath) => !reachableHtmlSet.has(relPath))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  // Global uniqueness of <title> and <meta name="description"> across all indexable pages
  missingMetaPages.sort((a, b) => (a.sourceFile < b.sourceFile ? -1 : a.sourceFile > b.sourceFile ? 1 : 0));
  const duplicateTitles: DuplicateMetaIssue[] = Array.from(titleToPages.entries())
    .filter(([, pages]) => pages.length > 1)
    .map(([value, pages]) => ({
      value,
      pages: [...pages].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    }))
    .sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));

  const duplicateDescriptions: DuplicateMetaIssue[] = Array.from(descriptionToPages.entries())
    .filter(([, pages]) => pages.length > 1)
    .map(([value, pages]) => ({
      value,
      pages: [...pages].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    }))
    .sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));

  // Bidirectional hreflang symmetry verification
  const cleanOrigin = siteOrigin.replace(/\/+$/, "");
  for (const [sourceRelPath, alternates] of pageHreflangMap.entries()) {
    const sourceRoute =
      sourceRelPath === "index.html"
        ? "/"
        : sourceRelPath.endsWith("/index.html")
          ? `/${sourceRelPath.slice(0, -"/index.html".length)}/`
          : `/${sourceRelPath}`;
    const sourceExpectedUrl = pageCanonicalMap.get(sourceRelPath) ?? `${cleanOrigin}${sourceRoute}`;

    for (const [hreflang, targetHref] of alternates.entries()) {
      const targetRelPath = resolveRouteUrlToHtmlRelPath(targetHref, siteOrigin);
      if (targetRelPath === null) {
        continue;
      }
      const targetAlternates = pageHreflangMap.get(targetRelPath);
      if (targetAlternates === undefined) {
        hreflangIssues.push({
          sourceFile: sourceRelPath,
          code: "TARGET_FILE_NOT_FOUND",
          detail: `hreflang="${hreflang}" points to "${targetHref}" (expected "${targetRelPath}") which was not found in output`,
        });
        continue;
      }
      const targetPointsBack = Array.from(targetAlternates.values()).some((href) => href === sourceExpectedUrl);
      if (!targetPointsBack) {
        hreflangIssues.push({
          sourceFile: sourceRelPath,
          code: "NON_RECIPROCAL_HREFLANG",
          detail: `Target "${targetRelPath}" (from hreflang="${hreflang}") does not link back to "${sourceExpectedUrl}"`,
        });
      }
    }
  }

  // Clean tools hard gate
  const cleanTools = await verifyCleanTools({
    outDir,
    locales,
    requireAllToolPages: options.requireAllToolPages ?? true,
  });

  if (brokenLinks.length > 0) {
    errors.push(`Found ${String(brokenLinks.length)} broken internal link(s)`);
  }
  if (missingTrailingSlashLinks.length > 0) {
    const sample = missingTrailingSlashLinks
      .slice(0, 15)
      .map((item) => `${item.sourceFile} -> ${item.href}`)
      .join("; ");
    const suffix =
      missingTrailingSlashLinks.length > 15 ? ` ... (+${String(missingTrailingSlashLinks.length - 15)} more)` : "";
    errors.push(
      `Trailing slash gate: found ${String(missingTrailingSlashLinks.length)} internal <a href> link(s) missing trailing slash: ${sample}${suffix}`,
    );
  }
  if (orphanPages.length > 0) {
    const sample = orphanPages.slice(0, 15).join(", ");
    const suffix = orphanPages.length > 15 ? ` ... (+${String(orphanPages.length - 15)} more)` : "";
    errors.push(
      `Static reachability gate: ${String(orphanPages.length)} orphan HTML page(s) unreachable via static <a href> BFS from /: ${sample}${suffix}`,
    );
  }
  if (missingMetaPages.length > 0) {
    const sample = missingMetaPages
      .slice(0, 15)
      .map((item) => {
        const missing: string[] = [];
        if (item.missingTitle) missing.push("title");
        if (item.missingDescription) missing.push("description");
        return `${item.sourceFile} (${missing.join(" & ")})`;
      })
      .join("; ");
    const suffix = missingMetaPages.length > 15 ? ` ... (+${String(missingMetaPages.length - 15)} more)` : "";
    errors.push(
      `Unique metadata gate: ${String(missingMetaPages.length)} indexable page(s) missing or blank <title>/<meta name="description">: ${sample}${suffix}`,
    );
  }
  if (duplicateTitles.length > 0) {
    const sample = duplicateTitles
      .slice(0, 15)
      .map((item) => `"${item.value}" (${String(item.pages.length)} pages: ${item.pages.slice(0, 3).join(", ")})`)
      .join("; ");
    const suffix = duplicateTitles.length > 15 ? ` ... (+${String(duplicateTitles.length - 15)} more)` : "";
    errors.push(
      `Unique metadata gate: found ${String(duplicateTitles.length)} duplicate <title> value(s) across indexable pages: ${sample}${suffix}`,
    );
  }
  if (duplicateDescriptions.length > 0) {
    const sample = duplicateDescriptions
      .slice(0, 15)
      .map((item) => {
        const preview = item.value.length > 80 ? `${item.value.slice(0, 80)}...` : item.value;
        return `"${preview}" (${String(item.pages.length)} pages: ${item.pages.slice(0, 3).join(", ")})`;
      })
      .join("; ");
    const suffix = duplicateDescriptions.length > 15 ? ` ... (+${String(duplicateDescriptions.length - 15)} more)` : "";
    errors.push(
      `Unique metadata gate: found ${String(duplicateDescriptions.length)} duplicate <meta name="description"> value(s) across indexable pages: ${sample}${suffix}`,
    );
  }
  if (hreflangIssues.length > 0) {
    errors.push(`Found ${String(hreflangIssues.length)} hreflang completeness/symmetry issue(s)`);
  }
  if (legacySponsoredIssues.length > 0) {
    errors.push(
      `Found ${String(legacySponsoredIssues.length)} sponsored link(s) on bankrupt_legacy/closed_acquired/discontinued gear pages`,
    );
  }
  if (!cleanTools.passed) {
    errors.push(
      `Clean tools gate failed (missing=${String(cleanTools.missingFiles.length)}, violations=${String(cleanTools.violations.length)})`,
    );
  }
  if (realImageGate.enforced && !realImageGate.passed) {
    errors.push(...realImageGate.errors);
  }

  return {
    passed: errors.length === 0,
    outDir,
    totalFiles,
    maxFiles,
    htmlFileCount: htmlFiles.length,
    indexableHtmlCount: indexableHtmlSet.size,
    reachableHtmlCount: reachableHtmlSet.size,
    catalogCoreBytes,
    maxCatalogCoreBytes,
    headersCheck: {
      exists: headersExists,
      hasWorkersDevNoindex,
      wildcardIssues,
    },
    cssTextTokenIssues,
    brokenLinks,
    missingTrailingSlashLinks,
    orphanPages,
    duplicateTitles,
    duplicateDescriptions,
    missingMetaPages,
    hreflangIssues,
    legacySponsoredIssues,
    cleanTools,
    realImageGate,
    errors,
  };
}
