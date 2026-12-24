import { existsSync } from "node:fs";
import { backupCatalogDatabase, createTimestampedBackupPath, openCatalogDatabase } from "@astrogear/storage";
import { DEFAULT_BACKUP_DIR, DEFAULT_DB_PATH } from "../lib/inbox-loader.js";

export async function runBackupCommand(options?: {
  readonly dbPath?: string;
  readonly destPath?: string;
}): Promise<number> {
  const dbPath = options?.dbPath ?? DEFAULT_DB_PATH;
  if (!existsSync(dbPath)) {
    console.error(`SQLite database not found at ${dbPath}. Run \`pnpm wiki ingest\` first.`);
    return 1;
  }

  const destPath = options?.destPath ?? createTimestampedBackupPath(DEFAULT_BACKUP_DIR, "astrogear");
  const db = openCatalogDatabase(dbPath, { readonly: true, runMigrations: false });
  try {
    const finalPath = await backupCatalogDatabase(db, destPath, dbPath);
    console.log(`Verified SQLite hot backup created at: ${finalPath}`);
    return 0;
  } finally {
    db.close();
  }
}
