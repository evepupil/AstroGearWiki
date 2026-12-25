import {
  isLegacyOrClosed,
  shouldShowBuyButtons,
  type Brand,
  type CatalogItem,
  type EquipmentCategory,
  type GeoRegion,
  type RetailerProgram,
  type RetailersConfig,
} from "@astrogear/catalog";

export const AFFILIATE_REL_ATTRIBUTE = "sponsored nofollow noopener" as const;

export type AffiliateButtonRole = "primary" | "secondary" | "direct" | "fallback";

export type AffiliateBlockReason = "bankrupt_or_closed_legacy" | "discontinued" | null;

export interface RoutedAffiliateLink {
  readonly retailerId: string;
  readonly retailerName: string;
  readonly url: string;
  readonly rel: typeof AFFILIATE_REL_ATTRIBUTE;
  readonly buttonRole: AffiliateButtonRole;
  readonly priorityRank: number;
  readonly commissionRatePct: number;
  readonly attributionModel: RetailerProgram["attributionModel"];
  readonly isZeroCommissionFlagged: boolean;
  readonly demoted: boolean;
  readonly noteCode: string | null;
}

export interface AccessoryBoostLink {
  readonly itemSlug: string;
  readonly itemName: string;
  readonly category: EquipmentCategory;
  readonly retailerId: string;
  readonly retailerName: string;
  readonly commissionRatePct: number;
  readonly url: string;
  readonly rel: typeof AFFILIATE_REL_ATTRIBUTE;
}

export interface BlockedRetailerNotice {
  readonly retailerId: string;
  readonly retailerName: string;
  readonly reason: string;
}

export interface RouteAffiliateLinksInput {
  readonly item: CatalogItem;
  readonly brand?: Brand | null | undefined;
  readonly region: GeoRegion;
  readonly retailersConfig: RetailersConfig;
  readonly affiliateIds?: Readonly<Record<string, string>> | undefined;
  readonly productUrlsByRetailer?: Readonly<Record<string, string>> | undefined;
  readonly hpsZeroCommissionSlugs?: readonly string[] | undefined;
  readonly recommendedAccessories?: readonly CatalogItem[] | undefined;
}

export interface RoutedAffiliateResult {
  readonly itemSlug: string;
  readonly region: GeoRegion;
  readonly rel: typeof AFFILIATE_REL_ATTRIBUTE;
  readonly buyButtonsBlocked: boolean;
  readonly blockReason: AffiliateBlockReason;
  readonly replacementBrandSlug: string | null;
  readonly replacementItemSlugs: readonly string[];
  readonly replacementHintCode: string | null;
  readonly regionPolicyNoteCode: string | null;
  readonly hasDualButtonNaPair: boolean;
  readonly links: readonly RoutedAffiliateLink[];
  readonly blockedRetailers: readonly BlockedRetailerNotice[];
  readonly accessoryBoostRetailers: readonly {
    readonly retailerId: string;
    readonly retailerName: string;
    readonly commissionRatePct: number;
  }[];
  readonly accessoryBoostLinks: readonly AccessoryBoostLink[];
}

const BRAND_DIRECT_RETAILER_MAP: Readonly<Record<string, string>> = {
  "zwo-direct": "zwo",
  "dwarflab-direct": "dwarflab",
  "unistellar-direct": "unistellar",
  "svbony-direct": "svbony",
};

function isHighTicketCategory(category: EquipmentCategory): boolean {
  return category === "smart_telescope" || category === "ota" || category === "mount";
}

