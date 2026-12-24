import { ingestCatalogDataset, openCatalogDatabase, verifyDatabaseIntegrity } from "@astrogear/storage";
import { DEFAULT_DB_PATH, loadAndValidateWorkspaceInbox } from "../lib/inbox-loader.js";

export async function runIngestCommand(dbPath = DEFAULT_DB_PATH): Promise<number> {
  const checkResult = await loadAndValidateWorkspaceInbox();
  const errorIssues = checkResult.integrityIssues.filter((issue) => issue.severity === "error");

  if (checkResult.validationErrors.length > 0 || errorIssues.length > 0) {
    console.error("Ingest aborted: inbox validation failed. Run `pnpm wiki check` for details.");
    for (const err of checkResult.validationErrors) {
      console.error(`  [SCHEMA] ${err}`);
    }
    for (const err of errorIssues) {
      console.error(`  [${err.code}] ${err.path}: ${err.message}`);
    }
    return 1;
  }

  const db = openCatalogDatabase(dbPath);
  try {
    const summary = ingestCatalogDataset(db, checkResult.dataset);
    verifyDatabaseIntegrity(db);
    console.log(`Ingested dataset into ${dbPath}:`);
    console.log(
      `  brands=${String(summary.brandsUpserted)}, interface_ports=${String(summary.interfacePortsUpserted)}, items=${String(summary.itemsUpserted)}, rule_overrides=${String(summary.ruleOverridesUpserted)}`,
    );
    return 0;
  } finally {
    db.close();
  }
}
