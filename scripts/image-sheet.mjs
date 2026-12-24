#!/usr/bin/env node
/**
 * Generate visual QA contact sheets from apps/site/src/generated/catalog-core.json
 * and apps/site/public/:
 *   - .fleet/image-sheets/products-0.png, products-1.png, ... (48 items per sheet, 8x6 grid)
 *   - .fleet/image-sheets/brand-marks.png (all 23 brands, logo + icon with tone-matched tiles)
 *
 * Usage:
 *   node scripts/image-sheet.mjs [--out <dir>] [--catalog-core <path>] [--public <dir>] [--category <cat>]
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const requireFromRoot = createRequire(join(PROJECT_ROOT, "package.json"));
const sharp = requireFromRoot("sharp");

const CELL = 160;
const LABEL = 34;
const COLUMNS = 8;
const PER_SHEET = 48;

const BRAND_CARD_W = 360;
const BRAND_CARD_H = 116;
const BRAND_COLUMNS = 3;

const CATEGORY_ORDER = ["smart_telescope", "ota", "mount", "camera", "optical_accessory", "filter"];

function readOption(argv, name, fallback) {
  const flag = `--${name}`;
  const idx = argv.indexOf(flag);
  if (idx !== -1 && argv[idx + 1]) {
    return argv[idx + 1];
  }
  const prefixed = argv.find((arg) => arg.startsWith(`${flag}=`));
  if (prefixed) {
    return prefixed.slice(flag.length + 1);
  }
  return fallback;
}

function escapeXml(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function truncate(text, maxLen) {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

function resolvePublicImagePath(publicDir, src) {
  if (typeof src !== "string" || !src.trim()) return null;
  const rel = src.split(/[?#]/)[0].replace(/^\/+/, "");
  const full = join(publicDir, rel);
  return existsSync(full) ? full : null;
}

async function renderProductTile(filePath, background = "#ffffff") {
  return sharp(filePath)
    .resize(CELL - 8, CELL - 8, { fit: "contain", background })
    .flatten({ background })
    .png()
    .toBuffer();
}

function renderMissingProductTile(category, lifecycleStatus) {
  const size = CELL - 8;
  const sub = lifecycleStatus && lifecycleStatus !== "active" ? `${category} (${lifecycleStatus})` : category;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <rect x="0.5" y="0.5" width="${size - 1}" height="${size - 1}" fill="#fff1f2" stroke="#fda4af" stroke-width="1" />
      <text x="${size / 2}" y="${size / 2 - 4}" text-anchor="middle" font-size="16" font-weight="700" font-family="Arial, sans-serif" fill="#dc2626">NO IMAGE</text>
      <text x="${size / 2}" y="${size / 2 + 16}" text-anchor="middle" font-size="10" font-family="Arial, sans-serif" fill="#9f1239">${escapeXml(truncate(sub, 22))}</text>
    </svg>`,
  );
}

function renderProductLabel(index, item, hasImage) {
  const title = truncate(`${String(index)}. ${item.slug}`, 25);
  const sub = hasImage
    ? `${item.category}${item.lifecycleStatus !== "active" ? ` [${item.lifecycleStatus}]` : ""}`
    : `${item.category} · NO IMAGE`;
  const subColor = hasImage ? "#555555" : "#dc2626";
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL}" height="${LABEL}">
      <text x="4" y="14" font-size="11" font-weight="600" font-family="Arial, sans-serif" fill="#111111">${escapeXml(title)}</text>
      <text x="4" y="28" font-size="9.5" font-family="Arial, sans-serif" fill="${subColor}">${escapeXml(truncate(sub, 28))}</text>
    </svg>`,
  );
}

async function writeProductSheets(items, publicDir, outDir) {
  const sorted = [...items].sort((a, b) => {
    const catDiff = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (catDiff !== 0) return catDiff;
    if (a.lifecycleStatus !== b.lifecycleStatus) {
      if (a.lifecycleStatus === "active") return -1;
      if (b.lifecycleStatus === "active") return 1;
    }
    return a.slug.localeCompare(b.slug);
  });

  const written = [];
  for (let start = 0; start < sorted.length; start += PER_SHEET) {
    const chunk = sorted.slice(start, start + PER_SHEET);
    const rows = Math.ceil(chunk.length / COLUMNS);
    const parts = [];

    for (const [offset, item] of chunk.entries()) {
      const left = (offset % COLUMNS) * CELL;
      const top = Math.floor(offset / COLUMNS) * (CELL + LABEL);
      const imgPath = item.image ? resolvePublicImagePath(publicDir, item.image.src) : null;
      const hasImage = imgPath !== null;

      if (hasImage) {
        const bg = item.image.opaque && item.image.background ? item.image.background : "#ffffff";
        parts.push({
          input: await renderProductTile(imgPath, bg),
          left: left + 4,
          top: top + 4,
        });
      } else {
        parts.push({
          input: renderMissingProductTile(item.category, item.lifecycleStatus),
          left: left + 4,
          top: top + 4,
        });
      }

      parts.push({
        input: renderProductLabel(start + offset + 1, item, hasImage),
        left,
        top: top + CELL,
      });
    }

    const sheetIndex = Math.floor(start / PER_SHEET);
    const outPath = join(outDir, `products-${String(sheetIndex)}.png`);
    await sharp({
      create: {
        width: COLUMNS * CELL,
        height: rows * (CELL + LABEL),
        channels: 3,
        background: "#eeeeee",
      },
    })
      .composite(parts)
      .png()
      .toFile(outPath);

    written.push(outPath);
    process.stdout.write(`${outPath}\n`);
  }

  return written;
}

async function renderMarkBox(filePath, boxW, boxH, tone) {
  const bg = tone === "light" ? "#222222" : "#ffffff";
  const pad = 6;
  const resized = await sharp(filePath)
    .resize(boxW - pad * 2, boxH - pad * 2, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  return sharp({
    create: {
      width: boxW,
      height: boxH,
      channels: 4,
      background: bg,
    },
  })
    .composite([{ input: resized, gravity: "center" }])
    .flatten({ background: bg })
    .png()
    .toBuffer();
}

function renderMissingMarkBox(boxW, boxH, labelText) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${boxW}" height="${boxH}">
      <rect x="0.5" y="0.5" width="${boxW - 1}" height="${boxH - 1}" fill="#fff1f2" stroke="#fda4af" stroke-width="1" />
      <text x="${boxW / 2}" y="${boxH / 2 + 4}" text-anchor="middle" font-size="11" font-weight="700" font-family="Arial, sans-serif" fill="#dc2626">${escapeXml(labelText)}</text>
    </svg>`,
  );
}

function renderBrandCardFrame(index, brand, logoStatus, iconStatus) {
  const title = truncate(`${String(index)}. ${brand.slug} — ${brand.name}`, 42);
  const statusLine = `logo: ${logoStatus}   |   icon: ${iconStatus}${brand.lifecycleStatus !== "active" ? `   [${brand.lifecycleStatus}]` : ""}`;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BRAND_CARD_W - 8}" height="${BRAND_CARD_H - 8}">
      <rect x="0.5" y="0.5" width="${BRAND_CARD_W - 9}" height="${BRAND_CARD_H - 9}" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1" />
      <text x="10" y="18" font-size="11.5" font-weight="700" font-family="Arial, sans-serif" fill="#111111">${escapeXml(title)}</text>
      <text x="10" y="${BRAND_CARD_H - 16}" font-size="9.5" font-family="Arial, sans-serif" fill="#475569">${escapeXml(statusLine)}</text>
    </svg>`,
  );
}

async function writeBrandMarksSheet(brands, publicDir, outDir) {
  const sorted = [...brands].sort((a, b) => a.slug.localeCompare(b.slug));
  const rows = Math.max(1, Math.ceil(sorted.length / BRAND_COLUMNS));
  const parts = [];

  const LOGO_W = 246;
  const LOGO_H = 60;
  const ICON_W = 60;
  const ICON_H = 60;

  for (const [idx, brand] of sorted.entries()) {
    const col = idx % BRAND_COLUMNS;
    const row = Math.floor(idx / BRAND_COLUMNS);
    const cardLeft = col * BRAND_CARD_W + 4;
    const cardTop = row * BRAND_CARD_H + 4;

    const logoPath = brand.logo ? resolvePublicImagePath(publicDir, brand.logo.src) : null;
    const iconPath = brand.icon ? resolvePublicImagePath(publicDir, brand.icon.src) : null;

    const logoStatus = logoPath ? brand.logo.tone : "NO LOGO";
    const iconStatus = iconPath ? brand.icon.tone : "NO ICON";

    parts.push({
      input: renderBrandCardFrame(idx + 1, brand, logoStatus, iconStatus),
      left: cardLeft,
      top: cardTop,
    });

    parts.push({
      input: logoPath
        ? await renderMarkBox(logoPath, LOGO_W, LOGO_H, brand.logo.tone)
        : renderMissingMarkBox(LOGO_W, LOGO_H, "NO LOGO"),
      left: cardLeft + 10,
      top: cardTop + 26,
    });

    parts.push({
      input: iconPath
        ? await renderMarkBox(iconPath, ICON_W, ICON_H, brand.icon.tone)
        : renderMissingMarkBox(ICON_W, ICON_H, "NO ICON"),
      left: cardLeft + 10 + LOGO_W + 14,
      top: cardTop + 26,
    });
  }

  const outPath = join(outDir, "brand-marks.png");
  await sharp({
    create: {
      width: BRAND_COLUMNS * BRAND_CARD_W,
      height: rows * BRAND_CARD_H,
      channels: 3,
      background: "#e2e8f0",
    },
  })
    .composite(parts)
    .png()
    .toFile(outPath);

  process.stdout.write(`${outPath}\n`);
  return outPath;
}

function cleanupOldSheets(outDir) {
  if (!existsSync(outDir)) return;
  for (const entry of readdirSync(outDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (/^products-\d+\.png$/i.test(entry.name) || entry.name.toLowerCase() === "brand-marks.png") {
      rmSync(join(outDir, entry.name), { force: true });
    }
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const outDir = resolve(readOption(argv, "out", join(PROJECT_ROOT, ".fleet", "image-sheets")));
  const catalogCorePath = resolve(
    readOption(argv, "catalog-core", join(PROJECT_ROOT, "apps", "site", "src", "generated", "catalog-core.json")),
  );
  const publicDir = resolve(readOption(argv, "public", join(PROJECT_ROOT, "apps", "site", "public")));
  const categoryFilter = readOption(argv, "category", null);

  if (!existsSync(catalogCorePath)) {
    throw new Error(`catalog-core.json not found at ${catalogCorePath}. Run "pnpm wiki export" first.`);
  }

  const bundle = JSON.parse(readFileSync(catalogCorePath, "utf8"));
  const allItems = Array.isArray(bundle.items) ? bundle.items : [];
  const allBrands = Array.isArray(bundle.brands) ? bundle.brands : [];
  const items = categoryFilter ? allItems.filter((item) => item.category === categoryFilter) : allItems;

  mkdirSync(outDir, { recursive: true });
  cleanupOldSheets(outDir);

  await writeProductSheets(items, publicDir, outDir);
  if (!categoryFilter) {
    await writeBrandMarksSheet(allBrands, publicDir, outDir);
  }
}

main().catch((error) => {
  process.stderr.write(`[image-sheet] Failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