function buildRetailerUrl(
  retailer: RetailerProgram,
  item: CatalogItem,
  affiliateIds?: Readonly<Record<string, string>>,
  productUrlsByRetailer?: Readonly<Record<string, string>>,
): string {
  const explicitUrl = productUrlsByRetailer?.[retailer.id];
  const encodedQuery = encodeURIComponent(item.name);
  const cleanBaseUrl = retailer.baseUrl.replace(/\/+$/, "");

  let baseTargetUrl: string;
  if (explicitUrl !== undefined && explicitUrl.trim() !== "") {
    baseTargetUrl = explicitUrl.trim();
  } else if (retailer.searchUrlTemplate !== undefined && retailer.searchUrlTemplate.trim() !== "") {
    baseTargetUrl = retailer.searchUrlTemplate
      .trim()
      .replace("{baseUrl}", cleanBaseUrl)
      .replace("{query}", encodedQuery);
  } else {
    baseTargetUrl = `${cleanBaseUrl}/search?q=${encodedQuery}`;
  }

  const affiliateId = affiliateIds?.[retailer.id];
  if (affiliateId === undefined || affiliateId.trim() === "" || retailer.affiliateParamTemplate === undefined) {
    return baseTargetUrl;
  }

  const encodedId = encodeURIComponent(affiliateId.trim());
  if (baseTargetUrl.includes("?")) {
    const templateQuery = retailer.affiliateParamTemplate.replace("{url}", "").replace(/^\?/, "");
    return `${baseTargetUrl}&${templateQuery.replace("{affiliateId}", encodedId)}`;
  }
  return retailer.affiliateParamTemplate.replace("{url}", baseTargetUrl).replace("{affiliateId}", encodedId);
}

function isRetailerMatchingItemBrand(retailerId: string, itemBrandId: string): boolean {
  const requiredBrand = BRAND_DIRECT_RETAILER_MAP[retailerId];
  if (requiredBrand === undefined) {
    return true;
  }
  return requiredBrand === itemBrandId;
}

function isZeroCommissionOnRetailer(
  retailer: RetailerProgram,
  item: CatalogItem,
  extraHpsZeroSlugs?: readonly string[],
): boolean {
  if (retailer.zeroCommissionSlugs.includes(item.slug)) {
    return true;
  }
  if (retailer.id === "high-point-scientific" && extraHpsZeroSlugs?.includes(item.slug)) {
    return true;
  }
  const skuHint = item.skuHints?.[retailer.id];
  if (skuHint !== undefined) {
    const normalizedSku = skuHint.toUpperCase();
    for (const prefix of retailer.zeroCommissionSkuPrefixes) {
      if (normalizedSku.startsWith(prefix.toUpperCase())) {
        return true;
      }
    }
  }
  return false;
}

function getRegionPolicyNoteCode(region: GeoRegion): string | null {
  switch (region) {
    case "EU":
      return "EU_ASTROSHOP_FIRST_CLICK_PRIORITY";
    case "NA":
      return "NA_AGENA_HPS_DUAL_BUTTON";
    case "UK":
      return "UK_POST_BREXIT_VAT_AVOIDANCE";
    case "JP":
      return "JP_AMAZON_PRIMARY_RAKUTEN_BLOCKED";
  }
}

function getRegionalSortWeight(
  retailer: RetailerProgram,
  region: GeoRegion,
  item: CatalogItem,
  zeroCommission: boolean,
): number {
  if (zeroCommission) {
    // Demote known 0% commission retailers below commissioned specialty/direct partners.
    return 900 + retailer.priority;
  }

  if (region === "EU") {
    if (retailer.id === "astroshop-eu") {
      return 1;
    }
    if (BRAND_DIRECT_RETAILER_MAP[retailer.id] === item.brandId) {
      return 10 + retailer.priority;
    }
    return 50 + retailer.priority;
  }

  if (region === "NA") {
    if (retailer.id === "agena-astro") {
      return 1;
    }
    if (retailer.id === "high-point-scientific") {
      return 2;
    }
    if (BRAND_DIRECT_RETAILER_MAP[retailer.id] === item.brandId) {
      return 10 + retailer.priority;
    }
    return 30 + retailer.priority;
  }

  if (region === "UK") {
    if (retailer.id === "amazon-uk") {
      return 1;
    }
    if (BRAND_DIRECT_RETAILER_MAP[retailer.id] === item.brandId) {
      return 5 + retailer.priority;
    }
    if (retailer.id === "svbony-direct") {
      return 10;
    }
    return 40 + retailer.priority;
  }

  // JP
  if (retailer.id === "amazon-jp") {
    return 1;
  }
  if (BRAND_DIRECT_RETAILER_MAP[retailer.id] === item.brandId) {
    return 5 + retailer.priority;
  }
  return 40 + retailer.priority;
}

