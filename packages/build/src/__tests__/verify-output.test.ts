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
  discoverIndexNowKey,
  isValidIndexNowHexKey,
  localizeRoutePath,
  submitIndexNow,
  validateWranglerConfigFile,
  verifyIndexNowKeyFile,
  verifyStaticOutput,
  writeWranglerConfig,
} from "../index.js";

const ORIGIN = "https://astrogearwiki.com";

function renderSyntheticPage(
  pathname: string,
  locale: (typeof SUPPORTED_LOCALES)[number],
  bodyHtml: string,
  metaOverrides?: {
    readonly title?: string | null;
    readonly description?: string | null;
    readonly reversedMetaAttrs?: boolean;
  },
): string {
  const canonical = buildAbsoluteLocalizedUrl(ORIGIN, locale, pathname);
  const alternates = buildTrailingHreflangAlternates(ORIGIN, pathname, SUPPORTED_LOCALES)
    .map((alt) => `  <link rel="alternate" hreflang="${alt.hreflang}" href="${alt.href}" />`)
    .join("\n");
  const title = metaOverrides?.title !== undefined ? metaOverrides.title : `AstroGearWiki [${locale}] ${pathname}`;
  const description =
    metaOverrides?.description !== undefined
      ? metaOverrides.description
      : `Unique localized description for ${locale} route ${pathname}`;
  const titleTag = title !== null ? `  <title>${title}</title>\n` : "";
  const descriptionTag =
    description !== null
      ? metaOverrides?.reversedMetaAttrs === true
        ? `  <meta content='${description}' name='description' />\n`
        : `  <meta name="description" content="${description}" />\n`
      : "";

  return `<!doctype html>
<html lang="${locale}">
<head>
${titleTag}${descriptionTag}  <link rel="canonical" href="${canonical}" />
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

    const localeSwitcherHtml = SUPPORTED_LOCALES.map(
      (targetLocale) => `<a href="${localizeRoutePath(targetLocale, "/")}">${targetLocale}</a>`,
    ).join("");

    await writeLocalizedRouteSet(
      outDir,
      "/",
      (loc) =>
        `${localeSwitcherHtml}<a href="${localizeRoutePath(loc, "/fov-simulator/")}">FOV</a><a href="${localizeRoutePath(loc, "/rig-builder/")}">Rig</a><a href="${localizeRoutePath(loc, "/gear/telescopes/orion-ed80/")}">Orion</a><a href="/llms.txt">LLMs</a>`,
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
    const report = await verifyStaticOutput({
      outDir,
      catalogCorePath: corePath,
      enforceRealImageGate: false,
    });
    expect(report.passed).toBe(true);
    expect(report.brokenLinks).toHaveLength(0);
    expect(report.missingTrailingSlashLinks).toHaveLength(0);
    expect(report.orphanPages).toHaveLength(0);
    expect(report.reachableHtmlCount).toBe(report.indexableHtmlCount);
    expect(report.duplicateTitles).toHaveLength(0);
    expect(report.duplicateDescriptions).toHaveLength(0);
    expect(report.missingMetaPages).toHaveLength(0);
    expect(report.hreflangIssues).toHaveLength(0);
    expect(report.legacySponsoredIssues).toHaveLength(0);
    expect(report.headersCheck.exists).toBe(true);
    expect(report.headersCheck.hasWorkersDevNoindex).toBe(true);
    expect(report.cleanTools.passed).toBe(true);
  });

  describe("static reachability, trailing-slash, and unique metadata hard gates", () => {
    it("blocks build when a localized page is unreachable via static <a href> BFS from / while ignoring error pages", async () => {
      const { outDir, corePath } = await buildValidSyntheticSite();

      // Add an unreachable foreign-language page and an error page (which should be ignored)
      await writeFile(join(outDir, "_not-found.html"), "<html><body>404</body></html>", "utf8");
      await writeFile(join(outDir, "global-not-found.html"), "<html><body>404</body></html>", "utf8");
      await writeLocalizedRouteSet(outDir, "/orphan-guide/");

      // Link only English /orphan-guide/ from / so non-English locales remain orphans
      const enHomeHtml = renderSyntheticPage(
        "/",
        "en",
        `${SUPPORTED_LOCALES.map((targetLocale) => `<a href="${localizeRoutePath(targetLocale, "/")}">${targetLocale}</a>`).join("")}<a href="/fov-simulator/">FOV</a><a href="/rig-builder/">Rig</a><a href="/gear/telescopes/orion-ed80/">Orion</a><a href="/orphan-guide/">Orphan Guide</a><a href="/llms.txt">LLMs</a>`,
      );
      await writeFile(join(outDir, "index.html"), enHomeHtml, "utf8");

      const report = await verifyStaticOutput({
        outDir,
        catalogCorePath: corePath,
        enforceRealImageGate: false,
      });

      expect(report.passed).toBe(false);
      expect(report.orphanPages).toEqual([
        "de/orphan-guide/index.html",
        "es/orphan-guide/index.html",
        "fr/orphan-guide/index.html",
        "ja/orphan-guide/index.html",
        "zh/orphan-guide/index.html",
      ]);
      expect(report.errors.some((e) => e.includes("Static reachability gate"))).toBe(true);
      expect(report.errors.some((e) => e.includes("de/orphan-guide/index.html"))).toBe(true);
    });

    it("blocks build when internal route <a href> links miss a trailing slash while allowing root and static files", async () => {
      const { outDir, corePath } = await buildValidSyntheticSite();

      await writeFile(
        join(outDir, "fov-simulator", "index.html"),
        renderSyntheticPage(
          "/fov-simulator/",
          "en",
          [
            '<a href="/">Root</a>',
            '<a href="/llms.txt">LLMs</a>',
            '<a href="https://example.com/external-no-slash">External</a>',
            '<a href="#section">Hash</a>',
            '<a href="mailto:test@astrogearwiki.com">Mail</a>',
            '<a href="/rig-builder">Missing Slash Route</a>',
            '<a href="/de/rig-builder?tab=1#top">Missing Slash With Query</a>',
          ].join(""),
        ),
        "utf8",
      );

      const report = await verifyStaticOutput({
        outDir,
        catalogCorePath: corePath,
        enforceRealImageGate: false,
      });

      expect(report.passed).toBe(false);
      expect(report.missingTrailingSlashLinks).toEqual([
        { sourceFile: "fov-simulator/index.html", href: "/rig-builder" },
        { sourceFile: "fov-simulator/index.html", href: "/de/rig-builder?tab=1#top" },
      ]);
      expect(report.errors.some((e) => e.includes("Trailing slash gate"))).toBe(true);
    });

    it("blocks build on duplicate <title>, duplicate <meta name='description'>, or missing/blank metadata", async () => {
      const { outDir, corePath } = await buildValidSyntheticSite();

      // 1. Duplicate title via HTML entity equivalence ("&amp;" vs "&") across two pages
      await writeFile(
        join(outDir, "fov-simulator", "index.html"),
        renderSyntheticPage("/fov-simulator/", "en", '<a href="/">Home</a>', {
          title: "Shared Optical &amp; FOV Title",
          description: "Unique description for en fov simulator",
        }),
        "utf8",
      );
      await writeFile(
        join(outDir, "de", "fov-simulator", "index.html"),
        renderSyntheticPage("/fov-simulator/", "de", '<a href="/de/">Home</a>', {
          title: "Shared Optical & FOV Title",
          description: "Shared meta description across pages",
          reversedMetaAttrs: true,
        }),
        "utf8",
      );

      // 2. Duplicate description with fr page
      await writeFile(
        join(outDir, "fr", "fov-simulator", "index.html"),
        renderSyntheticPage("/fov-simulator/", "fr", '<a href="/fr/">Home</a>', {
          title: "Unique French FOV Title",
          description: "Shared meta description across pages",
        }),
        "utf8",
      );

      // 3. Missing <head><title> (with an inline <svg><title> decoy in body) and blank description on es page
      await writeFile(
        join(outDir, "es", "fov-simulator", "index.html"),
        renderSyntheticPage(
          "/fov-simulator/",
          "es",
          '<svg><title>SVG Decoy Title</title></svg><a href="/es/">Home</a>',
          {
            title: null,
            description: "   ",
          },
        ),
        "utf8",
      );

      const report = await verifyStaticOutput({
        outDir,
        catalogCorePath: corePath,
        enforceRealImageGate: false,
      });

      expect(report.passed).toBe(false);
      expect(report.duplicateTitles).toEqual([
        {
          value: "Shared Optical & FOV Title",
          pages: ["de/fov-simulator/index.html", "fov-simulator/index.html"],
        },
      ]);
      expect(report.duplicateDescriptions).toEqual([
        {
          value: "Shared meta description across pages",
          pages: ["de/fov-simulator/index.html", "fr/fov-simulator/index.html"],
        },
      ]);
      expect(report.missingMetaPages).toEqual([
        {
          sourceFile: "es/fov-simulator/index.html",
          missingTitle: true,
          missingDescription: true,
        },
      ]);
      expect(report.errors.some((e) => e.includes("duplicate <title>"))).toBe(true);
      expect(report.errors.some((e) => e.includes('duplicate <meta name="description">'))).toBe(true);
      expect(report.errors.some((e) => e.includes("missing or blank"))).toBe(true);
    });

    it("passes all new gates including relative-path BFS traversal and reversed single-quote meta attributes", async () => {
      const { outDir, corePath } = await buildValidSyntheticSite();

      await writeLocalizedRouteSet(outDir, "/deep-guide/");
      for (const loc of SUPPORTED_LOCALES) {
        const relRoute = localizeRoutePath(loc, "/rig-builder/").replace(/^\/+/, "");
        const targetPath = join(outDir, relRoute, "index.html");
        await writeFile(
          targetPath,
          renderSyntheticPage(
            "/rig-builder/",
            loc,
            `<a href="../deep-guide/">Deep Guide</a><a href="${localizeRoutePath(loc, "/")}">Home</a>`,
            { reversedMetaAttrs: true },
          ),
          "utf8",
        );
      }

      const report = await verifyStaticOutput({
        outDir,
        catalogCorePath: corePath,
        enforceRealImageGate: false,
      });

      expect(report.passed).toBe(true);
      expect(report.orphanPages).toHaveLength(0);
      expect(report.missingTrailingSlashLinks).toHaveLength(0);
      expect(report.duplicateTitles).toHaveLength(0);
      expect(report.duplicateDescriptions).toHaveLength(0);
      expect(report.missingMetaPages).toHaveLength(0);
    });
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
      enforceRealImageGate: false,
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
    expect(validation.config?.routes).toEqual([{ pattern: "astrogearwiki.com", custom_domain: true }]);

    const badRoutesPath = join(root, "wrangler-bad-routes.jsonc");
    await writeFile(
      badRoutesPath,
      JSON.stringify({
        name: "astrogearwiki",
        compatibility_date: "2026-12-24",
        routes: [{ pattern: "", custom_domain: "yes" }],
        assets: { directory: "./out" },
      }),
      "utf8",
    );
    const badValidation = await validateWranglerConfigFile(badRoutesPath);
    expect(badValidation.valid).toBe(false);
    expect(badValidation.errors.some((err) => err.includes("routes[0]"))).toBe(true);

    const validKey = "4435b17918b0e1c4b4f21eea3aa1817c";
    expect(isValidIndexNowHexKey(validKey)).toBe(true);
    expect(isValidIndexNowHexKey("not-a-hex-key")).toBe(false);
    await writeFile(join(outDir, `${validKey}.txt`), `${validKey}\n`, "utf8");
    expect(await verifyIndexNowKeyFile(outDir, validKey)).toBe(true);
    expect(await discoverIndexNowKey(outDir)).toBe(validKey);
    await writeFile(join(outDir, "0123456789abcdef0123456789abcdef.txt"), "wrong-content", "utf8");
    expect(await verifyIndexNowKeyFile(outDir, "0123456789abcdef0123456789abcdef")).toBe(false);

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

  describe("real image coverage hard gate", () => {
    async function writeDummyWebp(filePath: string, sizeBytes = 1024): Promise<void> {
      await mkdir(dirname(filePath), { recursive: true });
      await writeFile(filePath, Buffer.alloc(sizeBytes, 0x57));
    }

    async function setupRealImageSite(counts: {
      smartTotal: number;
      smartCovered: number;
      otaTotal: number;
      otaCovered: number;
      mountTotal: number;
      mountCovered: number;
      cameraTotal: number;
      cameraCovered: number;
      activeBrands: number;
      brandsWithMarks: number;
      undersizedAsset?: boolean;
      missingAsset?: boolean;
    }): Promise<{ readonly outDir: string; readonly corePath: string }> {
      const { outDir, corePath } = await buildValidSyntheticSite();

      const brands = [];
      for (let i = 0; i < counts.activeBrands; i += 1) {
        const slug = `brand-${String(i + 1)}`;
        const hasMark = i < counts.brandsWithMarks;
        const logoSrc = `/brand-marks/${slug}-logo.webp`;
        if (hasMark) {
          await writeDummyWebp(join(outDir, logoSrc.slice(1)), 900);
        }
        brands.push({
          id: slug,
          slug,
          name: `Brand ${String(i + 1)}`,
          countryCode: "US",
          crawlTrack: "pdf_curated",
          lifecycleStatus: "active",
          ...(hasMark ? { logo: { src: logoSrc, width: 240, height: 60, tone: "dark" as const } } : {}),
        });
      }

      const items = [];
      const addCategory = async (category: string, total: number, covered: number): Promise<void> => {
        for (let i = 0; i < total; i += 1) {
          const slug = `${category.replace(/_/g, "-")}-${String(i + 1)}`;
          const hasImage = i < covered;
          const imgSrc = `/catalog-images/${slug}-abcdef1234.webp`;
          if (hasImage) {
            const isTargetForDefect = category === "smart_telescope" && i === 0;
            if (isTargetForDefect && counts.missingAsset === true) {
              // intentionally skip writing file
            } else {
              await writeDummyWebp(
                join(outDir, imgSrc.slice(1)),
                isTargetForDefect && counts.undersizedAsset === true ? 200 : 1200,
              );
            }
          }
          items.push({
            id: slug,
            slug,
            brandId: "brand-1",
            category,
            name: slug,
            lifecycleStatus: "active",
            ...(hasImage
              ? { image: { src: imgSrc, width: 800, height: 800, opaque: true, background: "#ffffff" } }
              : {}),
          });
        }
      };

      await addCategory("smart_telescope", counts.smartTotal, counts.smartCovered);
      await addCategory("ota", counts.otaTotal, counts.otaCovered);
      await addCategory("mount", counts.mountTotal, counts.mountCovered);
      await addCategory("camera", counts.cameraTotal, counts.cameraCovered);
      items.push({
        id: "orion-ed80",
        slug: "orion-ed80",
        brandId: "brand-1",
        category: "ota",
        name: "Orion ED80",
        lifecycleStatus: "bankrupt_legacy",
      });

      await writeFile(
        corePath,
        JSON.stringify({
          site: { siteOrigin: ORIGIN },
          brands,
          items,
        }),
        "utf8",
      );

      return { outDir, corePath };
    }

    it("passes by default when smart=100%, ota/mount/camera>=85%, core>=88%, brands>=15, and all WebPs >500B", async () => {
      const { outDir, corePath } = await setupRealImageSite({
        smartTotal: 4,
        smartCovered: 4,
        otaTotal: 10,
        otaCovered: 9,
        mountTotal: 10,
        mountCovered: 9,
        cameraTotal: 10,
        cameraCovered: 9,
        activeBrands: 18,
        brandsWithMarks: 15,
      });

      const report = await verifyStaticOutput({ outDir, catalogCorePath: corePath });
      expect(report.passed).toBe(true);
      expect(report.realImageGate.enforced).toBe(true);
      expect(report.realImageGate.passed).toBe(true);
      expect(report.realImageGate.smartTelescope.ratio).toBe(1);
      expect(report.realImageGate.coreCombined.ratio).toBeGreaterThanOrEqual(0.88);
      expect(report.realImageGate.activeBrandsWithMarks).toBe(15);
      expect(report.realImageGate.assetIssues).toHaveLength(0);
    });

    it("fails when active smart_telescope coverage is below 100%", async () => {
      const { outDir, corePath } = await setupRealImageSite({
        smartTotal: 5,
        smartCovered: 4,
        otaTotal: 10,
        otaCovered: 10,
        mountTotal: 10,
        mountCovered: 10,
        cameraTotal: 10,
        cameraCovered: 10,
        activeBrands: 16,
        brandsWithMarks: 16,
      });

      const report = await verifyStaticOutput({ outDir, catalogCorePath: corePath });
      expect(report.passed).toBe(false);
      expect(report.realImageGate.smartTelescope.passed).toBe(false);
      expect(report.errors.some((e) => e.includes("smart_telescope"))).toBe(true);
    });

    it("fails when each core category >=85% individually but combined core coverage <88%", async () => {
      // smart: 1/1 (100%), ota: 6/7 (85.7%), mount: 6/7 (85.7%), camera: 6/7 (85.7%) -> combined 19/22 = 86.4% < 88%
      const { outDir, corePath } = await setupRealImageSite({
        smartTotal: 1,
        smartCovered: 1,
        otaTotal: 7,
        otaCovered: 6,
        mountTotal: 7,
        mountCovered: 6,
        cameraTotal: 7,
        cameraCovered: 6,
        activeBrands: 16,
        brandsWithMarks: 15,
      });

      const report = await verifyStaticOutput({ outDir, catalogCorePath: corePath });
      expect(report.passed).toBe(false);
      expect(report.realImageGate.ota.passed).toBe(true);
      expect(report.realImageGate.mount.passed).toBe(true);
      expect(report.realImageGate.camera.passed).toBe(true);
      expect(report.realImageGate.coreCombined.passed).toBe(false);
      expect(report.errors.some((e) => e.includes("combined active core"))).toBe(true);
    });

    it("fails when a declared WebP is missing or <= 500 bytes, or fewer than 15 active brands have marks", async () => {
      const { outDir, corePath } = await setupRealImageSite({
        smartTotal: 2,
        smartCovered: 2,
        otaTotal: 10,
        otaCovered: 9,
        mountTotal: 10,
        mountCovered: 9,
        cameraTotal: 10,
        cameraCovered: 9,
        activeBrands: 18,
        brandsWithMarks: 14,
        undersizedAsset: true,
      });

      const report = await verifyStaticOutput({ outDir, catalogCorePath: corePath });
      expect(report.passed).toBe(false);
      expect(report.realImageGate.brandMarksPassed).toBe(false);
      expect(report.realImageGate.assetIssues.some((issue) => issue.reason === "TOO_SMALL")).toBe(true);
      expect(report.realImageGate.smartTelescope.passed).toBe(false);
    });
  });
});
