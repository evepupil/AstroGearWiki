import { relative, resolve } from "node:path";
import { runCatalogExport } from "@astrogear/build";
import { CONTENT_DIR, DEFAULT_DB_PATH, WORKSPACE_ROOT } from "../lib/inbox-loader.js";

function readFlagValue(args: readonly string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) {
    return undefined;
  }
  return args[idx + 1];
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export async function runExportCommand(args: readonly string[] = []): Promise<number> {
  const dbPath = readFlagValue(args, "--db") ?? DEFAULT_DB_PATH;
  const contentDir = readFlagValue(args, "--content") ?? CONTENT_DIR;
  const generatedDir =
    readFlagValue(args, "--generated") ?? resolve(WORKSPACE_ROOT, "apps", "site", "src", "generated");
  const publicDir = readFlagValue(args, "--public") ?? resolve(WORKSPACE_ROOT, "apps", "site", "public");
  const skipTargetImages = args.includes("--skip-images");

  try {
    const report = await runCatalogExport({
      workspaceRoot: WORKSPACE_ROOT,
      dbPath,
      contentDir,
      generatedDir,
      publicDir,
      skipTargetImages,
    });

    const budgetPct = ((report.catalogCoreBytes / report.catalogCoreLimitBytes) * 100).toFixed(1);
    console.log(`[export] Exported AstroGearWiki static bundle (${report.generatedAt})`);
    console.log(
      `  catalog-core.json : ${relative(WORKSPACE_ROOT, report.catalogCorePath)} (${formatKb(report.catalogCoreBytes)} / ${formatKb(report.catalogCoreLimitBytes)}, ${budgetPct}%)`,
    );
    console.log(
      `  Catalog counts    : brands=${String(report.counts.brands)}, items=${String(report.counts.items)}, ports=${String(report.counts.interfacePorts)}, overrides=${String(report.counts.ruleOverrides)}`,
    );
    console.log(
      `  Editorial counts  : vs=${String(report.counts.curatedVs)}, backfocus=${String(report.counts.curatedBackfocus)}, glossary=${String(report.counts.glossary)}, guides=${String(report.counts.guides)}`,
    );
    console.log(
      `  Locale bundles    : ${String(report.i18nFiles.length)} i18n-<locale>.json + ${String(report.editorialFiles.length)} editorial-<locale>.json`,
    );
    console.log(
      `  Open Data         : ${String(report.openData.summary.files.length)} files in ${relative(WORKSPACE_ROOT, report.openData.outputDir)} (${report.openData.summary.license})`,
    );
    if (report.productImages !== null) {
      console.log(
        `  Product WebP imgs : ${String(report.productImages.exportedCount)} exported, ${String(report.productImages.removedOrphanCount)} orphan removed (${formatKb(report.productImages.totalBytes)}) in ${relative(WORKSPACE_ROOT, report.productImages.outputDir)}`,
      );
    }
    if (report.brandMarks !== null) {
      console.log(
        `  Brand marks WebP  : ${String(report.brandMarks.exportedCount)} files across ${String(report.brandMarks.brandsWithMarks)} brands, ${String(report.brandMarks.removedOrphanCount)} orphan removed (${formatKb(report.brandMarks.totalBytes)}) in ${relative(WORKSPACE_ROOT, report.brandMarks.outputDir)}`,
      );
    }
    if (report.targetImages !== null) {
      console.log(
        `  Target WebP imgs  : ${String(report.targetImages.files.length)} files (real=${String(report.targetImages.realCount)}, synthetic=${String(report.targetImages.syntheticCount)}, ${formatKb(report.targetImages.totalBytes)}) in ${relative(WORKSPACE_ROOT, report.targetImages.outputDir)}`,
      );
    }
    const cov = report.imageCoverage;
    console.log(
      `  Image coverage    : smart=${(cov.smartTelescope.ratio * 100).toFixed(1)}% (${String(cov.smartTelescope.activeCovered)}/${String(cov.smartTelescope.activeTotal)}), ota=${(cov.ota.ratio * 100).toFixed(1)}%, mount=${(cov.mount.ratio * 100).toFixed(1)}%, camera=${(cov.camera.ratio * 100).toFixed(1)}%, core=${(cov.coreCombined.ratio * 100).toFixed(1)}%, brands=${String(cov.activeBrandsWithMarks)}/${String(cov.activeBrandsTotal)}`,
    );
    console.log(
      `  GEO & Crawlers    : llms.txt (${formatKb(report.llms.sizesBytes.llmsTxt)}), llms-full.txt (${formatKb(report.llms.sizesBytes.llmsFullTxt)}), robots.txt, _headers`,
    );
    console.log(
      `  Sitemaps          : sitemap.xml + ${String(report.sitemaps.shards.length)} shards (${String(report.sitemaps.totalLogicalRoutes)} logical routes -> ${String(report.sitemaps.totalUrlEntries)} localized URLs)`,
    );
    return 0;
  } catch (error) {
    console.error(`[export] Failed: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}
