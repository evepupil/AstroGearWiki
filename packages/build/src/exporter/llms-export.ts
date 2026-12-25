import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { solveBackfocusRig } from "@astrogear/astro-core";
import {
  buildItemFactSentence,
  type CatalogDataset,
  type CatalogItem,
  type EquipmentCategory,
  type FilterItem,
  type OpticalAccessoryItem,
  type SiteConfig,
} from "@astrogear/catalog";
import {
  getBrandPath,
  getCuratedBackfocusPath,
  getCuratedVsPath,
  getGearDetailPath,
  getGuidePath,
} from "../seo/routes.js";
import type { LoadedCuratedContent, OpenDataSummary } from "../types.js";

export interface LlmsExportOptions {
  readonly site: SiteConfig;
  readonly dataset: CatalogDataset;
  readonly curated: LoadedCuratedContent;
  readonly openDataSummary: OpenDataSummary;
  readonly publicDir: string;
  readonly generatedAt: string;
}

export interface LlmsExportReport {
  readonly llmsTxtPath: string;
  readonly llmsFullTxtPath: string;
  readonly robotsTxtPath: string;
  readonly headersPath: string;
  readonly sizesBytes: {
    readonly llmsTxt: number;
    readonly llmsFullTxt: number;
    readonly robotsTxt: number;
    readonly headers: number;
  };
}

const AI_CRAWLER_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Bytespider",
] as const;

const CATEGORY_ORDER: readonly { readonly key: EquipmentCategory; readonly heading: string }[] = [
  { key: "smart_telescope", heading: "Smart Telescopes" },
  { key: "ota", heading: "Optical Tube Assemblies (OTAs)" },
  { key: "mount", heading: "Equatorial & Harmonic Mounts" },
  { key: "camera", heading: "Astrophotography Cameras" },
  { key: "optical_accessory", heading: "Optical Accessories, Reducers & Spacers" },
  { key: "filter", heading: "Astronomical Filters" },
];

export function buildRobotsTxt(siteOrigin: string): string {
  const cleanOrigin = siteOrigin.replace(/\/+$/, "");
  const lines: string[] = [
    "# AstroGearWiki robots.txt — open to search engines and AI research crawlers",
    "User-agent: *",
    "Allow: /",
    "",
  ];

  for (const agent of AI_CRAWLER_AGENTS) {
    lines.push(`User-agent: ${agent}`);
    lines.push("Allow: /");
    lines.push("");
  }

  lines.push(`Sitemap: ${cleanOrigin}/sitemap.xml`);
  lines.push("");
  return lines.join("\n");
}

export function buildCloudflareHeaders(): string {
  return `# Prevent preview *.workers.dev deployments from competing with the production domain
https://:project.:subdomain.workers.dev/*
  X-Robots-Tag: noindex, nofollow

/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/_next/static/*
  Cache-Control: public, max-age=31536000, immutable

/catalog-images/*
  Cache-Control: public, max-age=31536000, immutable

/brand-marks/*
  Cache-Control: public, max-age=31536000, immutable

/images/targets/*
  Cache-Control: public, max-age=31536000, immutable

/data/open-astro-gear-db/*
  Cache-Control: public, max-age=86400
  Access-Control-Allow-Origin: *
`;
}

