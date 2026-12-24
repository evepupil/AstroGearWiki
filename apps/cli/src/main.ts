import { runBackupCommand } from "./commands/backup.js";
import { runCheckCommand } from "./commands/check.js";
import { runDeployCommand } from "./commands/deploy.js";
import { runExportCommand } from "./commands/export.js";
import { runHtmlFetchCommand } from "./commands/html-fetch.js";
import { runIngestCommand } from "./commands/ingest.js";
import { runStatusCommand } from "./commands/status.js";
import { runVerifyCommand } from "./commands/verify.js";
import { runZwoFetchCommand } from "./commands/zwo-fetch.js";

function printHelp(): void {
  console.log(`AstroGearWiki CLI (pnpm wiki <command>)

Commands:
  check       Validate content/*.json and workspace-data/inbox/**/*.json
  ingest      Transactionally ingest validated inbox data into workspace-data/astrogear.sqlite
  status      Show SQLite catalog counts by category, brand, and lifecycle
  backup      Create and verify an online hot backup in workspace-data/backups/
  zwo-fetch   Fetch Track 1 products from zwoastro.com WooCommerce Store API
  html-fetch  Polite read-only fetch for allowed Track 2 public HTML hosts
  export      Export catalog-core.json, 6-locale i18n/editorial packs, target WebPs, open data, llms.txt & sitemaps
  verify      Run full static output release gate (dead links, hreflang, file budget, clean tools, legacy pages)
  deploy      Deploy static output to Cloudflare Workers & submit IndexNow (--dry-run default, --live to execute)
`);
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);

  if (command === undefined || command === "--help" || command === "-h" || command === "help") {
    printHelp();
    process.exitCode = 0;
    return;
  }

  let exitCode = 0;
  switch (command) {
    case "check":
      exitCode = await runCheckCommand();
      break;
    case "ingest":
      exitCode = await runIngestCommand();
      break;
    case "status":
      exitCode = runStatusCommand();
      break;
    case "backup":
      exitCode = await runBackupCommand();
      break;
    case "zwo-fetch":
      exitCode = await runZwoFetchCommand(args);
      break;
    case "html-fetch":
      exitCode = await runHtmlFetchCommand(args);
      break;
    case "export":
      exitCode = await runExportCommand(args);
      break;
    case "verify":
      exitCode = await runVerifyCommand(args);
      break;
    case "deploy":
      exitCode = await runDeployCommand(args);
      break;
    default:
      console.error(`Unknown command: ${command}`);
      printHelp();
      exitCode = 1;
      break;
  }

  process.exitCode = exitCode;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.exitCode = 1;
});
