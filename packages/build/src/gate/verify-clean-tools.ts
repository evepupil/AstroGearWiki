import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from "@astrogear/catalog";

export interface CleanToolViolation {
  readonly filePath: string;
  readonly relativePath: string;
  readonly rule: string;
  readonly match: string;
  readonly line: number;
  readonly column: number;
  readonly snippet: string;
}

export interface CleanToolsVerificationResult {
  readonly passed: boolean;
  readonly checkedFiles: readonly string[];
  readonly missingFiles: readonly string[];
  readonly violations: readonly CleanToolViolation[];
}

export interface VerifyCleanToolsOptions {
  readonly outDir: string;
  readonly locales?: readonly Locale[];
  readonly requireAllToolPages?: boolean;
}

const TOOL_SLUGS = ["fov-simulator", "rig-builder"] as const;

interface ForbiddenPatternRule {
  readonly name: string;
  readonly regex: RegExp;
}

const FORBIDDEN_TOOL_PATTERNS: readonly ForbiddenPatternRule[] = [
  {
    name: "rel_sponsored",
    regex: /\brel\s*=\s*["'][^"']*\bsponsored\b[^"']*["']/gi,
  },
  {
    name: "affiliate_domain_astroshop",
    regex: /astroshop\.eu/gi,
  },
  {
    name: "affiliate_domain_agenaastro",
    regex: /agenaastro\.com/gi,
  },
  {
    name: "affiliate_domain_highpointscientific",
    regex: /highpointscientific\.com/gi,
  },
  {
    name: "affiliate_network_awin",
    regex: /awin1\.com/gi,
  },
  {
    name: "affiliate_network_refersion",
    regex: /refersion/gi,
  },
  {
    name: "affiliate_domain_amzn_short",
    regex: /amzn\.to/gi,
  },
  {
    name: "affiliate_domain_amazon",
    regex: /\bamazon\.[a-z]{2,}/gi,
  },
  {
    name: "affiliate_param_tag",
    regex: /(?:[?&]|&amp;)tag=/gi,
  },
  {
    name: "affiliate_param_aff",
    regex: /(?:[?&]|&amp;)aff=/gi,
  },
  {
    name: "affiliate_param_rfsn",
    regex: /(?:[?&]|&amp;)rfsn=/gi,
  },
  {
    name: "affiliate_param_affiliate_id",
    regex: /(?:[?&]|&amp;)affiliate_id=/gi,
  },
  {
    name: "ad_script_adsbygoogle",
    regex: /adsbygoogle/gi,
  },
  {
    name: "ad_script_googlesyndication",
    regex: /googlesyndication/gi,
  },
  {
    name: "ad_script_raptive",
    regex: /\braptive\b/gi,
  },
  {
    name: "ad_script_adthrive",
    regex: /\badthrive\b/gi,
  },
];

function computeLineAndColumn(content: string, index: number): { readonly line: number; readonly column: number } {
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < index; i += 1) {
    if (content.charCodeAt(i) === 10) {
      line += 1;
      lastNewline = i;
    }
  }
  return { line, column: index - lastNewline };
}

function extractSnippet(content: string, index: number, matchLength: number): string {
  const start = Math.max(0, index - 40);
  const end = Math.min(content.length, index + matchLength + 40);
  return content.slice(start, end).replace(/\s+/g, " ").trim();
}

export function scanToolHtmlContent(html: string, filePath: string, relativePath: string): CleanToolViolation[] {
  const violations: CleanToolViolation[] = [];

  for (const rule of FORBIDDEN_TOOL_PATTERNS) {
    rule.regex.lastIndex = 0;
    let match = rule.regex.exec(html);
    while (match !== null) {
      const matchedText = match[0];
      const index = match.index;
      const { line, column } = computeLineAndColumn(html, index);
      violations.push({
        filePath,
        relativePath,
        rule: rule.name,
        match: matchedText,
        line,
        column,
        snippet: extractSnippet(html, index, matchedText.length),
      });
      match = rule.regex.exec(html);
    }
  }

  return violations;
}

