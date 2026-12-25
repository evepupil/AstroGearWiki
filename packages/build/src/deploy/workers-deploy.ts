import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

export type WranglerHtmlHandling = "auto-trailing-slash" | "force-trailing-slash" | "drop-trailing-slash" | "none";
export type WranglerNotFoundHandling = "404-page" | "single-page-application" | "none";

export interface WranglerRouteConfig {
  readonly pattern: string;
  readonly custom_domain?: boolean;
  readonly zone_name?: string;
  readonly zone_id?: string;
}

export interface WranglerStaticConfig {
  readonly name: string;
  readonly compatibility_date: string;
  readonly workers_dev?: boolean;
  readonly routes?: readonly WranglerRouteConfig[];
  readonly assets: {
    readonly directory: string;
    readonly html_handling?: WranglerHtmlHandling;
    readonly not_found_handling?: WranglerNotFoundHandling;
  };
}

const VALID_HTML_HANDLING = new Set<string>([
  "auto-trailing-slash",
  "force-trailing-slash",
  "drop-trailing-slash",
  "none",
]);
const VALID_NOT_FOUND_HANDLING = new Set<string>(["404-page", "single-page-application", "none"]);

function parseWranglerStaticConfig(value: unknown): {
  readonly config: WranglerStaticConfig | null;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { config: null, errors: ["root: must be a JSON object"] };
  }
  const rec = value as Record<string, unknown>;
  const name = rec["name"];
  const compatibilityDate = rec["compatibility_date"];
  const workersDev = rec["workers_dev"];
  const routesRaw = rec["routes"];
  const assetsRaw = rec["assets"];

  if (typeof name !== "string" || name.trim() === "") {
    errors.push("name: must be a non-empty string");
  }
  if (typeof compatibilityDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(compatibilityDate)) {
    errors.push("compatibility_date: must match YYYY-MM-DD");
  }
  if (workersDev !== undefined && typeof workersDev !== "boolean") {
    errors.push("workers_dev: must be a boolean");
  }

  let parsedRoutes: WranglerRouteConfig[] | undefined;
  if (routesRaw !== undefined) {
    if (!Array.isArray(routesRaw)) {
      errors.push("routes: must be an array");
    } else {
      parsedRoutes = [];
      for (const [idx, entry] of routesRaw.entries()) {
        if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
          errors.push(`routes[${String(idx)}]: must be an object`);
          continue;
        }
        const routeRec = entry as Record<string, unknown>;
        const pattern = routeRec["pattern"];
        const customDomain = routeRec["custom_domain"];
        const zoneName = routeRec["zone_name"];
        const zoneId = routeRec["zone_id"];

        if (typeof pattern !== "string" || pattern.trim() === "") {
          errors.push(`routes[${String(idx)}].pattern: must be a non-empty string`);
          continue;
        }
        if (customDomain !== undefined && typeof customDomain !== "boolean") {
          errors.push(`routes[${String(idx)}].custom_domain: must be a boolean`);
        }
        if (zoneName !== undefined && (typeof zoneName !== "string" || zoneName.trim() === "")) {
          errors.push(`routes[${String(idx)}].zone_name: must be a non-empty string`);
        }
        if (zoneId !== undefined && (typeof zoneId !== "string" || zoneId.trim() === "")) {
          errors.push(`routes[${String(idx)}].zone_id: must be a non-empty string`);
        }

        parsedRoutes.push({
          pattern: pattern.trim(),
          ...(typeof customDomain === "boolean" ? { custom_domain: customDomain } : {}),
          ...(typeof zoneName === "string" && zoneName.trim() !== "" ? { zone_name: zoneName.trim() } : {}),
          ...(typeof zoneId === "string" && zoneId.trim() !== "" ? { zone_id: zoneId.trim() } : {}),
        });
      }
    }
  }

  let directory = "";
  let htmlHandling: WranglerHtmlHandling | undefined;
  let notFoundHandling: WranglerNotFoundHandling | undefined;

  if (typeof assetsRaw !== "object" || assetsRaw === null || Array.isArray(assetsRaw)) {
    errors.push("assets: must be an object");
  } else {
    const assetsRec = assetsRaw as Record<string, unknown>;
    if (typeof assetsRec["directory"] !== "string" || assetsRec["directory"].trim() === "") {
      errors.push("assets.directory: must be a non-empty string");
    } else {
      directory = assetsRec["directory"];
    }
    if (assetsRec["html_handling"] !== undefined) {
      if (typeof assetsRec["html_handling"] !== "string" || !VALID_HTML_HANDLING.has(assetsRec["html_handling"])) {
        errors.push("assets.html_handling: invalid value");
      } else {
        htmlHandling = assetsRec["html_handling"] as WranglerHtmlHandling;
      }
    }
    if (assetsRec["not_found_handling"] !== undefined) {
      if (
        typeof assetsRec["not_found_handling"] !== "string" ||
        !VALID_NOT_FOUND_HANDLING.has(assetsRec["not_found_handling"])
      ) {
        errors.push("assets.not_found_handling: invalid value");
      } else {
        notFoundHandling = assetsRec["not_found_handling"] as WranglerNotFoundHandling;
      }
    }
  }

  if (errors.length > 0) {
    return { config: null, errors };
  }

  return {
    config: {
      name: name as string,
      compatibility_date: compatibilityDate as string,
      ...(workersDev !== undefined ? { workers_dev: workersDev as boolean } : {}),
      ...(parsedRoutes !== undefined ? { routes: parsedRoutes } : {}),
      assets: {
        directory,
        ...(htmlHandling !== undefined ? { html_handling: htmlHandling } : {}),
        ...(notFoundHandling !== undefined ? { not_found_handling: notFoundHandling } : {}),
      },
    },
    errors: [],
  };
}