function buildAccessoryBoostSection(
  region: GeoRegion,
  retailersConfig: RetailersConfig,
  recommendedAccessories: readonly CatalogItem[] | undefined,
  affiliateIds?: Readonly<Record<string, string>>,
  productUrlsByRetailer?: Readonly<Record<string, string>>,
): {
  readonly retailers: readonly {
    readonly retailerId: string;
    readonly retailerName: string;
    readonly commissionRatePct: number;
  }[];
  readonly links: readonly AccessoryBoostLink[];
} {
  const blockedIds = new Set(
    retailersConfig.blockedRetailers.filter((b) => b.regions.includes(region)).map((b) => b.id),
  );

  const boostCandidates = retailersConfig.retailers
    .filter((r) => r.regions.includes(region) && r.accessoryBoost && !blockedIds.has(r.id))
    .sort((a, b) => {
      // EU prefers Astroshop (10%) & SVBONY (10%); other regions prioritize SVBONY (10%) then local specialty.
      if (region === "EU") {
        if (a.id === "astroshop-eu") return -1;
        if (b.id === "astroshop-eu") return 1;
      }
      if (a.id === "svbony-direct" && b.id !== "svbony-direct") return -1;
      if (b.id === "svbony-direct" && a.id !== "svbony-direct") return 1;
      if (b.commissionRatePct !== a.commissionRatePct) {
        return b.commissionRatePct - a.commissionRatePct;
      }
      return a.priority - b.priority;
    });

  const retailers = boostCandidates.map((r) => ({
    retailerId: r.id,
    retailerName: r.name,
    commissionRatePct: r.commissionRatePct,
  }));

  const links: AccessoryBoostLink[] = [];
  if (recommendedAccessories !== undefined) {
    for (const acc of recommendedAccessories) {
      if (!shouldShowBuyButtons(acc)) {
        continue;
      }
      if (acc.category !== "optical_accessory" && acc.category !== "filter") {
        continue;
      }
      const bestRetailer = boostCandidates.find(
        (r) => r.supportedCategories.includes(acc.category) && isRetailerMatchingItemBrand(r.id, acc.brandId),
      );
      if (bestRetailer === undefined) {
        continue;
      }
      links.push({
        itemSlug: acc.slug,
        itemName: acc.name,
        category: acc.category,
        retailerId: bestRetailer.id,
        retailerName: bestRetailer.name,
        commissionRatePct: bestRetailer.commissionRatePct,
        url: buildRetailerUrl(bestRetailer, acc, affiliateIds, productUrlsByRetailer),
        rel: AFFILIATE_REL_ATTRIBUTE,
      });
    }
  }

  return { retailers, links };
}

