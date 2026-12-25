import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export const DEFAULT_INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const MAX_INDEXNOW_URLS_PER_BATCH = 10_000;
const INDEXNOW_HEX_KEY_REGEX = /^[0-9a-f]{32}$/;
const INDEXNOW_KEY_FILE_REGEX = /^([0-9a-f]{32})\.txt$/;

export function isValidIndexNowHexKey(key: string): boolean {
  return INDEXNOW_HEX_KEY_REGEX.test(key.trim());
}

export async function verifyIndexNowKeyFile(dir: string, key: string): Promise<boolean> {
  const trimmed = key.trim();
  if (trimmed === "") {
    return false;
  }
  const keyFilePath = join(dir, `${trimmed}.txt`);
  if (!existsSync(keyFilePath)) {
    return false;
  }
  const content = (await readFile(keyFilePath, "utf8")).trim();
  return content === trimmed;
}

export async function discoverIndexNowKey(dir: string): Promise<string | null> {
  if (!existsSync(dir)) {
    return null;
  }
  const entries = (await readdir(dir)).sort((a, b) => a.localeCompare(b));
  for (const name of entries) {
    const match = INDEXNOW_KEY_FILE_REGEX.exec(name);
    if (match === null) {
      continue;
    }
    const candidateKey = match[1];
    if (candidateKey !== undefined && (await verifyIndexNowKeyFile(dir, candidateKey))) {
      return candidateKey;
    }
  }
  return null;
}

export interface IndexNowPayload {
  readonly host: string;
  readonly key: string;
  readonly keyLocation: string;
  readonly urlList: readonly string[];
}

export interface BuildIndexNowPayloadOptions {
  readonly domain: string;
  readonly key: string;
  readonly keyLocation?: string;
  readonly urls: readonly string[];
}

export interface SubmitIndexNowOptions {
  readonly domain: string;
  readonly key?: string;
  readonly keyLocation?: string;
  readonly urls: readonly string[];
  readonly endpoint?: string;
  readonly dryRun?: boolean;
}

export interface SubmitIndexNowResult {
  readonly dryRun: boolean;
  readonly endpoint: string;
  readonly host: string;
  readonly acceptedUrlCount: number;
  readonly rejectedUrlCount: number;
  readonly batches: readonly IndexNowPayload[];
  readonly httpStatuses: readonly number[];
  readonly warnings: readonly string[];
}

function normalizeHost(domainOrOrigin: string): string {
  try {
    if (domainOrOrigin.includes("://")) {
      return new URL(domainOrOrigin).hostname.toLowerCase();
    }
    return domainOrOrigin.trim().replace(/\/+$/, "").toLowerCase();
  } catch {
    return domainOrOrigin.trim().toLowerCase();
  }
}

export async function collectUrlsFromSitemaps(publicDir: string): Promise<string[]> {
  if (!existsSync(publicDir)) {
    return [];
  }
  const entries = await readdir(publicDir);
  const shardFiles = entries.filter((name) => /^sitemap-.+\.xml$/i.test(name)).sort((a, b) => a.localeCompare(b));
  const targetFiles =
    shardFiles.length > 0 ? shardFiles : entries.filter((name) => name.toLowerCase() === "sitemap.xml");

  const urls: string[] = [];
  const locRegex = /<loc>([^<]+)<\/loc>/gi;

  for (const filename of targetFiles) {
    const xml = await readFile(join(publicDir, filename), "utf8");
    locRegex.lastIndex = 0;
    let match = locRegex.exec(xml);
    while (match !== null) {
      const rawUrl = match[1]?.trim();
      if (rawUrl !== undefined && rawUrl !== "") {
        urls.push(
          rawUrl
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
            .replace(/&apos;/g, "'"),
        );
      }
      match = locRegex.exec(xml);
    }
  }

  return Array.from(new Set(urls));
}

export function filterProductionUrls(
  urls: readonly string[],
  domain: string,
): { readonly accepted: readonly string[]; readonly rejected: readonly string[] } {
  const expectedHost = normalizeHost(domain);
  const seen = new Set<string>();
  const accepted: string[] = [];
  const rejected: string[] = [];

  for (const rawUrl of urls) {
    try {
      const parsed = new URL(rawUrl);
      const hostname = parsed.hostname.toLowerCase();
      if (
        (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
        hostname.endsWith(".workers.dev") ||
        hostname === "localhost" ||
        hostname !== expectedHost
      ) {
        rejected.push(rawUrl);
        continue;
      }
      const normalized = parsed.toString();
      if (!seen.has(normalized)) {
        seen.add(normalized);
        accepted.push(normalized);
      }
    } catch {
      rejected.push(rawUrl);
    }
  }

  return { accepted, rejected };
}

export function buildIndexNowBatches(options: BuildIndexNowPayloadOptions): {
  readonly host: string;
  readonly acceptedUrlCount: number;
  readonly rejectedUrlCount: number;
  readonly batches: readonly IndexNowPayload[];
} {
  const host = normalizeHost(options.domain);
  const { accepted, rejected } = filterProductionUrls(options.urls, host);
  const keyLocation = options.keyLocation ?? `https://${host}/${options.key}.txt`;
  const batches: IndexNowPayload[] = [];

  for (let i = 0; i < accepted.length; i += MAX_INDEXNOW_URLS_PER_BATCH) {
    batches.push({
      host,
      key: options.key,
      keyLocation,
      urlList: accepted.slice(i, i + MAX_INDEXNOW_URLS_PER_BATCH),
    });
  }

  return {
    host,
    acceptedUrlCount: accepted.length,
    rejectedUrlCount: rejected.length,
    batches,
  };
}

export async function submitIndexNow(options: SubmitIndexNowOptions): Promise<SubmitIndexNowResult> {
  const dryRun = options.dryRun ?? true;
  const endpoint = options.endpoint ?? DEFAULT_INDEXNOW_ENDPOINT;
  const key = options.key?.trim() ?? (dryRun ? "DRY_RUN_INDEXNOW_KEY" : "");
  const warnings: string[] = [];

  if (!dryRun && key === "") {
    throw new Error("IndexNow live submission requires a non-empty key (pass --indexnow-key or set INDEXNOW_KEY).");
  }

  const built = buildIndexNowBatches({
    domain: options.domain,
    key,
    ...(options.keyLocation !== undefined ? { keyLocation: options.keyLocation } : {}),
    urls: options.urls,
  });

  if (built.rejectedUrlCount > 0) {
    warnings.push(
      `Skipped ${String(built.rejectedUrlCount)} URL(s) outside production host "${built.host}" (preview/non-matching hosts are never submitted).`,
    );
  }

  if (dryRun || built.batches.length === 0) {
    return {
      dryRun,
      endpoint,
      host: built.host,
      acceptedUrlCount: built.acceptedUrlCount,
      rejectedUrlCount: built.rejectedUrlCount,
      batches: built.batches,
      httpStatuses: [],
      warnings,
    };
  }

  const httpStatuses: number[] = [];
  for (const payload of built.batches) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify(payload),
    });
    httpStatuses.push(response.status);
    if (!response.ok) {
      const bodyText = await response.text();
      throw new Error(`IndexNow submission failed with HTTP ${String(response.status)}: ${bodyText.slice(0, 200)}`);
    }
  }

  return {
    dryRun: false,
    endpoint,
    host: built.host,
    acceptedUrlCount: built.acceptedUrlCount,
    rejectedUrlCount: built.rejectedUrlCount,
    batches: built.batches,
    httpStatuses,
    warnings,
  };
}
