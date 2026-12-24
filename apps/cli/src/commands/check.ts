import { isLegacyOrClosed } from "@astrogear/catalog";
import { loadAndValidateWorkspaceInbox } from "../lib/inbox-loader.js";

export async function runCheckCommand(): Promise<number> {
  const result = await loadAndValidateWorkspaceInbox();

  const errorIssues = result.integrityIssues.filter((issue) => issue.severity === "error");
  const warningIssues = result.integrityIssues.filter((issue) => issue.severity === "warning");

  const legacyItems = result.dataset.items.filter((item) => isLegacyOrClosed(item.lifecycleStatus));

  console.log(`Checked ${String(result.filesLoaded.length)} workspace/content files:`);
  console.log(
    `  Brands: ${String(result.dataset.brands.length)} | Ports: ${String(result.dataset.interfacePorts.length)} | Items: ${String(result.dataset.items.length)} (legacy/closed: ${String(legacyItems.length)}) | Overrides: ${String(result.dataset.ruleOverrides.length)}`,
  );

  for (const warning of warningIssues) {
    console.warn(`  [WARN] [${warning.code}] ${warning.path}: ${warning.message}`);
  }

  if (result.validationErrors.length > 0 || errorIssues.length > 0) {
    console.error("Validation failed:");
    for (const err of result.validationErrors) {
      console.error(`  [SCHEMA] ${err}`);
    }
    for (const err of errorIssues) {
      console.error(`  [${err.code}] ${err.path}: ${err.message}`);
    }
    return 1;
  }

  console.log("All schema, physical sanity, thread-pitch, port-reference, and bankruptcy checks passed.");
  return 0;
}
