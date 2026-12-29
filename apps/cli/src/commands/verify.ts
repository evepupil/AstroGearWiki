import { relative, resolve } from "node:path";
import { verifyStaticOutput } from "@astrogear/build";
import { WORKSPACE_ROOT } from "../lib/inbox-loader.js";

function readFlagValue(args: readonly string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) {
    return undefined;
  }
  return args[idx + 1];
}

export async function runVerifyCommand(args: readonly string[] = []): Promise<number> {
  const outDir = resolve(readFlagValue(args, "--out") ?? resolve(WORKSPACE_ROOT, "apps", "site", "out"));
  const catalogCorePath = resolve(
    readFlagValue(args, "--catalog-core") ??
      resolve(WORKSPACE_ROOT, "apps", "site", "src", "generated", "catalog-core.json"),
  );
  const siteOrigin = readFlagValue(args, "--origin");
  const allowMissingTools = args.includes("--allow-missing-tools");

  const report = await verifyStaticOutput({
    outDir,
    catalogCorePath,
    ...(siteOrigin !== undefined ? { siteOrigin } : {}),
    requireAllToolPages: !allowMissingTools,
  });

  console.log(`[verify] Static release gate for ${relative(WORKSPACE_ROOT, report.outDir) || report.outDir}`);
  console.log(
    `  Files             : ${String(report.totalFiles)} / ${String(report.maxFiles)} (HTML: ${String(report.htmlFileCount)})`,
  );
  if (report.catalogCoreBytes !== null) {
    console.log(
      `  catalog-core.json : ${(report.catalogCoreBytes / 1024).toFixed(1)} KB / ${(report.maxCatalogCoreBytes / 1024).toFixed(1)} KB`,
    );
  }
  console.log(
    `  _headers noindex  : exists=${String(report.headersCheck.exists)}, workers.dev_noindex=${String(report.headersCheck.hasWorkersDevNoindex)}`,
  );
  console.log(`  Broken links      : ${String(report.brokenLinks.length)}`);
  console.log(`  Trailing slash    : ${String(report.missingTrailingSlashLinks.length)} missing`);
  console.log(
    `  Reachability BFS  : ${String(report.reachableHtmlCount)} / ${String(report.indexableHtmlCount)} reachable (${String(report.orphanPages.length)} orphan)`,
  );
  console.log(
    `  Unique metadata   : missing=${String(report.missingMetaPages.length)}, dup_title=${String(report.duplicateTitles.length)}, dup_desc=${String(report.duplicateDescriptions.length)}`,
  );
  console.log(`  Hreflang issues   : ${String(report.hreflangIssues.length)}`);
  console.log(`  Legacy sponsored  : ${String(report.legacySponsoredIssues.length)}`);
  console.log(
    `  Clean tools gate  : passed=${String(report.cleanTools.passed)} (checked=${String(report.cleanTools.checkedFiles.length)}, missing=${String(report.cleanTools.missingFiles.length)}, violations=${String(report.cleanTools.violations.length)})`,
  );
  const rig = report.realImageGate;
  console.log(
    `  Real image gate   : passed=${String(rig.passed)} (smart=${(rig.smartTelescope.ratio * 100).toFixed(1)}%, ota=${(rig.ota.ratio * 100).toFixed(1)}%, mount=${(rig.mount.ratio * 100).toFixed(1)}%, camera=${(rig.camera.ratio * 100).toFixed(1)}%, core=${(rig.coreCombined.ratio * 100).toFixed(1)}%, brands=${String(rig.activeBrandsWithMarks)}/${String(rig.activeBrandsTotal)}, asset_issues=${String(rig.assetIssues.length)})`,
  );

  for (const broken of report.brokenLinks.slice(0, 15)) {
    console.error(`  [dead-link] ${broken.sourceFile} -> ${broken.href} (missing ${broken.resolvedCandidate})`);
  }
  for (const missingSlash of report.missingTrailingSlashLinks.slice(0, 15)) {
    console.error(`  [trailing-slash] ${missingSlash.sourceFile} -> ${missingSlash.href}`);
  }
  for (const orphan of report.orphanPages.slice(0, 15)) {
    console.error(`  [orphan-page] ${orphan} (unreachable from / via static <a href> BFS)`);
  }
  for (const missingMeta of report.missingMetaPages.slice(0, 15)) {
    const missingFields = [
      ...(missingMeta.missingTitle ? ["<title>"] : []),
      ...(missingMeta.missingDescription ? ['<meta name="description">'] : []),
    ].join(", ");
    console.error(`  [missing-meta] ${missingMeta.sourceFile}: missing ${missingFields}`);
  }
  for (const dupTitle of report.duplicateTitles.slice(0, 15)) {
    console.error(
      `  [duplicate-title] "${dupTitle.value}" (${String(dupTitle.pages.length)} pages: ${dupTitle.pages.slice(0, 5).join(", ")})`,
    );
  }
  for (const dupDesc of report.duplicateDescriptions.slice(0, 15)) {
    console.error(
      `  [duplicate-description] "${dupDesc.value}" (${String(dupDesc.pages.length)} pages: ${dupDesc.pages.slice(0, 5).join(", ")})`,
    );
  }
  for (const hreflangIssue of report.hreflangIssues.slice(0, 15)) {
    console.error(`  [hreflang:${hreflangIssue.code}] ${hreflangIssue.sourceFile}: ${hreflangIssue.detail}`);
  }
  for (const legacy of report.legacySponsoredIssues.slice(0, 15)) {
    console.error(`  [legacy-sponsored] ${legacy.sourceFile} (${legacy.slug}): ${legacy.match}`);
  }
  for (const violation of report.cleanTools.violations.slice(0, 15)) {
    console.error(
      `  [clean-tools:${violation.rule}] ${violation.relativePath}:${String(violation.line)}:${String(violation.column)} matched "${violation.match}"`,
    );
  }
  for (const missing of report.cleanTools.missingFiles.slice(0, 12)) {
    console.error(`  [clean-tools:missing] ${missing}`);
  }
  for (const assetIssue of report.realImageGate.assetIssues.slice(0, 15)) {
    console.error(
      `  [real-image:${assetIssue.reason}] ${assetIssue.kind} ${assetIssue.slug} -> ${assetIssue.src}${assetIssue.sizeBytes !== undefined ? ` (${String(assetIssue.sizeBytes)} bytes)` : ""}`,
    );
  }

  if (!report.passed) {
    console.error(`[verify] FAILED (${String(report.errors.length)} gate error(s)):`);
    for (const err of report.errors) {
      console.error(`  - ${err}`);
    }
    return 1;
  }

  console.log("[verify] PASSED all release gates.");
  return 0;
}
