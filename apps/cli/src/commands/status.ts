import { existsSync } from "node:fs";
import { getCatalogStats, openCatalogDatabase } from "@astrogear/storage";
import { DEFAULT_DB_PATH } from "../lib/inbox-loader.js";

export function runStatusCommand(dbPath = DEFAULT_DB_PATH): number {
  if (!existsSync(dbPath)) {
    console.error(`SQLite database not found at ${dbPath}. Run \`pnpm wiki ingest\` first.`);
    return 1;
  }

  const db = openCatalogDatabase(dbPath, { readonly: true, runMigrations: false });
  try {
    const stats = getCatalogStats(db);
    console.log(`AstroGearWiki SQLite Status (${dbPath})`);
    console.log(
      `Totals: brands=${String(stats.totalBrands)}, ports=${String(stats.totalInterfacePorts)}, items=${String(stats.totalItems)}, overrides=${String(stats.totalRuleOverrides)}, sources=${String(stats.totalSources)}, assets=${String(stats.totalAssets)}`,
    );

    console.log("\nBy Category:");
    for (const [category, count] of Object.entries(stats.byCategory)) {
      console.log(`  - ${category}: ${String(count)}`);
    }

    console.log("\nBy Lifecycle:");
    for (const [lifecycle, count] of Object.entries(stats.byLifecycle)) {
      console.log(`  - ${lifecycle}: ${String(count)}`);
    }

    console.log("\nBy Brand:");
    for (const brand of stats.byBrand) {
      console.log(`  - ${brand.brandName} (${brand.brandId}): ${String(brand.count)}`);
    }
    return 0;
  } finally {
    db.close();
  }
}
