import type Database from "better-sqlite3";
import { INITIAL_MIGRATION, type SqlMigration } from "./001-initial.js";
import { CAMERA_FRONT_PORT_WITHOUT_TILT_MIGRATION } from "./002-camera-front-port-without-tilt.js";

export type SqliteDatabase = Database.Database;

export const ALL_MIGRATIONS: readonly SqlMigration[] = [INITIAL_MIGRATION, CAMERA_FRONT_PORT_WITHOUT_TILT_MIGRATION];

export function runMigrations(db: SqliteDatabase): number[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db.prepare("SELECT version FROM schema_migrations").all() as { version: number }[];
  const appliedVersions = new Set(appliedRows.map((row) => row.version));
  const newlyApplied: number[] = [];

  for (const migration of ALL_MIGRATIONS) {
    if (appliedVersions.has(migration.version)) {
      continue;
    }

    const applyTx = db.transaction(() => {
      if (migration.apply !== undefined) {
        migration.apply(db);
      } else if (migration.sql.trim() !== "") {
        db.exec(migration.sql);
      }
      db.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(
        migration.version,
        migration.name,
        new Date().toISOString(),
      );
    });
    applyTx();
    newlyApplied.push(migration.version);
  }

  return newlyApplied;
}