export interface BuildWranglerConfigOptions {
  readonly workerName?: string;
  readonly compatibilityDate?: string;
  readonly assetsDirectory?: string;
  readonly routes?: readonly WranglerRouteConfig[];
}

export interface WorkersDeployOptions {
  readonly configPath: string;
  readonly outDir?: string;
  readonly dryRun?: boolean;
  readonly env?: string;
}

export interface WorkersDeployResult {
  readonly dryRun: boolean;
  readonly configPath: string;
  readonly configValid: boolean;
  readonly config: WranglerStaticConfig | null;
  readonly command: readonly string[];
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly errors: readonly string[];
}

export function stripJsoncComments(jsonc: string): string {
  let result = "";
  let inString = false;
  let escaped = false;
  let i = 0;

  while (i < jsonc.length) {
    const ch = jsonc[i] ?? "";
    const next = jsonc[i + 1] ?? "";

    if (inString) {
      result += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      i += 1;
      continue;
    }

    if (ch === '"') {
      inString = true;
      result += ch;
      i += 1;
      continue;
    }

    if (ch === "/" && next === "/") {
      i += 2;
      while (i < jsonc.length && jsonc[i] !== "\n") {
        i += 1;
      }
      continue;
    }

    if (ch === "/" && next === "*") {
      i += 2;
      while (i < jsonc.length && !(jsonc[i] === "*" && jsonc[i + 1] === "/")) {
        i += 1;
      }
      i += 2;
      continue;
    }

    result += ch;
    i += 1;
  }

  // Strip trailing commas before } or ]
  return result.replace(/,\s*([}\]])/g, "$1");
}

export const DEFAULT_WRANGLER_ROUTES: readonly WranglerRouteConfig[] = [
  {
    pattern: "astrogearwiki.com",
    custom_domain: true,
  },
];

