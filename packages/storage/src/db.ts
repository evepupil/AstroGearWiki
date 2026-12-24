import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { runMigrations, type SqliteDatabase } from "./migrations/index.js";

export type { SqliteDatabase };

export interface OpenDatabaseOptions {
  readonly readonly?: boolean;
  readonly runMigrations?: boolean;
}

export function openCatalogDatabase(dbPath: string, options: OpenDatabaseOptions = {}): SqliteDatabase {
  const readonly = options.readonly ?? false;
  const shouldMigrate = options.runMigrations ?? !readonly;

  let targetPath = dbPath;
  if (dbPath !== ":memory:") {
    targetPath = resolve(dbPath);
    if (!readonly) {
      mkdirSync(dirname(targetPath), { recursive: true });
    }
  }

  const db = new Database(targetPath, readonly ? { readonly: true, fileMustExist: true } : {});
  db.pragma("foreign_keys = ON");
  if (!readonly && dbPath !== ":memory:") {
    db.pragma("journal_mode = WAL");
  }

  if (shouldMigrate && !readonly) {
    runMigrations(db);
  }

  return db;
}

export function verifyDatabaseIntegrity(db: SqliteDatabase): void {
  const integrityRows = db.pragma("integrity_check") as { integrity_check: string }[];
  const integrityMessages = integrityRows.map((row) => row.integrity_check);
  if (integrityMessages.length !== 1 || integrityMessages[0] !== "ok") {
    throw new Error(`SQLite integrity_check failed: ${integrityMessages.join("; ")}`);
  }

  const fkViolations = db.pragma("foreign_key_check") as {
    table: string;
    rowid: number;
    parent: string;
    fkid: number;
  }[];
  if (fkViolations.length > 0) {
    const summary = fkViolations
      .slice(0, 5)
      .map((violation) => `${violation.table}#${String(violation.rowid)}->${violation.parent}`)
      .join(", ");
    throw new Error(`SQLite foreign_key_check failed (${String(fkViolations.length)} violations): ${summary}`);
  }
}
