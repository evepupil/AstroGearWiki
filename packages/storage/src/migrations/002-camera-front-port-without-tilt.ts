import type Database from "better-sqlite3";
import type { SqlMigration } from "./001-initial.js";

export const CAMERA_FRONT_PORT_WITHOUT_TILT_MIGRATION: SqlMigration = {
  version: 2,
  name: "002_camera_front_port_without_tilt",
  sql: "",
  apply(db: Database.Database): void {
    const columns = db.pragma("table_info(camera_specs)") as { name: string }[];
    const hasColumn = columns.some((col) => col.name === "front_port_without_tilt_id");
    if (!hasColumn) {
      db.exec(
        "ALTER TABLE camera_specs ADD COLUMN front_port_without_tilt_id TEXT REFERENCES interface_ports(id) ON DELETE RESTRICT ON UPDATE CASCADE;",
      );
    }
  },
};