export function routeAffiliateLinks(input: RouteAffiliateLinksInput): RoutedAffiliateResult {
  const { item, brand, region, retailersConfig } = input;

  const blockedRetailers: BlockedRetailerNotice[] = retailersConfig.blockedRetailers
    .filter((entry) => entry.regions.includes(region))
    .map((entry) => ({
      retailerId: entry.id,
      retailerName: entry.name,
      reason: entry.reason,
    }));

  const blockedIds = new Set(blockedRetailers.map((entry) => entry.retailerId));

  const itemIsLegacy = isLegacyOrClosed(item.lifecycleStatus);
  const brandIsLegacy = brand !== undefined && brand !== null && isLegacyOrClosed(brand.lifecycleStatus);

  if (itemIsLegacy || brandIsLegacy) {
    return {
      itemSlug: item.slug,
      region,
      rel: AFFILIATE_REL_ATTRIBUTE,
      buyButtonsBlocked: true,
      blockReason: "bankrupt_or_closed_legacy",
      replacementBrandSlug: brand?.replacementBrandSlug ?? null,
      replacementItemSlugs: item.replacementSlugs,
      replacementHintCode: "AFFILIATE_LEGACY_BRAND_REPLACEMENT_ONLY",
      regionPolicyNoteCode: getRegionPolicyNoteCode(region),
      hasDualButtonNaPair: false,
      links: [],
      blockedRetailers,
      accessoryBoostRetailers: [],
      accessoryBoostLinks: [],
    };
  }

  if (!shouldShowBuyButtons(item)) {
    return {
      itemSlug: item.slug,
      region,
      rel: AFFILIATE_REL_ATTRIBUTE,
      buyButtonsBlocked: true,
      blockReason: "discontinued",
      replacementBrandSlug: brand?.replacementBrandSlug ?? null,
      replacementItemSlugs: item.replacementSlugs,
      replacementHintCode: "AFFILIATE_DISCONTINUED_ITEM_REPLACEMENT",
      regionPolicyNoteCode: getRegionPolicyNoteCode(region),
      hasDualButtonNaPair: false,
      links: [],
      blockedRetailers,
      accessoryBoostRetailers: [],
      accessoryBoostLinks: [],
    };
  }

  const eligible = retailersConfig.retailers.filter((retailer) => {
    if (!retailer.regions.includes(region)) {
      return false;
    }
    if (blockedIds.has(retailer.id)) {
      return false;
    }
    if (!retailer.supportedCategories.includes(item.category)) {
      return false;
    }
    if (retailer.blockedForHighTicketOta && isHighTicketCategory(item.category)) {
      return false;
    }
    if (!isRetailerMatchingItemBrand(retailer.id, item.brandId)) {
      return false;
    }
    return true;
  });

  const scored = eligible
    .map((retailer) => {
      const zeroCommission = isZeroCommissionOnRetailer(retailer, item, input.hpsZeroCommissionSlugs);
      const sortWeight = getRegionalSortWeight(retailer, region, item, zeroCommission);
      return { retailer, zeroCommission, sortWeight };
    })
    .sort((a, b) => {
      if (a.sortWeight !== b.sortWeight) {
        return a.sortWeight - b.sortWeight;
      }
      return a.retailer.id.localeCompare(b.retailer.id);
    });

  const links: RoutedAffiliateLink[] = scored.map((entry, idx) => {
    const { retailer, zeroCommission } = entry;
    let buttonRole: AffiliateButtonRole;
    if (idx === 0) {
      buttonRole = "primary";
    } else if (region === "NA" && retailer.id === "high-point-scientific") {
      buttonRole = "secondary";
    } else if (BRAND_DIRECT_RETAILER_MAP[retailer.id] !== undefined) {
      buttonRole = "direct";
    } else if (idx === 1) {
      buttonRole = "secondary";
    } else {
      buttonRole = "fallback";
    }

    let noteCode: string | null = null;
    if (zeroCommission) {
      noteCode = "HPS_ZERO_COMMISSION_SKU_DEMOTED";
    } else if (retailer.id === "astroshop-eu") {
      noteCode = "EU_FIRST_CLICK_10PCT";
    } else if (retailer.id === "amazon-uk") {
      noteCode = "UK_NO_EU_IMPORT_VAT";
    } else if (retailer.id === "amazon-jp") {
      noteCode = "JP_UNCAPPED_COMMISSION";
    }

    return {
      retailerId: retailer.id,
      retailerName: retailer.name,
      url: buildRetailerUrl(retailer, item, input.affiliateIds, input.productUrlsByRetailer),
      rel: AFFILIATE_REL_ATTRIBUTE,
      buttonRole,
      priorityRank: idx + 1,
      commissionRatePct: zeroCommission ? 0 : retailer.commissionRatePct,
      attributionModel: retailer.attributionModel,
      isZeroCommissionFlagged: zeroCommission,
      demoted: zeroCommission,
      noteCode,
    };
  });

  const hasDualButtonNaPair =
    region === "NA" &&
    links.some((l) => l.retailerId === "agena-astro") &&
    links.some((l) => l.retailerId === "high-point-scientific");

  const accessoryBoost = buildAccessoryBoostSection(
    region,
    retailersConfig,
    input.recommendedAccessories,
    input.affiliateIds,
    input.productUrlsByRetailer,
  );

  return {
    itemSlug: item.slug,
    region,
    rel: AFFILIATE_REL_ATTRIBUTE,
    buyButtonsBlocked: false,
    blockReason: null,
    replacementBrandSlug: null,
    replacementItemSlugs: [],
    replacementHintCode: null,
    regionPolicyNoteCode: getRegionPolicyNoteCode(region),
    hasDualButtonNaPair,
    links,
    blockedRetailers,
    accessoryBoostRetailers: accessoryBoost.retailers,
    accessoryBoostLinks: accessoryBoost.links,
  };
}
