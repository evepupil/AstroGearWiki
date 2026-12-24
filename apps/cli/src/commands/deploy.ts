import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import {
  collectUrlsFromSitemaps,
  deployToCloudflareWorkers,
  renderWranglerJsonc,
  submitIndexNow,
  verifyStaticOutput,
  writeWranglerConfig,
} from "@astrogear/build";
import { SiteConfigSchema } from "@astrogear/catalog";
import { CONTENT_DIR, WORKSPACE_ROOT } from "../lib/inbox-loader.js";

function readFlagValue(args: readonly string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) {
    return undefined;
  }
  return args[idx + 1];
}

export async function runDeployCommand(args: readonly string[] = []): Promise<number> {
  const isLive = args.includes("--live");
  const dryRun = args.includes("--dry-run") || !isLive;
  const initConfig = args.includes("--init-config");
  const skipVerify = args.includes("--skip-verify");
  const includeIndexNow = args.includes("--indexnow") || dryRun;

  const configPath = resolve(
    readFlagValue(args, "--config") ?? resolve(WORKSPACE_ROOT, "apps", "site", "wrangler.jsonc"),
  );
  const outDir = resolve(readFlagValue(args, "--out") ?? resolve(WORKSPACE_ROOT, "apps", "site", "out"));
  const publicDir = resolve(readFlagValue(args, "--public") ?? resolve(WORKSPACE_ROOT, "apps", "site", "public"));
  const catalogCorePath = resolve(WORKSPACE_ROOT, "apps", "site", "src", "generated", "catalog-core.json");
  const envName = readFlagValue(args, "--env");
  const indexNowKey = readFlagValue(args, "--indexnow-key") ?? process.env["INDEXNOW_KEY"];

  const site = SiteConfigSchema.parse(JSON.parse(await readFile(join(CONTENT_DIR, "site.json"), "utf8")) as unknown);

  if (initConfig) {
    await writeWranglerConfig(configPath, { workerName: "astrogearwiki", assetsDirectory: "./out" });
    console.log(`[deploy] Generated wrangler config at ${relative(WORKSPACE_ROOT, configPath)}`);
  }

  if (!dryRun && !skipVerify) {
    const gate = await verifyStaticOutput({ outDir, catalogCorePath });
    if (!gate.passed) {
      console.error("[deploy] Aborting live deploy: static verification gate failed.");
      for (const err of gate.errors) {
        console.error(`  - ${err}`);
      }
      return 1;
    }
  }

  const workersResult = await deployToCloudflareWorkers({
    configPath,
    outDir,
    dryRun,
    ...(envName !== undefined ? { env: envName } : {}),
  });

  console.log(`[deploy] Mode: ${dryRun ? "dry-run" : "live"}`);
  console.log(
    `  Wrangler config : ${relative(WORKSPACE_ROOT, workersResult.configPath)} (valid=${String(workersResult.configValid)})`,
  );
  console.log(`  Deploy command  : ${workersResult.command.join(" ")}`);
  if (workersResult.stdout !== "") {
    console.log(`  Output          : ${workersResult.stdout}`);
  }
  if (!existsSync(configPath) && dryRun) {
    console.log("  Wrangler preview: (config file not yet written; pass --init-config to generate)");
    console.log(
      renderWranglerJsonc({ workerName: "astrogearwiki", assetsDirectory: "./out" })
        .split("\n")
        .map((line) => `    ${line}`)
        .join("\n"),
    );
  }
  if (workersResult.errors.length > 0) {
    for (const err of workersResult.errors) {
      console.log(`  [note] ${err}`);
    }
  }

  if (!dryRun && workersResult.exitCode !== 0) {
    console.error(`[deploy] Cloudflare Workers deployment failed (exit=${String(workersResult.exitCode)}).`);
    return 1;
  }

  if (includeIndexNow) {
    const sitemapSourceDir = existsSync(join(outDir, "sitemap.xml")) ? outDir : publicDir;
    const urls = await collectUrlsFromSitemaps(sitemapSourceDir);
    const indexNowResult = await submitIndexNow({
      domain: site.domain,
      urls,
      dryRun,
      ...(indexNowKey !== undefined ? { key: indexNowKey } : {}),
    });
    console.log(
      `  IndexNow        : host=${indexNowResult.host}, accepted=${String(indexNowResult.acceptedUrlCount)}, rejected=${String(indexNowResult.rejectedUrlCount)}, batches=${String(indexNowResult.batches.length)}, dryRun=${String(indexNowResult.dryRun)}`,
    );
    for (const warning of indexNowResult.warnings) {
      console.log(`  [indexnow] ${warning}`);
    }
  }

  return 0;
}
