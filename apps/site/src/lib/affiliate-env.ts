/**
 * Build-time environment variable reader for regional affiliate tracking IDs.
 * Next.js statically inlines explicit `process.env.NEXT_PUBLIC_*` property accesses
 * into the client bundle; unconfigured keys are omitted so outbound retailer links
 * fall back cleanly to valid, tracking-free URLs.
 */

const RAW_AFFILIATE_ENV_ENTRIES: readonly (readonly [string, string | undefined])[] = [
  ["astroshop-eu", process.env["NEXT_PUBLIC_AFFILIATE_ASTROSHOP_EU"]],
  ["svbony-direct", process.env["NEXT_PUBLIC_AFFILIATE_SVBONY_DIRECT"]],
  ["unistellar-direct", process.env["NEXT_PUBLIC_AFFILIATE_UNISTELLAR_DIRECT"]],
  ["dwarflab-direct", process.env["NEXT_PUBLIC_AFFILIATE_DWARFLAB_DIRECT"]],
  ["agena-astro", process.env["NEXT_PUBLIC_AFFILIATE_AGENA_ASTRO"]],
  ["high-point-scientific", process.env["NEXT_PUBLIC_AFFILIATE_HIGH_POINT_SCIENTIFIC"]],
  ["zwo-direct", process.env["NEXT_PUBLIC_AFFILIATE_ZWO_DIRECT"]],
  ["bh-photo", process.env["NEXT_PUBLIC_AFFILIATE_BH_PHOTO"]],
  ["adorama", process.env["NEXT_PUBLIC_AFFILIATE_ADORAMA"]],
  ["amazon-us", process.env["NEXT_PUBLIC_AFFILIATE_AMAZON_US"]],
  ["amazon-uk", process.env["NEXT_PUBLIC_AFFILIATE_AMAZON_UK"]],
  ["amazon-de", process.env["NEXT_PUBLIC_AFFILIATE_AMAZON_DE"]],
  ["amazon-fr", process.env["NEXT_PUBLIC_AFFILIATE_AMAZON_FR"]],
  ["amazon-jp", process.env["NEXT_PUBLIC_AFFILIATE_AMAZON_JP"]],
];

let cachedAffiliateIds: Readonly<Record<string, string>> | null = null;

export function getConfiguredAffiliateIds(): Readonly<Record<string, string>> {
  if (cachedAffiliateIds !== null) {
    return cachedAffiliateIds;
  }
  const map: Record<string, string> = {};
  for (const [retailerId, rawValue] of RAW_AFFILIATE_ENV_ENTRIES) {
    const trimmed = rawValue?.trim();
    if (trimmed !== undefined && trimmed.length > 0) {
      map[retailerId] = trimmed;
    }
  }
  cachedAffiliateIds = map;
  return cachedAffiliateIds;
}
