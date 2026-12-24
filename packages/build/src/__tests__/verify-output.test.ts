import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { SUPPORTED_LOCALES } from "@astrogear/catalog";
import {
  buildAbsoluteLocalizedUrl,
  buildCloudflareHeaders,
  buildIndexNowBatches,
  buildTrailingHreflangAlternates,
  deployToCloudflareWorkers,
  localizeRoutePath,
  submitIndexNow,
  validateWranglerConfigFile,
  verifyStaticOutput,
  writeWranglerConfig,
} from "../index.js";

const ORIGIN = "https://astrogearwiki.com";

function renderSyntheticPage(pathname: string, locale: (typeof SUPPORTED_LOCALES)[number], bodyHtml: string): string {
  const canonical = buildAbsoluteLocalizedUrl(ORIGIN, locale, pathname);
  const alternates = buildTrailingHreflangAlternates(ORIGIN, pathname, SUPPORTED_LOCALES)
    .map((alt) => `  <link rel="alternate" hreflang="${alt.hreflang}" href="${alt.href}" />`)
    .join("\n");

  return `<!doctype html>
<html lang="${locale}">
<head>
  <link rel="canonical" href="${canonical}" />
${alternates}
</head>
<body>
${bodyHtml}
</body>
</html>
`;
}

async function writeLocalizedRouteSet(
  outDir: string,
  pathname: string,
  bodyByLocale?: (locale: (typeof SUPPORTED_LOCALES)[number]) => string,
): Promise<void> {
  for (const locale of SUPPORTED_LOCALES) {
    const relRoute = localizeRoutePath(locale, pathname).replace(/^\/+/, "");
    const targetPath = relRoute === "" ? join(outDir, "index.html") : join(outDir, relRoute, "index.html");
    await mkdir(dirname(targetPath), { recursive: true });
    const body =
      bodyByLocale !== undefined ? bodyByLocale(locale) : `<a href="${localizeRoutePath(locale, "/")}">Home</a>`;
    await writeFile(targetPath, renderSyntheticPage(pathname, locale, body), "utf8");
  }
}

