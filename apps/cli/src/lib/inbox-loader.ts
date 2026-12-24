import { readdir, readFile } from "node:fs/promises";
import { basename, join, relative, resolve } from "node:path";
import {
  BrandsFileSchema,
  CatalogDatasetSchema,
  InboxEnvelopeSchema,
  MessageCatalogSchema,
  RetailersConfigSchema,
  SiteConfigSchema,
  SUPPORTED_LOCALES,
  validateCatalogDatasetIntegrity,
  type Brand,
  type CatalogDataset,
  type CatalogItem,
  type DatasetIntegrityIssue,
  type InterfacePort,
  type OpticalRuleOverride,
} from "@astrogear/catalog";

export const WORKSPACE_ROOT = resolve(process.cwd());
export const CONTENT_DIR = resolve(WORKSPACE_ROOT, "content");
export const WORKSPACE_DATA_DIR = resolve(WORKSPACE_ROOT, "workspace-data");
export const DEFAULT_INBOX_DIR = resolve(WORKSPACE_DATA_DIR, "inbox");
export const DEFAULT_DB_PATH = resolve(WORKSPACE_DATA_DIR, "astrogear.sqlite");
export const DEFAULT_BACKUP_DIR = resolve(WORKSPACE_DATA_DIR, "backups");

async function collectJsonFiles(dir: string): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }

  const results: string[] = [];
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith("_")) {
        continue;
      }
      const nested = await collectJsonFiles(fullPath);
      results.push(...nested);
    } else if (entry.isFile() && entry.name.endsWith(".json") && !entry.name.startsWith("_")) {
      results.push(fullPath);
    }
  }
  results.sort();
  return results;
}

export interface InboxLoadResult {
  readonly dataset: CatalogDataset;
  readonly filesLoaded: readonly string[];
  readonly validationErrors: readonly string[];
  readonly integrityIssues: readonly DatasetIntegrityIssue[];
}

export async function loadAndValidateWorkspaceInbox(options?: {
  readonly contentDir?: string;
  readonly inboxDir?: string;
}): Promise<InboxLoadResult> {
  const contentDir = options?.contentDir ?? CONTENT_DIR;
  const inboxDir = options?.inboxDir ?? DEFAULT_INBOX_DIR;

  const validationErrors: string[] = [];
  const filesLoaded: string[] = [];

  const brands: Brand[] = [];
  const interfacePorts: InterfacePort[] = [];
  const ruleOverrides: OpticalRuleOverride[] = [];
  const items: CatalogItem[] = [];

  // 1. Validate content/site.json
  const sitePath = join(contentDir, "site.json");
  try {
    const siteRaw = JSON.parse(await readFile(sitePath, "utf8")) as unknown;
    const parsedSite = SiteConfigSchema.safeParse(siteRaw);
    if (!parsedSite.success) {
      validationErrors.push(`content/site.json: ${parsedSite.error.issues.map((i) => i.message).join("; ")}`);
    } else {
      filesLoaded.push(relative(WORKSPACE_ROOT, sitePath));
    }
  } catch (error) {
    validationErrors.push(
      `content/site.json: failed to read (${error instanceof Error ? error.message : String(error)})`,
    );
  }

  // 2. Validate content/retailers.json
  const retailersPath = join(contentDir, "retailers.json");
  try {
    const retailersRaw = JSON.parse(await readFile(retailersPath, "utf8")) as unknown;
    const parsedRetailers = RetailersConfigSchema.safeParse(retailersRaw);
    if (!parsedRetailers.success) {
      validationErrors.push(`content/retailers.json: ${parsedRetailers.error.issues.map((i) => i.message).join("; ")}`);
    } else {
      filesLoaded.push(relative(WORKSPACE_ROOT, retailersPath));
    }
  } catch (error) {
    validationErrors.push(
      `content/retailers.json: failed to read (${error instanceof Error ? error.message : String(error)})`,
    );
  }

  // 3. Validate content/i18n/{locale}.json key parity
  const localeKeySets = new Map<string, Set<string>>();
  for (const locale of SUPPORTED_LOCALES) {
    const i18nPath = join(contentDir, "i18n", `${locale}.json`);
    try {
      const raw = JSON.parse(await readFile(i18nPath, "utf8")) as unknown;
      const parsed = MessageCatalogSchema.safeParse(raw);
      if (!parsed.success) {
        validationErrors.push(`content/i18n/${locale}.json: invalid key/value map`);
      } else {
        localeKeySets.set(locale, new Set(Object.keys(parsed.data)));
        filesLoaded.push(relative(WORKSPACE_ROOT, i18nPath));
      }
    } catch (error) {
      validationErrors.push(
        `content/i18n/${locale}.json: failed to read (${error instanceof Error ? error.message : String(error)})`,
      );
    }
  }
  const enKeys = localeKeySets.get("en");
  if (enKeys !== undefined) {
    for (const [locale, keys] of localeKeySets.entries()) {
      if (locale === "en") {
        continue;
      }
      for (const key of enKeys) {
        if (!keys.has(key)) {
          validationErrors.push(`content/i18n/${locale}.json: missing key "${key}"`);
        }
      }
    }
  }

  // 4. Load canonical content/brands.json
  const brandsPath = join(contentDir, "brands.json");
  try {
    const brandsRaw = JSON.parse(await readFile(brandsPath, "utf8")) as unknown;
    const parsedBrands = BrandsFileSchema.safeParse(brandsRaw);
    if (!parsedBrands.success) {
      for (const issue of parsedBrands.error.issues) {
        validationErrors.push(`content/brands.json [${issue.path.join(".")}]: ${issue.message}`);
      }
    } else {
      brands.push(...parsedBrands.data.brands);
      filesLoaded.push(relative(WORKSPACE_ROOT, brandsPath));
    }
  } catch (error) {
    validationErrors.push(
      `content/brands.json: failed to read (${error instanceof Error ? error.message : String(error)})`,
    );
  }

  // 5. Scan workspace-data/inbox/**/*.json
  const inboxFiles = await collectJsonFiles(inboxDir);
  for (const filePath of inboxFiles) {
    const relPath = relative(WORKSPACE_ROOT, filePath);
    try {
      const parsedJson = JSON.parse(await readFile(filePath, "utf8")) as unknown;
      const parsedEnvelope = InboxEnvelopeSchema.safeParse(parsedJson);
      if (!parsedEnvelope.success) {
        for (const issue of parsedEnvelope.error.issues) {
          validationErrors.push(`${relPath} [${issue.path.join(".")}]: ${issue.message}`);
        }
        continue;
      }

      const data = parsedEnvelope.data;
      if (data.brands !== undefined) {
        brands.push(...data.brands);
      }
      if (data.interfacePorts !== undefined) {
        interfacePorts.push(...data.interfacePorts);
      }
      if (data.ruleOverrides !== undefined) {
        ruleOverrides.push(...data.ruleOverrides);
      }
      if (data.items !== undefined) {
        items.push(...data.items);
      }
      filesLoaded.push(relPath);
    } catch (error) {
      validationErrors.push(
        `${relPath}: failed to parse JSON (${error instanceof Error ? error.message : String(error)})`,
      );
    }
  }

  const dataset = CatalogDatasetSchema.parse({
    brands,
    interfacePorts,
    ruleOverrides,
    items,
  });
  const integrityIssues = validateCatalogDatasetIntegrity(dataset);

  if (inboxFiles.length === 0) {
    validationErrors.push(`No JSON files found under ${basename(inboxDir)} (${inboxDir})`);
  }

  return {
    dataset,
    filesLoaded,
    validationErrors,
    integrityIssues,
  };
}
