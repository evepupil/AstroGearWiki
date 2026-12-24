import { createHash } from "node:crypto";
import type { SqliteDatabase } from "../db.js";

export interface AssetInput {
  readonly assetKey: string;
  readonly mimeType: string;
  readonly localPath: string;
  readonly byteSize: number;
  readonly sha256?: string;
  readonly contentBuffer?: Uint8Array;
  readonly width?: number | null;
  readonly height?: number | null;
  readonly sourceUrl?: string | null;
}

export interface StoredAsset {
  readonly sha256: string;
  readonly assetKey: string;
  readonly mimeType: string;
  readonly width: number | null;
  readonly height: number | null;
  readonly byteSize: number;
  readonly localPath: string;
  readonly sourceUrl: string | null;
  readonly createdAt: string;
}

interface AssetRow {
  sha256: string;
  asset_key: string;
  mime_type: string;
  width: number | null;
  height: number | null;
  byte_size: number;
  local_path: string;
  source_url: string | null;
  created_at: string;
}

export function computeSha256(content: Uint8Array | string): string {
  return createHash("sha256").update(content).digest("hex");
}

function mapAssetRow(row: AssetRow): StoredAsset {
  return {
    sha256: row.sha256,
    assetKey: row.asset_key,
    mimeType: row.mime_type,
    width: row.width,
    height: row.height,
    byteSize: row.byte_size,
    localPath: row.local_path,
    sourceUrl: row.source_url,
    createdAt: row.created_at,
  };
}

export function upsertAsset(
  db: SqliteDatabase,
  input: AssetInput,
): { readonly deduplicated: boolean; readonly asset: StoredAsset } {
  const sha256 = input.sha256 ?? (input.contentBuffer !== undefined ? computeSha256(input.contentBuffer) : undefined);
  if (sha256 === undefined || !/^[a-f0-9]{64}$/i.test(sha256)) {
    throw new Error("upsertAsset requires a valid 64-character hex sha256 or contentBuffer");
  }
  const normalizedHash = sha256.toLowerCase();

  const existingByHash = db.prepare("SELECT * FROM assets WHERE sha256 = ?").get(normalizedHash) as
    AssetRow | undefined;

  if (existingByHash !== undefined) {
    if (existingByHash.asset_key === input.assetKey) {
      db.prepare(
        `
        UPDATE assets
        SET mime_type = ?, width = ?, height = ?, byte_size = ?, local_path = ?, source_url = ?
        WHERE sha256 = ?
        `,
      ).run(
        input.mimeType,
        input.width ?? null,
        input.height ?? null,
        input.byteSize,
        input.localPath,
        input.sourceUrl ?? null,
        normalizedHash,
      );
      const refreshed = db.prepare("SELECT * FROM assets WHERE sha256 = ?").get(normalizedHash) as AssetRow | undefined;
      return {
        deduplicated: true,
        asset: mapAssetRow(refreshed ?? existingByHash),
      };
    }

    return {
      deduplicated: true,
      asset: mapAssetRow(existingByHash),
    };
  }

  const createdAt = new Date().toISOString();
  db.prepare(
    `
    INSERT INTO assets (
      sha256, asset_key, mime_type, width, height, byte_size, local_path, source_url, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(asset_key) DO UPDATE SET
      sha256 = excluded.sha256,
      mime_type = excluded.mime_type,
      width = excluded.width,
      height = excluded.height,
      byte_size = excluded.byte_size,
      local_path = excluded.local_path,
      source_url = excluded.source_url,
      created_at = excluded.created_at
    `,
  ).run(
    normalizedHash,
    input.assetKey,
    input.mimeType,
    input.width ?? null,
    input.height ?? null,
    input.byteSize,
    input.localPath,
    input.sourceUrl ?? null,
    createdAt,
  );

  const inserted = db.prepare("SELECT * FROM assets WHERE sha256 = ?").get(normalizedHash) as AssetRow | undefined;

  if (inserted === undefined) {
    throw new Error(`Failed to read back inserted asset with sha256 ${normalizedHash}`);
  }

  return {
    deduplicated: false,
    asset: mapAssetRow(inserted),
  };
}

export function getAssetByKey(db: SqliteDatabase, assetKey: string): StoredAsset | undefined {
  const row = db.prepare("SELECT * FROM assets WHERE asset_key = ?").get(assetKey) as AssetRow | undefined;
  return row !== undefined ? mapAssetRow(row) : undefined;
}

export function deleteAssetByKey(db: SqliteDatabase, assetKey: string): boolean {
  const result = db.prepare("DELETE FROM assets WHERE asset_key = ?").run(assetKey);
  return result.changes > 0;
}

export function updateEquipmentImageKey(db: SqliteDatabase, slug: string, imageKey: string | null): boolean {
  const result = db.prepare("UPDATE equipment_items SET image_key = ? WHERE slug = ?").run(imageKey, slug);
  return result.changes > 0;
}

export function listAssets(db: SqliteDatabase): StoredAsset[] {
  const rows = db.prepare("SELECT * FROM assets ORDER BY asset_key ASC").all() as AssetRow[];
  return rows.map(mapAssetRow);
}
