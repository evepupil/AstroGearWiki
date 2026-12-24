import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DEFAULT_INBOX_DIR } from "../lib/inbox-loader.js";

const ALLOWED_TRACK2_HOSTS = new Set([
  "www.sharpstar-optics.com",
  "sharpstar-optics.com",
  "dwarflab.com",
  "www.dwarflab.com",
  "www.svbony.com",
  "svbony.com",
  "www.unistellar.com",
  "unistellar.com",
  "www.seestar.cn",
  "seestar.cn",
]);

export interface HtmlFetchSnapshot {
  readonly url: string;
  readonly host: string;
  readonly fetchedAt: string;
  readonly status: number;
  readonly title: string | null;
  readonly metaDescription: string | null;
  readonly textLength: number;
}

export function extractHtmlMetadata(html: string): {
  readonly title: string | null;
  readonly metaDescription: string | null;
} {
  const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(html);
  const descMatch = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["'][^>]*>/i.exec(html);
  return {
    title: titleMatch?.[1]?.trim() ?? null,
    metaDescription: descMatch?.[1]?.trim() ?? null,
  };
}

export async function runHtmlFetchCommand(args: readonly string[]): Promise<number> {
  const urls = args.filter((arg) => arg.startsWith("https://"));
  if (urls.length === 0) {
    console.log("Usage: pnpm wiki html-fetch https://www.sharpstar-optics.com/... [more https URLs]");
    console.log(`Allowed Track 2 public HTML hosts: ${Array.from(ALLOWED_TRACK2_HOSTS).join(", ")}`);
    return 0;
  }

  const outDir = resolve(DEFAULT_INBOX_DIR, "track2-html");
  await mkdir(outDir, { recursive: true });

  const snapshots: HtmlFetchSnapshot[] = [];
  for (let index = 0; index < urls.length; index += 1) {
    const rawUrl = urls[index];
    if (rawUrl === undefined) {
      continue;
    }
    const parsed = new URL(rawUrl);
    if (!ALLOWED_TRACK2_HOSTS.has(parsed.hostname.toLowerCase())) {
      console.error(
        `[html-fetch] Refused host "${parsed.hostname}": Track 2 allows only public HTML hosts (${Array.from(ALLOWED_TRACK2_HOSTS).join(", ")}). Use Track 3 PDF curation for 403/protected hosts.`,
      );
      return 1;
    }

    if (index > 0) {
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 1500));
    }

    console.log(`[html-fetch] Polite GET ${rawUrl}`);
    const response = await fetch(rawUrl, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "AstroGearWiki-DataBot/0.1 (+https://astrogearwiki.com; polite-readonly)",
      },
    });

    if (response.status === 403 || response.status === 429) {
      console.error(
        `[html-fetch] Received HTTP ${String(response.status)} from ${parsed.hostname}. Aborting immediately without bypass; switch to Track 3 official PDF curation.`,
      );
      return 1;
    }

    if (!response.ok) {
      console.error(`[html-fetch] HTTP ${String(response.status)} ${response.statusText} for ${rawUrl}`);
      return 1;
    }

    const html = await response.text();
    const meta = extractHtmlMetadata(html);
    snapshots.push({
      url: rawUrl,
      host: parsed.hostname,
      fetchedAt: new Date().toISOString(),
      status: response.status,
      title: meta.title,
      metaDescription: meta.metaDescription,
      textLength: html.length,
    });
  }

  const outPath = join(outDir, "_html-snapshots.json");
  await writeFile(outPath, `${JSON.stringify({ count: snapshots.length, snapshots }, null, 2)}\n`, "utf8");
  console.log(`[html-fetch] Saved ${String(snapshots.length)} public HTML metadata snapshots to ${outPath}`);
  return 0;
}
