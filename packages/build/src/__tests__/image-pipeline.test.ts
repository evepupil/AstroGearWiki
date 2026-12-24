import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, describe, expect, it } from "vitest";
import type { Brand, CatalogItem } from "@astrogear/catalog";
import {
  exportBrandMarks,
  exportProductImages,
  generateTargetImages,
  processBrandMarkBuffer,
  processProductImageBuffer,
} from "../index.js";

describe("image-pipeline (product WebPs, brand marks, and real target photos)", () => {
  const tempDirs: string[] = [];

  afterAll(async () => {
    for (const dir of tempDirs) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("trims transparent cutout product PNGs and outputs opaque=false WebP <= 960px", async () => {
    // 1400x1400 transparent canvas with a centered 600x400 solid dark rectangle
    const subject = await sharp({
      create: { width: 600, height: 400, channels: 4, background: { r: 220, g: 40, b: 40, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const transparentPng = await sharp({
      create: { width: 1400, height: 1400, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: subject, left: 400, top: 500 }])
      .png()
      .toBuffer();

    const processed = await processProductImageBuffer(transparentPng);
    expect(processed.opaque).toBe(false);
    expect(processed.background).toBeUndefined();
    expect(processed.width).toBeLessThanOrEqual(960);
    expect(processed.height).toBeLessThanOrEqual(960);
    // Transparent border must be trimmed so dimensions reflect the ~600x400 subject rather than 1400x1400
    expect(processed.width).toBe(600);
    expect(processed.height).toBe(400);

    const meta = await sharp(processed.webpBuffer).metadata();
    expect(meta.format).toBe("webp");
  });

  it("samples 4-corner background color for opaque product photos and resizes long edge <= 960px", async () => {
    const subject = await sharp({
      create: { width: 500, height: 400, channels: 3, background: { r: 30, g: 35, b: 45 } },
    })
      .png()
      .toBuffer();

    const opaqueJpg = await sharp({
      create: { width: 1600, height: 1200, channels: 3, background: { r: 242, g: 240, b: 236 } },
    })
      .composite([{ input: subject, left: 550, top: 400 }])
      .png()
      .toBuffer();

    const processed = await processProductImageBuffer(opaqueJpg);
    expect(processed.opaque).toBe(true);
    expect(processed.background).toBe("#f2f0ec");
    expect(processed.width).toBe(960);
    expect(processed.height).toBe(720);
  });

  it("detects light vs dark brand mark tone for SVG logos and PNG icons", async () => {
    const whiteSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80"><rect x="20" y="15" width="260" height="50" fill="#ffffff"/></svg>',
      "utf8",
    );
    const darkPng = await sharp({
      create: { width: 200, height: 200, channels: 4, background: { r: 24, g: 28, b: 36, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const logoResult = await processBrandMarkBuffer(whiteSvg, "logo", { mimeType: "image/svg+xml" });
    expect(logoResult.tone).toBe("light");
    expect(logoResult.width).toBeLessThanOrEqual(600);
    expect(logoResult.height).toBeLessThanOrEqual(150);

    const iconResult = await processBrandMarkBuffer(darkPng, "icon", { mimeType: "image/png" });
    expect(iconResult.tone).toBe("dark");
    expect(iconResult.width).toBe(256);
    expect(iconResult.height).toBe(256);

    // Opaque white-background PNG logo with thin dark wordmark must be classified as "dark" (not "light")
    // and have its excess white border trimmed cleanly
    const darkWordmark = await sharp({
      create: { width: 220, height: 40, channels: 3, background: { r: 20, g: 20, b: 20 } },
    })
      .png()
      .toBuffer();
    const opaqueWhiteBgLogo = await sharp({
      create: { width: 500, height: 240, channels: 3, background: { r: 255, g: 255, b: 255 } },
    })
      .composite([{ input: darkWordmark, left: 140, top: 100 }])
      .png()
      .toBuffer();

    const whiteBgLogoResult = await processBrandMarkBuffer(opaqueWhiteBgLogo, "logo", { mimeType: "image/png" });
    expect(whiteBgLogoResult.tone).toBe("dark");
    expect(whiteBgLogoResult.width).toBe(220);
    expect(whiteBgLogoResult.height).toBe(40);

    // Rounded-corner white icon (transparent extreme corners, opaque white interior) must also be "dark"
    const roundedWhiteIconSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><rect x="0" y="0" width="180" height="180" rx="8" fill="#ffffff"/><rect x="45" y="75" width="90" height="30" fill="#cc0000"/></svg>',
      "utf8",
    );
    const roundedWhiteIconPng = await sharp(roundedWhiteIconSvg).png().toBuffer();
    const roundedIconResult = await processBrandMarkBuffer(roundedWhiteIconPng, "icon", { mimeType: "image/png" });
    expect(roundedIconResult.tone).toBe("dark");
  });

  it("exports product images and brand marks while cleaning up orphan .webp files", async () => {
    const root = await mkdtemp(join(tmpdir(), "astrogear-img-pipe-"));
    tempDirs.push(root);

    const mediaItemsDir = join(root, "media", "items");
    const mediaBrandsDir = join(root, "media", "brands");
    const outCatalogImagesDir = join(root, "public", "catalog-images");
    const outBrandMarksDir = join(root, "public", "brand-marks");
    await mkdir(mediaItemsDir, { recursive: true });
    await mkdir(mediaBrandsDir, { recursive: true });
    await mkdir(outCatalogImagesDir, { recursive: true });
    await mkdir(outBrandMarksDir, { recursive: true });

    // Plant orphan webps that should be removed
    const orphanProductPath = join(outCatalogImagesDir, "stale-old-1234567890.webp");
    const orphanBrandPath = join(outBrandMarksDir, "stale-brand-logo.webp");
    await writeFile(orphanProductPath, Buffer.alloc(600, 1));
    await writeFile(orphanBrandPath, Buffer.alloc(600, 1));

    const itemPng = await sharp({
      create: { width: 400, height: 400, channels: 3, background: { r: 248, g: 248, b: 248 } },
    })
      .png()
      .toBuffer();
    await writeFile(join(mediaItemsDir, "zwo-seestar-s50.png"), itemPng);

    const brandSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="60"><rect x="10" y="10" width="220" height="40" fill="#111111"/></svg>',
      "utf8",
    );
    await writeFile(join(mediaBrandsDir, "zwo-logo.svg"), brandSvg);

    const sampleItem = {
      id: "zwo-seestar-s50",
      slug: "zwo-seestar-s50",
      brandId: "zwo",
      category: "smart_telescope",
      name: "Seestar S50",
      lifecycleStatus: "active",
      replacementSlugs: [],
      provenance: {
        sourceUrl: "https://www.zwoastro.com/product/seestar-s50/",
        sourceType: "official_api",
        verifiedAt: "2026-12-24",
        confidence: "high",
      },
      specs: {
        apertureMm: 50,
        focalLengthMm: 250,
        focalRatio: 5,
        sensorName: "IMX462",
        sensorWidthMm: 3.13,
        sensorHeightMm: 5.57,
        pixelSizeUm: 2.9,
        resolutionW: 1080,
        resolutionH: 1920,
        nativeFovWdeg: 0.73,
        nativeFovHdeg: 1.29,
        supportsMosaic: true,
        builtInFilters: [],
        eqModeSupported: true,
        totalWeightKg: 2.5,
      },
    } as CatalogItem;

    const sampleBrand: Brand = {
      id: "zwo",
      slug: "zwo",
      name: "ZWO",
      countryCode: "CN",
      crawlTrack: "zwo_api",
      lifecycleStatus: "active",
    };

    const prodReport = await exportProductImages({
      items: [sampleItem],
      assets: [],
      workspaceRoot: root,
      mediaDir: join(root, "media"),
      outputDir: outCatalogImagesDir,
    });
    expect(prodReport.exportedCount).toBe(1);
    expect(prodReport.removedOrphanCount).toBe(1);
    expect(existsSync(orphanProductPath)).toBe(false);
    const meta = prodReport.imageBySlug.get("zwo-seestar-s50");
    expect(meta?.src).toMatch(/^\/catalog-images\/zwo-seestar-s50-[a-f0-9]{10}\.webp$/);
    expect(meta?.opaque).toBe(true);
    expect(meta?.background).toBe("#f8f8f8");

    const brandReport = await exportBrandMarks({
      brands: [sampleBrand],
      assets: [],
      workspaceRoot: root,
      mediaDir: join(root, "media"),
      outputDir: outBrandMarksDir,
    });
    expect(brandReport.exportedCount).toBe(1);
    expect(brandReport.removedOrphanCount).toBe(1);
    expect(existsSync(orphanBrandPath)).toBe(false);
    const marks = brandReport.marksBySlug.get("zwo");
    expect(marks?.logo?.src).toBe("/brand-marks/zwo-logo.webp");
    expect(marks?.logo?.tone).toBe("dark");
  });

  it("preserves real deep-sky target aspect ratio <= 1200px and falls back to synthetic when missing", async () => {
    const root = await mkdtemp(join(tmpdir(), "astrogear-targets-pipe-"));
    tempDirs.push(root);

    const realTargetsDir = join(root, "staging-targets");
    const outTargetsDir = join(root, "public-targets");
    await mkdir(realTargetsDir, { recursive: true });

    // Create a 1600x1000 real M31 photo (1.6:1 aspect ratio)
    const m31Jpg = await sharp({
      create: { width: 1600, height: 1000, channels: 3, background: { r: 16, g: 24, b: 48 } },
    })
      .jpeg({ quality: 90 })
      .toBuffer();
    await writeFile(join(realTargetsDir, "m31.jpg"), m31Jpg);

    const report = await generateTargetImages(outTargetsDir, { realTargetsDir });
    expect(report.realCount).toBe(1);
    expect(report.syntheticCount).toBe(report.files.length - 1);

    const m31 = report.files.find((f) => f.targetId === "m31");
    expect(m31?.source).toBe("real");
    expect(m31?.width).toBe(1200);
    expect(m31?.height).toBe(750);

    const m42 = report.files.find((f) => f.targetId === "m42");
    expect(m42?.source).toBe("synthetic");
    expect(m42?.width).toBe(800);
    expect(m42?.height).toBe(800);
  }, 30_000);
});