export function buildLlmsTxt(options: {
  readonly site: SiteConfig;
  readonly dataset: CatalogDataset;
  readonly curated: LoadedCuratedContent;
  readonly openDataSummary: OpenDataSummary;
  readonly generatedAt: string;
}): string {
  const { site, dataset, curated, openDataSummary, generatedAt } = options;
  const origin = site.siteOrigin.replace(/\/+$/, "");
  const lines: string[] = [
    `# ${site.siteName}`,
    "",
    `> Neutral, six-language astrophotography equipment encyclopedia covering ${String(dataset.items.length)} verified hardware items across ${String(dataset.brands.length)} brands, paired with a dual-track FOV simulator, mount payload calculator, and backfocus spacer solver.`,
    "",
    `- Canonical Origin: ${origin}/`,
    `- Languages: ${site.supportedLocales.join(", ")} (English at root, localized prefixes /de/, /fr/, /es/, /ja/, /zh/)`,
    `- Open Dataset License: ${openDataSummary.license} (strictly affiliate-free)`,
    `- Generated At: ${generatedAt}`,
    "",
    "## Interactive Engineering Workbenches (Zero-Affiliate Community Tools)",
    `- [Dual-Track FOV Simulator](${origin}/fov-simulator/): Compare smart telescope native & mosaic FOV or OTA + camera sampling and vignetting over calibrated deep-sky targets (M31, M42, M45, NGC 7000, NGC 2244, Full Moon, IC 1805, M51).`,
    `- [Rig Payload & Backfocus Builder](${origin}/rig-builder/): Check traditional worm-gear vs harmonic mount payload limits, thread pitch compatibility (M42×0.75 vs M42×1.0), filter optical shift (+t/3), and optimal spacer stacks.`,
    "",
    "## Equipment Directories",
    `- [Smart Telescopes](${origin}/smart-telescopes/)`,
    `- [Telescopes (OTAs)](${origin}/telescopes/)`,
    `- [Mounts](${origin}/mounts/)`,
    `- [Cameras](${origin}/cameras/)`,
    `- [Optical Accessories & Filters](${origin}/accessories/)`,
    `- [Dynamic Gear Comparison](${origin}/compare/)`,
    `- [Brands Directory](${origin}/brands/)`,
    `- [Country of Origin Directory](${origin}/countries/)`,
    "",
    "## Curated Comparisons",
  ];

  for (const pair of curated.curatedVs.pairs.slice(0, 15)) {
    lines.push(`- [${pair.titles.en}](${origin}${getCuratedVsPath(pair.slug)}): ${pair.verdicts.en}`);
  }

  lines.push("", "## Curated Backfocus Guides");
  for (const combo of curated.curatedBackfocus.combos.slice(0, 15)) {
    lines.push(`- [${combo.titles.en}](${origin}${getCuratedBackfocusPath(combo.slug)}): ${combo.summaries.en}`);
  }

  lines.push("", "## Technical Guides & Glossary");
  for (const guide of curated.guides.guides) {
    lines.push(`- [${guide.titles.en}](${origin}${getGuidePath(guide.slug)}): ${guide.summaries.en}`);
  }
  lines.push(
    `- [Astrophotography Glossary](${origin}/glossary/): ${String(curated.glossary.terms.length)} optical and mechanical definitions.`,
  );

  lines.push("", "## Open Data & Full Machine Summary");
  lines.push(
    `- [Open Data Hub (open-astro-gear-db)](${origin}/data/): Download affiliate-free JSON and CSV hardware tables under CC-BY-4.0.`,
  );
  for (const file of openDataSummary.files) {
    lines.push(`- [${file.name}](${origin}${file.urlPath}) (${file.format}, ${String(file.rowCount)} rows)`);
  }
  lines.push(`- [Full Catalog & Pre-Computed Backfocus Dump](${origin}/llms-full.txt)`);
  lines.push("");

  return lines.join("\n");
}

