#!/usr/bin/env node
/**
 * Ingest staged product images and brand marks from workspace-data/media-staging/<shard>/manifest.json
 * into workspace-data/media/ and SQLite assets + equipment_items.image_key.
 *
 * Usage:
 *   node scripts/ingest-media.mjs [--dry-run] [--exclude slug1,slug2] [--staging-dir <dir>] [--media-dir <dir>] [--db <path>]
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const requireFromRoot = createRequire(join(PROJECT_ROOT, "package.json"));
const requireFromStorage = createRequire(join(PROJECT_ROOT, "packages", "storage", "package.json"));
const sharp = requireFromRoot("sharp");
const Database = requireFromStorage("better-sqlite3");

const VALID_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".svg", ".avif", ".gif"]);
const FORMAT_TO_EXT_MIME = {
  jpeg: { ext: ".jpg", mime: "image/jpeg" },
  jpg: { ext: ".jpg", mime: "image/jpeg" },
  png: { ext: ".png", mime: "image/png" },
  webp: { ext: ".webp", mime: "image/webp" },
  svg: { ext: ".svg", mime: "image/svg+xml" },
  avif: { ext: ".avif", mime: "image/avif" },
  gif: { ext: ".gif", mime: "image/gif" },
};

function parseArgs(argv) {
  const options = {
    dryRun: false,
    exclude: new Set(),
    stagingDir: join(PROJECT_ROOT, "workspace-data", "media-staging"),
    mediaDir: join(PROJECT_ROOT, "workspace-data", "media"),
    dbPath: join(PROJECT_ROOT, "workspace-data", "astrogear.sqlite"),
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--exclude" && argv[i + 1]) {
      for (const slug of argv[i + 1].split(",")) {
        const trimmed = slug.trim();
        if (trimmed) options.exclude.add(trimmed);
      }
      i += 1;
    } else if (arg.startsWith("--exclude=")) {
      for (const slug of arg.slice("--exclude=".length).split(",")) {
        const trimmed = slug.trim();
        if (trimmed) options.exclude.add(trimmed);
      }
    } else if (arg === "--staging-dir" && argv[i + 1]) {
      options.stagingDir = resolve(argv[i + 1]);
      i += 1;
    } else if (arg === "--media-dir" && argv[i + 1]) {
      options.mediaDir = resolve(argv[i + 1]);
      i += 1;
    } else if (arg === "--db" && argv[i + 1]) {
      options.dbPath = resolve(argv[i + 1]);
      i += 1;
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: node scripts/ingest-media.mjs [--dry-run] [--exclude slug1,slug2] [--staging-dir <dir>] [--media-dir <dir>] [--db <path>]",
      );
      process.exit(0);
    }
  }

  return options;
}

function toPosixRelative(filePath) {
  return relative(PROJECT_ROOT, filePath).replace(/\\/g, "/");
}

function resolveCandidateSourcePath(shardDir, rawLocalPath) {
  if (typeof rawLocalPath !== "string" || rawLocalPath.trim() === "") {
    return null;
  }
  const trimmed = rawLocalPath.trim();
  const candidates = isAbsolute(trimmed) ? [trimmed] : [resolve(shardDir, trimmed), resolve(PROJECT_ROOT, trimmed)];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function isSvgBuffer(buffer, filePath) {
  if (extname(filePath).toLowerCase() === ".svg") {
    return true;
  }
  const head = buffer.subarray(0, 256).toString("utf8").trimStart().toLowerCase();
  return head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"));
}

async function inspectImage(filePath) {
  const buffer = readFileSync(filePath);
  if (buffer.byteLength === 0) {
    throw new Error(`Empty image file: ${filePath}`);
  }
  const sha256 = createHash("sha256").update(buffer).digest("hex");
  const svg = isSvgBuffer(buffer, filePath);

  const meta = await sharp(buffer, svg ? { density: 150 } : {}).metadata();
  const formatKey = svg ? "svg" : String(meta.format ?? "").toLowerCase();
  const mapped = FORMAT_TO_EXT_MIME[formatKey];
  if (!mapped) {
    throw new Error(`Unsupported or undecodable image format "${formatKey || "unknown"}" for ${filePath}`);
  }
  const width = Number.isInteger(meta.width) && meta.width > 0 ? meta.width : null;
  const height = Number.isInteger(meta.height) && meta.height > 0 ? meta.height : null;
  if (!svg && (width === null || height === null)) {
    throw new Error(`Missing width/height metadata for raster image ${filePath}`);
  }

  return {
    buffer,
    sha256,
    byteSize: buffer.byteLength,
    width,
    height,
    ext: mapped.ext,
    mimeType: mapped.mime,
  };
}

function removeConflictingExtensions(directory, baseName, keepExt = null) {
  if (!existsSync(directory)) {
    return;
  }
  for (const ext of VALID_EXTENSIONS) {
    if (keepExt !== null && ext === keepExt) {
      continue;
    }
    const candidate = join(directory, `${baseName}${ext}`);
    if (existsSync(candidate)) {
      rmSync(candidate, { force: true });
    }
  }
}

function upsertAssetRow(db, record) {
  const existingByHash = db.prepare("SELECT * FROM assets WHERE sha256 = ?").get(record.sha256);

  if (existingByHash) {
    if (existingByHash.asset_key === record.assetKey) {
      db.prepare(
        `
        UPDATE assets
        SET mime_type = ?, width = ?, height = ?, byte_size = ?, local_path = ?, source_url = ?
        WHERE sha256 = ?
        `,
      ).run(
        record.mimeType,
        record.width,
        record.height,
        record.byteSize,
        record.localPath,
        record.sourceUrl,
        record.sha256,
      );
      return { deduplicated: true, effectiveAssetKey: record.assetKey };
    }
    // Same image bytes already stored under another asset_key; remove stale row for this asset_key if any.
    db.prepare("DELETE FROM assets WHERE asset_key = ?").run(record.assetKey);
    return { deduplicated: true, effectiveAssetKey: existingByHash.asset_key };
  }

  // Replacing an existing asset_key with a new sha256: delete old row first to avoid any PK/UNIQUE race.
  db.prepare("DELETE FROM assets WHERE asset_key = ?").run(record.assetKey);

  db.prepare(
    `
    INSERT INTO assets (
      sha256, asset_key, mime_type, width, height, byte_size, local_path, source_url, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
  ).run(
    record.sha256,
    record.assetKey,
    record.mimeType,
    record.width,
    record.height,
    record.byteSize,
    record.localPath,
    record.sourceUrl,
    new Date().toISOString(),
  );

  return { deduplicated: false, effectiveAssetKey: record.assetKey };
}

function discoverManifestPaths(stagingDir) {
  if (!existsSync(stagingDir)) {
    return [];
  }
  const entries = readdirSync(stagingDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "targets")
    .sort((a, b) => a.name.localeCompare(b.name));

  const manifests = [];
  for (const entry of entries) {
    const manifestPath = join(stagingDir, entry.name, "manifest.json");
    if (existsSync(manifestPath)) {
      manifests.push({ shard: entry.name, shardDir: join(stagingDir, entry.name), manifestPath });
    }
  }
  return manifests;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const manifests = discoverManifestPaths(options.stagingDir);

  if (!existsSync(options.dbPath)) {
    throw new Error(`SQLite database not found at ${options.dbPath}. Run "pnpm wiki ingest" first.`);
  }

  const db = new Database(options.dbPath, { readonly: options.dryRun });
  if (!options.dryRun) {
    db.pragma("foreign_keys = ON");
  }

  try {
    const knownItemSlugs = new Set(
      db
        .prepare("SELECT slug FROM equipment_items")
        .all()
        .map((row) => row.slug),
    );
    const knownBrandSlugs = new Set(
      db
        .prepare("SELECT slug FROM brands")
        .all()
        .map((row) => row.slug),
    );

    const mediaItemsDir = join(options.mediaDir, "items");
    const mediaBrandsDir = join(options.mediaDir, "brands");

    const plannedItems = new Map();
    const plannedBrands = new Map();
    const warnings = [];
    let excludedCount = 0;

    for (const { shard, shardDir, manifestPath } of manifests) {
      const raw = JSON.parse(readFileSync(manifestPath, "utf8").replace(/^\uFEFF/, ""));
      const items = Array.isArray(raw.items) ? raw.items : [];
      const brands = Array.isArray(raw.brands) ? raw.brands : [];

      for (const entry of items) {
        const slug = typeof entry?.slug === "string" ? entry.slug.trim() : "";
        if (!slug) continue;
        if (options.exclude.has(slug)) {
          excludedCount += 1;
          continue;
        }
        if (!knownItemSlugs.has(slug)) {
          warnings.push(`[${shard}] Unknown item slug "${slug}" — skipped`);
          continue;
        }
        const rawLocalPath = entry.localPath ?? entry.path ?? entry.file;
        const sourcePath = resolveCandidateSourcePath(shardDir, rawLocalPath);
        if (!sourcePath) {
          warnings.push(`[${shard}] Missing item image file for "${slug}" (${String(rawLocalPath)})`);
          continue;
        }
        try {
          const inspected = await inspectImage(sourcePath);
          const sourceUrl =
            typeof (entry.imageSourceUrl ?? entry.sourceUrl ?? entry.url) === "string"
              ? String(entry.imageSourceUrl ?? entry.sourceUrl ?? entry.url).trim() || null
              : null;
          plannedItems.set(slug, {
            shard,
            slug,
            assetKey: `item:${slug}:main`,
            sourcePath,
            sourceUrl,
            inspected,
          });
        } catch (error) {
          warnings.push(
            `[${shard}] Invalid item image for "${slug}": ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }

      for (const brand of brands) {
        const slug = typeof brand?.slug === "string" ? brand.slug.trim() : "";
        if (!slug) continue;
        if (options.exclude.has(`brand:${slug}`)) {
          excludedCount += 1;
          continue;
        }
        if (!knownBrandSlugs.has(slug)) {
          warnings.push(`[${shard}] Unknown brand slug "${slug}" — skipped`);
          continue;
        }
        for (const role of ["logo", "icon"]) {
          const mark = brand[role];
          if (!mark || typeof mark !== "object") continue;
          if (options.exclude.has(`brand:${slug}:${role}`)) {
            excludedCount += 1;
            continue;
          }
          const rawLocalPath = mark.localPath ?? mark.path ?? mark.file;
          const sourcePath = resolveCandidateSourcePath(shardDir, rawLocalPath);
          if (!sourcePath) {
            warnings.push(`[${shard}] Missing brand ${role} file for "${slug}" (${String(rawLocalPath)})`);
            continue;
          }
          try {
            const inspected = await inspectImage(sourcePath);
            const sourceUrl =
              typeof (mark.sourceUrl ?? mark.imageSourceUrl ?? mark.url) === "string"
                ? String(mark.sourceUrl ?? mark.imageSourceUrl ?? mark.url).trim() || null
                : null;
            plannedBrands.set(`${slug}:${role}`, {
              shard,
              slug,
              role,
              assetKey: `brand:${slug}:${role}`,
              sourcePath,
              sourceUrl,
              inspected,
            });
          } catch (error) {
            warnings.push(
              `[${shard}] Invalid brand ${role} for "${slug}": ${error instanceof Error ? error.message : String(error)}`,
            );
          }
        }
      }
    }

    let itemsUpserted = 0;
    let brandMarksUpserted = 0;
    let purgedExcluded = 0;

    if (!options.dryRun) {
      mkdirSync(mediaItemsDir, { recursive: true });
      mkdirSync(mediaBrandsDir, { recursive: true });

      // Copy files to canonical workspace-data/media/ paths before DB transaction
      for (const item of plannedItems.values()) {
        removeConflictingExtensions(mediaItemsDir, item.slug, item.inspected.ext);
        const destPath = join(mediaItemsDir, `${item.slug}${item.inspected.ext}`);
        writeFileSync(destPath, item.inspected.buffer);
        item.destPath = destPath;
        item.localPath = toPosixRelative(destPath);
      }

      for (const mark of plannedBrands.values()) {
        const baseName = `${mark.slug}-${mark.role}`;
        removeConflictingExtensions(mediaBrandsDir, baseName, mark.inspected.ext);
        const destPath = join(mediaBrandsDir, `${baseName}${mark.inspected.ext}`);
        writeFileSync(destPath, mark.inspected.buffer);
        mark.destPath = destPath;
        mark.localPath = toPosixRelative(destPath);
      }

      // Remove excluded files from media/ as well
      for (const excluded of options.exclude) {
        if (excluded.startsWith("brand:")) {
          const parts = excluded.split(":");
          const brandSlug = parts[1];
          const role = parts[2];
          if (brandSlug && role) {
            removeConflictingExtensions(mediaBrandsDir, `${brandSlug}-${role}`);
          } else if (brandSlug) {
            removeConflictingExtensions(mediaBrandsDir, `${brandSlug}-logo`);
            removeConflictingExtensions(mediaBrandsDir, `${brandSlug}-icon`);
          }
        } else {
          removeConflictingExtensions(mediaItemsDir, excluded);
        }
      }

      const tx = db.transaction(() => {
        // Purge explicitly excluded slugs from SQLite so re-running after image-sheet review drops rejected images
        for (const excluded of options.exclude) {
          if (excluded.startsWith("brand:")) {
            const parts = excluded.split(":");
            const brandSlug = parts[1];
            const role = parts[2];
            if (brandSlug && role) {
              const del = db.prepare("DELETE FROM assets WHERE asset_key = ?").run(`brand:${brandSlug}:${role}`);
              purgedExcluded += del.changes;
            } else if (brandSlug) {
              const del = db
                .prepare("DELETE FROM assets WHERE asset_key IN (?, ?)")
                .run(`brand:${brandSlug}:logo`, `brand:${brandSlug}:icon`);
              purgedExcluded += del.changes;
            }
          } else {
            const del = db.prepare("DELETE FROM assets WHERE asset_key = ?").run(`item:${excluded}:main`);
            const upd = db.prepare("UPDATE equipment_items SET image_key = NULL WHERE slug = ?").run(excluded);
            if (del.changes > 0 || upd.changes > 0) {
              purgedExcluded += 1;
            }
          }
        }

        const updateItemImageStmt = db.prepare("UPDATE equipment_items SET image_key = ? WHERE slug = ?");
        for (const item of plannedItems.values()) {
          const result = upsertAssetRow(db, {
            sha256: item.inspected.sha256,
            assetKey: item.assetKey,
            mimeType: item.inspected.mimeType,
            width: item.inspected.width,
            height: item.inspected.height,
            byteSize: item.inspected.byteSize,
            localPath: item.localPath,
            sourceUrl: item.sourceUrl,
          });
          updateItemImageStmt.run(result.effectiveAssetKey, item.slug);
          itemsUpserted += 1;
        }

        for (const mark of plannedBrands.values()) {
          upsertAssetRow(db, {
            sha256: mark.inspected.sha256,
            assetKey: mark.assetKey,
            mimeType: mark.inspected.mimeType,
            width: mark.inspected.width,
            height: mark.inspected.height,
            byteSize: mark.inspected.byteSize,
            localPath: mark.localPath,
            sourceUrl: mark.sourceUrl,
          });
          brandMarksUpserted += 1;
        }
      });

      tx();
    } else {
      itemsUpserted = plannedItems.size;
      brandMarksUpserted = plannedBrands.size;
    }

    const modeTag = options.dryRun ? "[ingest-media DRY-RUN]" : "[ingest-media]";
    console.log(
      `${modeTag} Scanned ${String(manifests.length)} shard manifest(s): ${manifests.map((m) => m.shard).join(", ") || "(none)"}`,
    );
    console.log(
      `  Items ingested      : ${String(itemsUpserted)} (excluded=${String(excludedCount)}, purged=${String(purgedExcluded)})`,
    );
    console.log(`  Brand marks ingested: ${String(brandMarksUpserted)}`);
    console.log(`  Warnings            : ${String(warnings.length)}`);
    for (const warning of warnings.slice(0, 30)) {
      console.warn(`  [WARN] ${warning}`);
    }
    if (warnings.length > 30) {
      console.warn(`  ... and ${String(warnings.length - 30)} more warning(s)`);
    }
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error(`[ingest-media] Failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
