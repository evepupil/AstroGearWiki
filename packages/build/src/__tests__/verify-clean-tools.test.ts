import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { expectedToolHtmlRelativePaths, verifyCleanTools } from "../index.js";

const CLEAN_TOOL_HTML = `<!doctype html>
<html lang="en">
<head><title>FOV Simulator — AstroGearWiki</title></head>
<body>
  <main>
    <h1>Dual-Track FOV Simulator</h1>
    <a href="/gear/smart-telescopes/zwo-seestar-s50/">View ZWO Seestar S50 Specs</a>
    <a href="https://www.zwoastro.com/product/seestar-s50/" rel="noopener">Official Manufacturer Spec</a>
  </main>
</body>
</html>
`;

describe("verify-clean-tools", () => {
  const tempDirs: string[] = [];

  afterAll(async () => {
    for (const dir of tempDirs) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  async function createCleanToolTree(): Promise<string> {
    const outDir = await mkdtemp(join(tmpdir(), "astrogear-clean-tools-"));
    tempDirs.push(outDir);
    for (const relPath of expectedToolHtmlRelativePaths()) {
      const fullPath = join(outDir, relPath);
      await mkdir(dirname(fullPath), { recursive: true });
      await writeFile(fullPath, CLEAN_TOOL_HTML, "utf8");
    }
    return outDir;
  }

  it("passes when all 12 localized tool pages are free of affiliate links and ad scripts", async () => {
    const outDir = await createCleanToolTree();
    const result = await verifyCleanTools({ outDir });
    expect(result.passed).toBe(true);
    expect(result.checkedFiles.length).toBe(12);
    expect(result.missingFiles.length).toBe(0);
    expect(result.violations.length).toBe(0);
  });

  it("blocks rel=sponsored, affiliate domains/params, and ad scripts with exact match location", async () => {
    const outDir = await createCleanToolTree();

    // Pollute EN fov-simulator with sponsored link & astroshop.eu
    await writeFile(
      join(outDir, "fov-simulator", "index.html"),
      `${CLEAN_TOOL_HTML}\n<a href="https://www.astroshop.eu/p/123?affiliate_id=abc" rel="sponsored nofollow noopener">Buy</a>\n`,
      "utf8",
    );

    // Pollute DE rig-builder with amazon tag and raptive ad script
    await writeFile(
      join(outDir, "de", "rig-builder", "index.html"),
      `${CLEAN_TOOL_HTML}\n<a href="https://www.amazon.de/dp/B000?tag=astro-21">Buy</a>\n<script src="https://ads.raptive.com/init.js"></script>\n<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>\n`,
      "utf8",
    );

    // Pollute JA fov-simulator with agenaastro + refersion + aff=
    await writeFile(
      join(outDir, "ja", "fov-simulator", "index.html"),
      `${CLEAN_TOOL_HTML}\n<a href="https://agenaastro.com/item?rfsn=123&amp;aff=99">Agena</a>\n<a href="https://www.highpointscientific.com/x">HPS</a>\n<a href="https://www.awin1.com/cread.php">Awin</a>\n<a href="https://amzn.to/abc">Short</a>\n`,
      "utf8",
    );

    const result = await verifyCleanTools({ outDir });
    expect(result.passed).toBe(false);
    const rules = new Set(result.violations.map((v) => v.rule));
    expect(rules.has("rel_sponsored")).toBe(true);
    expect(rules.has("affiliate_domain_astroshop")).toBe(true);
    expect(rules.has("affiliate_domain_amazon")).toBe(true);
    expect(rules.has("affiliate_param_tag")).toBe(true);
    expect(rules.has("ad_script_raptive")).toBe(true);
    expect(rules.has("ad_script_adsbygoogle")).toBe(true);
    expect(rules.has("ad_script_googlesyndication")).toBe(true);
    expect(rules.has("affiliate_domain_agenaastro")).toBe(true);
    expect(rules.has("affiliate_domain_highpointscientific")).toBe(true);
    expect(rules.has("affiliate_network_awin")).toBe(true);
    expect(rules.has("affiliate_domain_amzn_short")).toBe(true);
    expect(rules.has("affiliate_param_aff")).toBe(true);

    for (const violation of result.violations) {
      expect(violation.line).toBeGreaterThan(0);
      expect(violation.column).toBeGreaterThan(0);
      expect(violation.snippet.length).toBeGreaterThan(0);
    }
  });

  it("fails when expected localized tool pages are missing", async () => {
    const outDir = await mkdtemp(join(tmpdir(), "astrogear-missing-tools-"));
    tempDirs.push(outDir);
    await mkdir(join(outDir, "fov-simulator"), { recursive: true });
    await writeFile(join(outDir, "fov-simulator", "index.html"), CLEAN_TOOL_HTML, "utf8");

    const result = await verifyCleanTools({ outDir, requireAllToolPages: true });
    expect(result.passed).toBe(false);
    expect(result.missingFiles.length).toBe(11);
  });
});