const FORBIDDEN_TOOL_CHUNK_PATTERNS: readonly ForbiddenPatternRule[] = [
  {
    name: "js_affiliate_router",
    regex: /\brouteAffiliateLinks\b/g,
  },
  {
    name: "js_rel_sponsored_string",
    regex: /sponsored\s+nofollow\s+noopener/gi,
  },
  {
    name: "js_affiliate_domain_astroshop",
    regex: /astroshop\.eu/gi,
  },
  {
    name: "js_affiliate_domain_agenaastro",
    regex: /agenaastro\.com/gi,
  },
  {
    name: "js_affiliate_domain_highpointscientific",
    regex: /highpointscientific\.com/gi,
  },
  {
    name: "js_affiliate_network_awin",
    regex: /awin1\.com/gi,
  },
  {
    name: "js_affiliate_network_refersion",
    regex: /\brefersion\b/gi,
  },
  {
    name: "js_affiliate_domain_amzn_short",
    regex: /amzn\.to/gi,
  },
  {
    name: "js_ad_script_adsbygoogle",
    regex: /adsbygoogle/gi,
  },
  {
    name: "js_ad_script_googlesyndication",
    regex: /googlesyndication/gi,
  },
  {
    name: "js_ad_script_raptive",
    regex: /\braptive\b/gi,
  },
  {
    name: "js_ad_script_adthrive",
    regex: /\badthrive\b/gi,
  },
];

function extractReferencedChunkRelPaths(html: string): string[] {
  const results = new Set<string>();
  const scriptSrcRegex = /<script\b[^>]*\bsrc\s*=\s*["'](\/?_next\/static\/chunks\/[^"'?#]+\.js)(?:[?#][^"']*)?["']/gi;
  let match = scriptSrcRegex.exec(html);
  while (match !== null) {
    const rawSrc = match[1];
    if (rawSrc !== undefined) {
      results.add(rawSrc.replace(/^\/+/, ""));
    }
    match = scriptSrcRegex.exec(html);
  }
  return Array.from(results);
}

export function scanToolJsChunkContent(
  jsContent: string,
  filePath: string,
  relativePath: string,
): CleanToolViolation[] {
  const violations: CleanToolViolation[] = [];

  for (const rule of FORBIDDEN_TOOL_CHUNK_PATTERNS) {
    rule.regex.lastIndex = 0;
    let match = rule.regex.exec(jsContent);
    while (match !== null) {
      const matchedText = match[0];
      const index = match.index;
      const { line, column } = computeLineAndColumn(jsContent, index);
      violations.push({
        filePath,
        relativePath,
        rule: rule.name,
        match: matchedText,
        line,
        column,
        snippet: extractSnippet(jsContent, index, matchedText.length),
      });
      match = rule.regex.exec(jsContent);
    }
  }

  return violations;
}

export function expectedToolHtmlRelativePaths(locales: readonly Locale[] = SUPPORTED_LOCALES): string[] {
  const paths: string[] = [];
  for (const locale of locales) {
    for (const slug of TOOL_SLUGS) {
      if (locale === DEFAULT_LOCALE) {
        paths.push(join(slug, "index.html"));
      } else {
        paths.push(join(locale, slug, "index.html"));
      }
    }
  }
  return paths;
}

export async function verifyCleanTools(options: VerifyCleanToolsOptions): Promise<CleanToolsVerificationResult> {
  const locales = options.locales ?? SUPPORTED_LOCALES;
  const requireAll = options.requireAllToolPages ?? true;
  const relPaths = expectedToolHtmlRelativePaths(locales);

  const checkedFiles: string[] = [];
  const missingFiles: string[] = [];
  const violations: CleanToolViolation[] = [];
  const referencedChunkRelPaths = new Set<string>();

  for (const relPath of relPaths) {
    const fullPath = join(options.outDir, relPath);
    if (!existsSync(fullPath)) {
      missingFiles.push(relPath.replace(/\\/g, "/"));
      continue;
    }
    const html = await readFile(fullPath, "utf8");
    const normalizedRel = relative(options.outDir, fullPath).replace(/\\/g, "/");
    checkedFiles.push(normalizedRel);
    violations.push(...scanToolHtmlContent(html, fullPath, normalizedRel));

    for (const chunkRel of extractReferencedChunkRelPaths(html)) {
      referencedChunkRelPaths.add(chunkRel);
    }
  }

  for (const chunkRel of referencedChunkRelPaths) {
    const chunkFullPath = join(options.outDir, chunkRel);
    if (!existsSync(chunkFullPath)) {
      continue;
    }
    const jsContent = await readFile(chunkFullPath, "utf8");
    const normalizedRel = relative(options.outDir, chunkFullPath).replace(/\\/g, "/");
    checkedFiles.push(normalizedRel);
    violations.push(...scanToolJsChunkContent(jsContent, chunkFullPath, normalizedRel));
  }

  const passed = violations.length === 0 && (!requireAll || missingFiles.length === 0);
  return {
    passed,
    checkedFiles,
    missingFiles,
    violations,
  };
}