export function renderWranglerJsonc(options: BuildWranglerConfigOptions = {}): string {
  const workerName = options.workerName ?? "astrogearwiki";
  const compatibilityDate = options.compatibilityDate ?? "2026-12-24";
  const assetsDirectory = options.assetsDirectory ?? "./out";
  const routes = options.routes ?? DEFAULT_WRANGLER_ROUTES;

  const routesBlock =
    routes.length > 0
      ? `  "routes": ${JSON.stringify(routes, null, 2)
          .split("\n")
          .map((line, index) => (index === 0 ? line : `  ${line}`))
          .join("\n")},\n`
      : "";

  return `{
  // Cloudflare Workers Static Assets configuration for AstroGearWiki
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "${workerName}",
  "compatibility_date": "${compatibilityDate}",
  "workers_dev": true,
${routesBlock}  "assets": {
    "directory": "${assetsDirectory}",
    "html_handling": "auto-trailing-slash",
    "not_found_handling": "404-page"
  }
}
`;
}

export async function writeWranglerConfig(
  configPath: string,
  options: BuildWranglerConfigOptions = {},
): Promise<string> {
  const targetPath = resolve(configPath);
  await mkdir(dirname(targetPath), { recursive: true });
  const content = renderWranglerJsonc(options);
  await writeFile(targetPath, content, "utf8");
  return targetPath;
}

export async function validateWranglerConfigFile(configPath: string): Promise<{
  readonly valid: boolean;
  readonly config: WranglerStaticConfig | null;
  readonly errors: readonly string[];
}> {
  const targetPath = resolve(configPath);
  if (!existsSync(targetPath)) {
    return {
      valid: false,
      config: null,
      errors: [`wrangler.jsonc not found at ${targetPath}`],
    };
  }

  try {
    const raw = await readFile(targetPath, "utf8");
    const parsedJson = JSON.parse(stripJsoncComments(raw)) as unknown;
    const parsed = parseWranglerStaticConfig(parsedJson);
    if (parsed.config === null) {
      return {
        valid: false,
        config: null,
        errors: parsed.errors,
      };
    }
    return {
      valid: true,
      config: parsed.config,
      errors: [],
    };
  } catch (error) {
    return {
      valid: false,
      config: null,
      errors: [`Failed to parse ${targetPath}: ${error instanceof Error ? error.message : String(error)}`],
    };
  }
}

export async function deployToCloudflareWorkers(options: WorkersDeployOptions): Promise<WorkersDeployResult> {
  const dryRun = options.dryRun ?? true;
  const configPath = resolve(options.configPath);
  const validation = await validateWranglerConfigFile(configPath);

  const args = ["wrangler", "deploy", "--config", configPath];
  if (options.env !== undefined && options.env.trim() !== "") {
    args.push("--env", options.env.trim());
  }

  const errors = [...validation.errors];
  const resolvedOutDir =
    options.outDir !== undefined
      ? resolve(options.outDir)
      : validation.config !== null
        ? resolve(dirname(configPath), validation.config.assets.directory)
        : null;

  if (resolvedOutDir !== null && !existsSync(resolvedOutDir)) {
    errors.push(`Static assets directory does not exist: ${resolvedOutDir}`);
  }

  if (dryRun || errors.length > 0) {
    return {
      dryRun,
      configPath,
      configValid: validation.valid,
      config: validation.config,
      command: ["pnpm", "exec", ...args],
      exitCode: errors.length > 0 && !dryRun ? 1 : 0,
      stdout: dryRun ? `[dry-run] Would execute: pnpm exec ${args.join(" ")}` : "",
      stderr: errors.join("\n"),
      errors,
    };
  }

  const proc = spawnSync("pnpm", ["exec", ...args], {
    cwd: dirname(configPath),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    shell: process.platform === "win32",
  });

  return {
    dryRun: false,
    configPath,
    configValid: validation.valid,
    config: validation.config,
    command: ["pnpm", "exec", ...args],
    exitCode: proc.status ?? 1,
    stdout: proc.stdout,
    stderr: proc.stderr,
    errors: proc.status === 0 ? [] : [`wrangler deploy exited with code ${String(proc.status ?? 1)}`],
  };
}