describe("verify-output & deploy helpers", () => {
  const tempDirs: string[] = [];

  afterAll(async () => {
    for (const dir of tempDirs) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  async function buildValidSyntheticSite(): Promise<{
    readonly root: string;
    readonly outDir: string;
    readonly corePath: string;
  }> {
    const root = await mkdtemp(join(tmpdir(), "astrogear-verify-out-"));
    tempDirs.push(root);
    const outDir = join(root, "out");
    const corePath = join(root, "catalog-core.json");
    await mkdir(outDir, { recursive: true });

    await writeFile(
      corePath,
      JSON.stringify({
        site: { siteOrigin: ORIGIN },
        items: [{ slug: "orion-ed80", lifecycleStatus: "bankrupt_legacy" }],
      }),
      "utf8",
    );
    await writeFile(join(outDir, "_headers"), buildCloudflareHeaders(), "utf8");
    await writeFile(join(outDir, "llms.txt"), "# AstroGearWiki\n", "utf8");
    await writeFile(join(outDir, "404.html"), "<html><body>404</body></html>", "utf8");

    await writeLocalizedRouteSet(
      outDir,
      "/",
      (loc) =>
        `<a href="${localizeRoutePath(loc, "/fov-simulator/")}">FOV</a><a href="${localizeRoutePath(loc, "/rig-builder/")}">Rig</a><a href="${localizeRoutePath(loc, "/gear/telescopes/orion-ed80/")}">Orion</a><a href="/llms.txt">LLMs</a>`,
    );
    await writeLocalizedRouteSet(outDir, "/fov-simulator/");
    await writeLocalizedRouteSet(outDir, "/rig-builder/");
    await writeLocalizedRouteSet(
      outDir,
      "/gear/telescopes/orion-ed80/",
      (loc) => `<p>Archived manufacturer.</p><a href="${localizeRoutePath(loc, "/")}">Home</a>`,
    );

    return { root, outDir, corePath };
  }

  it("passes full release gate on a clean, symmetrical 6-language static output", async () => {
    const { outDir, corePath } = await buildValidSyntheticSite();
    const report = await verifyStaticOutput({ outDir, catalogCorePath: corePath });
    expect(report.passed).toBe(true);
    expect(report.brokenLinks).toHaveLength(0);
    expect(report.hreflangIssues).toHaveLength(0);
    expect(report.legacySponsoredIssues).toHaveLength(0);
    expect(report.headersCheck.exists).toBe(true);
    expect(report.headersCheck.hasWorkersDevNoindex).toBe(true);
    expect(report.cleanTools.passed).toBe(true);
  });

  it("fails on broken internal links, broken hreflang symmetry, file cap, missing _headers noindex, and sponsored links on bankrupt_legacy pages", async () => {
    const { outDir, corePath } = await buildValidSyntheticSite();

    // 1. Add dead internal link on homepage
    await writeFile(
      join(outDir, "index.html"),
      renderSyntheticPage("/", "en", '<a href="/does-not-exist/">Broken</a>'),
      "utf8",
    );

    // 2. Break hreflang on de/index.html (remove zh-Hans)
    await writeFile(
      join(outDir, "de", "index.html"),
      `<!doctype html><html lang="de"><head><link rel="canonical" href="${ORIGIN}/de/" /><link rel="alternate" hreflang="en" href="${ORIGIN}/" /></head><body></body></html>`,
      "utf8",
    );

    // 3. Inject sponsored link onto bankrupt_legacy Orion page
    await writeFile(
      join(outDir, "gear", "telescopes", "orion-ed80", "index.html"),
      renderSyntheticPage(
        "/gear/telescopes/orion-ed80/",
        "en",
        '<a href="https://www.astroshop.eu/p/99" rel="sponsored nofollow noopener">Buy Legacy</a>',
      ),
      "utf8",
    );

    // 4. Break _headers noindex rule
    await writeFile(join(outDir, "_headers"), "/*\n  X-Content-Type-Options: nosniff\n", "utf8");

    const report = await verifyStaticOutput({
      outDir,
      catalogCorePath: corePath,
      maxFiles: 10, // force file count ceiling failure too
    });

    expect(report.passed).toBe(false);
    expect(report.brokenLinks.length).toBeGreaterThanOrEqual(1);
    expect(report.brokenLinks[0]?.href).toBe("/does-not-exist/");
    expect(report.hreflangIssues.length).toBeGreaterThanOrEqual(1);
    expect(report.legacySponsoredIssues.length).toBe(1);
    expect(report.legacySponsoredIssues[0]?.slug).toBe("orion-ed80");
    expect(report.headersCheck.hasWorkersDevNoindex).toBe(false);
    expect(report.errors.some((e) => e.includes("Cloudflare Workers free asset cap"))).toBe(true);
  });

  it("validates generated wrangler.jsonc and supports dry-run Workers deploy & IndexNow filtering", async () => {
    const root = await mkdtemp(join(tmpdir(), "astrogear-deploy-test-"));
    tempDirs.push(root);
    const configPath = join(root, "wrangler.jsonc");
    const outDir = join(root, "out");
    await mkdir(outDir, { recursive: true });

    await writeWranglerConfig(configPath, { workerName: "astrogearwiki", assetsDirectory: "./out" });
    const validation = await validateWranglerConfigFile(configPath);
    expect(validation.valid).toBe(true);
    expect(validation.config?.name).toBe("astrogearwiki");
    expect(validation.config?.assets.directory).toBe("./out");

    const deployDry = await deployToCloudflareWorkers({ configPath, outDir, dryRun: true });
    expect(deployDry.dryRun).toBe(true);
    expect(deployDry.configValid).toBe(true);
    expect(deployDry.exitCode).toBe(0);

    const batches = buildIndexNowBatches({
      domain: "astrogearwiki.com",
      key: "test-key",
      urls: [
        "https://astrogearwiki.com/",
        "https://astrogearwiki.com/de/",
        "https://astrogearwiki.workers.dev/",
        "http://localhost:3000/",
        "https://astrogearwiki.com/",
      ],
    });
    expect(batches.acceptedUrlCount).toBe(2);
    expect(batches.rejectedUrlCount).toBe(2);

    const drySubmit = await submitIndexNow({
      domain: "astrogearwiki.com",
      urls: ["https://astrogearwiki.com/", "https://preview.workers.dev/"],
      dryRun: true,
    });
    expect(drySubmit.dryRun).toBe(true);
    expect(drySubmit.acceptedUrlCount).toBe(1);
    expect(drySubmit.rejectedUrlCount).toBe(1);
    expect(drySubmit.httpStatuses).toEqual([]);
  });
});