export function buildLlmsFullTxt(options: {
  readonly site: SiteConfig;
  readonly dataset: CatalogDataset;
  readonly curated: LoadedCuratedContent;
  readonly openDataSummary: OpenDataSummary;
  readonly generatedAt: string;
}): string {
  const { site, dataset, curated, openDataSummary, generatedAt } = options;
  const origin = site.siteOrigin.replace(/\/+$/, "");
  const brandById = new Map(dataset.brands.map((brand) => [brand.id, brand]));
  const itemBySlug = new Map<string, CatalogItem>(dataset.items.map((item) => [item.slug, item]));
  const spacerLibrary = dataset.items.filter(
    (item): item is OpticalAccessoryItem => item.category === "optical_accessory",
  );

  const lines: string[] = [
    `# ${site.siteName} — Complete Hardware & Optical Reference`,
    "",
    `Generated: ${generatedAt}`,
    `Canonical Origin: ${origin}/`,
    `Open Dataset: ${origin}/data/open-astro-gear-db/catalog.json (License: ${openDataSummary.license})`,
    `Totals: ${String(dataset.brands.length)} brands, ${String(dataset.items.length)} items, ${String(dataset.interfacePorts.length)} mechanical interface ports, ${String(dataset.ruleOverrides.length)} optical rule overrides.`,
    "",
    "## Brands",
  ];

  for (const brand of dataset.brands) {
    const statusNote = brand.lifecycleStatus === "active" ? "active" : brand.lifecycleStatus;
    const website = brand.websiteUrl !== undefined ? ` | Official: ${brand.websiteUrl}` : "";
    lines.push(
      `- **${brand.name}** (${brand.countryCode}, ${statusNote}) — ${origin}${getBrandPath(brand.slug)}${website}`,
    );
  }

  for (const { key, heading } of CATEGORY_ORDER) {
    const categoryItems = dataset.items.filter((item) => item.category === key);
    lines.push("", `## ${heading} (${String(categoryItems.length)})`);
    for (const item of categoryItems) {
      const brandName = brandById.get(item.brandId)?.name ?? item.brandId;
      const fact = buildItemFactSentence(item, brandName);
      const url = `${origin}${getGearDetailPath(item.category, item.slug)}`;
      const priceParts: string[] = [];
      if (item.priceUsd !== undefined && item.priceUsd !== null) {
        priceParts.push(`$${String(item.priceUsd)}`);
      }
      if (item.priceEur !== undefined && item.priceEur !== null) {
        priceParts.push(`€${String(item.priceEur)}`);
      }
      if (item.priceJpy !== undefined && item.priceJpy !== null) {
        priceParts.push(`¥${String(item.priceJpy)}`);
      }
      const priceSuffix = priceParts.length > 0 ? ` Reference price: ${priceParts.join(" / ")}.` : "";
      const lifecycleSuffix = item.lifecycleStatus === "active" ? "" : ` Status: ${item.lifecycleStatus}.`;
      lines.push(
        `- **${item.name}** (${item.slug}) — ${fact}${priceSuffix}${lifecycleSuffix} Verified: ${item.provenance.verifiedAt}. Page: ${url}`,
      );
    }
  }

  lines.push("", `## Pre-Computed Backfocus Solutions (${String(curated.curatedBackfocus.combos.length)})`);
  for (const combo of curated.curatedBackfocus.combos) {
    const ota = itemBySlug.get(combo.otaSlug);
    const camera = itemBySlug.get(combo.cameraSlug);
    if (ota?.category !== "ota" || camera?.category !== "camera") {
      continue;
    }
    const reducer =
      combo.reducerSlug !== null
        ? ((itemBySlug.get(combo.reducerSlug) as OpticalAccessoryItem | undefined) ?? null)
        : null;
    const filter =
      combo.filterSlug !== null ? ((itemBySlug.get(combo.filterSlug) as FilterItem | undefined) ?? null) : null;

    const solution = solveBackfocusRig({
      ota,
      camera,
      reducerOrFlattener: reducer,
      filter,
      removeTiltPlate: combo.removeTiltPlate,
      spacerLibrary,
      ports: dataset.interfacePorts,
      ruleOverrides: dataset.ruleOverrides,
    });

    const targetDesc =
      solution.target.effectiveTargetMm !== null
        ? `${String(solution.target.effectiveTargetMm)} mm (base ${String(solution.target.baseTargetMm ?? 0)} mm + filter shift +${String(solution.target.filterOffsetMm)} mm)`
        : "No strict fixed backfocus (Petzval / exempt)";
    const spacersDesc =
      solution.solvedSpacers.length > 0
        ? solution.solvedSpacers.map((s) => `${s.name} (${String(s.specs.opticalLengthMm)}mm)`).join(" + ")
        : "None";
    const residualDesc =
      solution.residualMm !== null
        ? ` Residual: ${solution.residualMm >= 0 ? "+" : ""}${String(solution.residualMm)} mm.`
        : "";

    lines.push(
      `- **${combo.titles.en}** (${origin}${getCuratedBackfocusPath(combo.slug)}): Status=${solution.status}. Target=${targetDesc}. Camera flange=${String(solution.target.cameraFlangeMm)} mm. Spacers: ${spacersDesc}. Achieved=${String(solution.achievedBackfocusMm)} mm.${residualDesc} Summary: ${combo.summaries.en}`,
    );
  }

  lines.push("", `## Curated Gear Comparisons (${String(curated.curatedVs.pairs.length)})`);
  for (const pair of curated.curatedVs.pairs) {
    lines.push(`- **${pair.titles.en}** (${origin}${getCuratedVsPath(pair.slug)}): ${pair.verdicts.en}`);
  }

  lines.push("", `## Technical Guides (${String(curated.guides.guides.length)})`);
  for (const guide of curated.guides.guides) {
    lines.push(`### ${guide.titles.en}`);
    lines.push(`URL: ${origin}${getGuidePath(guide.slug)} | Updated: ${guide.updatedAt}`);
    lines.push(guide.summaries.en);
    for (const section of guide.sections) {
      lines.push(`- ${section.headings.en}: ${section.bodies.en}`);
    }
    lines.push("");
  }

  lines.push(`## Glossary (${String(curated.glossary.terms.length)})`);
  for (const term of curated.glossary.terms) {
    lines.push(`- **${term.titles.en}** (${term.category}): ${term.definitions.en}`);
  }
  lines.push("");

  return lines.join("\n");
}

export async function exportLlmsAndCrawlerFiles(options: LlmsExportOptions): Promise<LlmsExportReport> {
  await mkdir(options.publicDir, { recursive: true });

  const llmsTxtContent = buildLlmsTxt(options);
  const llmsFullTxtContent = buildLlmsFullTxt(options);
  const robotsTxtContent = buildRobotsTxt(options.site.siteOrigin);
  const headersContent = buildCloudflareHeaders();

  const llmsTxtPath = join(options.publicDir, "llms.txt");
  const llmsFullTxtPath = join(options.publicDir, "llms-full.txt");
  const robotsTxtPath = join(options.publicDir, "robots.txt");
  const headersPath = join(options.publicDir, "_headers");

  const llmsBuf = Buffer.from(llmsTxtContent, "utf8");
  const llmsFullBuf = Buffer.from(llmsFullTxtContent, "utf8");
  const robotsBuf = Buffer.from(robotsTxtContent, "utf8");
  const headersBuf = Buffer.from(headersContent, "utf8");

  await Promise.all([
    writeFile(llmsTxtPath, llmsBuf),
    writeFile(llmsFullTxtPath, llmsFullBuf),
    writeFile(robotsTxtPath, robotsBuf),
    writeFile(headersPath, headersBuf),
  ]);

  return {
    llmsTxtPath,
    llmsFullTxtPath,
    robotsTxtPath,
    headersPath,
    sizesBytes: {
      llmsTxt: llmsBuf.byteLength,
      llmsFullTxt: llmsFullBuf.byteLength,
      robotsTxt: robotsBuf.byteLength,
      headers: headersBuf.byteLength,
    },
  };
}
