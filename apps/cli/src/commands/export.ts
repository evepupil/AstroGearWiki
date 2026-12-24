import { getBuildPlaceholderSummary } from "@astrogear/build";

export function runExportCommand(): number {
  const summary = getBuildPlaceholderSummary();
  console.log(`[export] ${summary.status}: ${summary.message}`);
  return 0;
}
