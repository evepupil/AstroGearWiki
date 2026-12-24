import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DEFAULT_INBOX_DIR } from "../lib/inbox-loader.js";

export interface ZwoStoreProduct {
  readonly id: number;
  readonly name: string;
  readonly slug: string;
  readonly permalink: string;
  readonly sku?: string;
  readonly prices?: {
    readonly price?: string;
    readonly currency_code?: string;
    readonly currency_minor_unit?: number;
  };
  readonly categories?: readonly { readonly id: number; readonly name: string; readonly slug: string }[];
  readonly short_description?: string;
  readonly images?: readonly { readonly src: string; readonly alt?: string }[];
}

export interface ZwoMappedDraft {
  readonly sourceId: number;
  readonly slug: string;
  readonly name: string;
  readonly suggestedCategory: "smart_telescope" | "mount" | "camera" | "optical_accessory" | "filter" | "ota";
  readonly priceUsd: number | null;
  readonly sku: string | null;
  readonly officialUrl: string;
  readonly primaryImageUrl: string | null;
  readonly categorySlugs: readonly string[];
  readonly fetchedAt: string;
}

export function inferZwoCategory(product: ZwoStoreProduct): ZwoMappedDraft["suggestedCategory"] {
  const joined =
    `${product.name} ${(product.categories ?? []).map((c) => `${c.slug} ${c.name}`).join(" ")}`.toLowerCase();
  if (joined.includes("seestar")) {
    return "smart_telescope";
  }
  if (joined.includes("mount") || /\bam[35]n?\b/.test(joined) || joined.includes("harmonic")) {
    return "mount";
  }
  if (joined.includes("asi") && (joined.includes("camera") || /asi\d{3,4}/.test(joined))) {
    return "camera";
  }
  if (joined.includes("filter") && !joined.includes("wheel") && !joined.includes("drawer")) {
    return "filter";
  }
  if (joined.includes("ff") && joined.includes("apo")) {
    return "ota";
  }
  return "optical_accessory";
}

export function mapZwoProductToDraft(product: ZwoStoreProduct, fetchedAt: string): ZwoMappedDraft {
  const minorUnit = product.prices?.currency_minor_unit ?? 2;
  const rawPrice = product.prices?.price !== undefined ? Number(product.prices.price) : Number.NaN;
  const priceUsd =
    Number.isFinite(rawPrice) && (product.prices?.currency_code ?? "USD") === "USD" ? rawPrice / 10 ** minorUnit : null;

  return {
    sourceId: product.id,
    slug: product.slug,
    name: product.name,
    suggestedCategory: inferZwoCategory(product),
    priceUsd,
    sku: product.sku !== undefined && product.sku.trim().length > 0 ? product.sku.trim() : null,
    officialUrl: product.permalink,
    primaryImageUrl: product.images?.[0]?.src ?? null,
    categorySlugs: (product.categories ?? []).map((cat) => cat.slug),
    fetchedAt,
  };
}

export async function runZwoFetchCommand(args: readonly string[]): Promise<number> {
  const maxPagesArg = args.find((arg) => arg.startsWith("--max-pages="));
  const perPageArg = args.find((arg) => arg.startsWith("--per-page="));
  const maxPages = maxPagesArg !== undefined ? Number(maxPagesArg.split("=")[1]) : 5;
  const perPage = perPageArg !== undefined ? Number(perPageArg.split("=")[1]) : 50;

  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 30) {
    console.error("Invalid --max-pages value (must be an integer between 1 and 30).");
    return 1;
  }
  if (!Number.isInteger(perPage) || perPage < 1 || perPage > 100) {
    console.error("Invalid --per-page value (must be an integer between 1 and 100).");
    return 1;
  }

  const outDir = resolve(DEFAULT_INBOX_DIR, "track1-zwo");
  await mkdir(outDir, { recursive: true });

  const allProducts: ZwoStoreProduct[] = [];
  const fetchedAt = new Date().toISOString();

  for (let page = 1; page <= maxPages; page += 1) {
    const url = `https://www.zwoastro.com/wp-json/wc/store/v1/products?per_page=${String(perPage)}&page=${String(page)}`;
    console.log(`[zwo-fetch] GET ${url}`);
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "AstroGearWiki-DataBot/0.1 (+https://astrogearwiki.com; polite-readonly)",
      },
    });

    if (!response.ok) {
      console.error(
        `[zwo-fetch] Stopped on HTTP ${String(response.status)} ${response.statusText} (no bypass attempted).`,
      );
      return 1;
    }

    const batch = (await response.json()) as ZwoStoreProduct[];
    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }
    allProducts.push(...batch);
    if (batch.length < perPage) {
      break;
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 1200));
  }

  const drafts = allProducts.map((product) => mapZwoProductToDraft(product, fetchedAt));
  const rawPath = join(outDir, "_raw-zwo-products.json");
  const draftPath = join(outDir, "_draft-zwo-catalog.json");

  await writeFile(
    rawPath,
    `${JSON.stringify({ fetchedAt, count: allProducts.length, products: allProducts }, null, 2)}\n`,
    "utf8",
  );
  await writeFile(draftPath, `${JSON.stringify({ fetchedAt, count: drafts.length, drafts }, null, 2)}\n`, "utf8");

  console.log(
    `[zwo-fetch] Saved ${String(allProducts.length)} products to ${rawPath} and mapped drafts to ${draftPath}`,
  );
  return 0;
}
