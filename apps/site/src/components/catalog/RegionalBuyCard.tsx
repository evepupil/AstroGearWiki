"use client";

import Link from "next/link";
import { routeAffiliateLinks, type RoutedAffiliateLink } from "@astrogear/astro-core/affiliate";
import { isLegacyOrClosed, shouldShowBuyButtons } from "@astrogear/catalog/runtime";
import { ArchiveIcon, ArrowRightIcon, ExternalLinkIcon, InfoIcon, ShieldAlertIcon } from "lucide-react";
import { useSitePreferences } from "@/components/shell/SitePreferencesProvider";
import { Button, Card, CardContent, CardFooter, CardHeader, CardTitle, StatusPill, cn } from "@/components/ui";
import { getConfiguredAffiliateIds } from "@/lib/affiliate-env";
import { formatItemReferencePrice } from "@/lib/format";
import { localizePath } from "@/lib/routes";
import type { Brand, CatalogItem, GeoRegion, Locale, RetailersConfig } from "@/lib/types";

const REGIONS: readonly GeoRegion[] = ["EU", "NA", "UK", "JP"];

export interface ReplacementLinkEntry {
  readonly slug: string;
  readonly name: string;
  readonly href: string;
  readonly brandName: string;
}

export interface RegionalBuyCardLabels {
  readonly buyHeading: string;
  readonly regionLabel: string;
  readonly regionShort: Readonly<Record<GeoRegion, string>>;
  readonly regionFull: Readonly<Record<GeoRegion, string>>;
  readonly priceLabel: string;
  readonly primaryChannel: string;
  readonly secondaryChannel: string;
  readonly directChannel: string;
  readonly affiliateButtonTemplate: string;
  readonly hpsZeroCommissionNotice: string;
  readonly ukBrexitNotice: string;
  readonly legacyBannerTitle: string;
  readonly discontinuedBanner: string;
  readonly recommendedReplacements: string;
  readonly browseCategoryLabel: string;
  readonly ftcInlineDisclosure: string;
  readonly disclosureLinkLabel: string;
}

export interface RegionalBuyCardProps {
  readonly item: CatalogItem;
  readonly brand?: Brand | undefined;
  readonly retailersConfig?: RetailersConfig | undefined;
  readonly replacementItems: readonly ReplacementLinkEntry[];
  readonly categoryHref: string;
  readonly locale: Locale;
  readonly labels: RegionalBuyCardLabels;
}

function getRoleBadgeText(link: RoutedAffiliateLink, labels: RegionalBuyCardLabels): string | null {
  if (link.buttonRole === "primary") {
    return labels.primaryChannel;
  }
  if (link.buttonRole === "direct") {
    return labels.directChannel;
  }
  if (link.buttonRole === "secondary") {
    return labels.secondaryChannel;
  }
  return null;
}

export function RegionalBuyCard({
  item,
  brand,
  retailersConfig,
  replacementItems,
  categoryHref,
  locale,
  labels,
}: RegionalBuyCardProps) {
  const { region, setRegion } = useSitePreferences();

  const isLegacy =
    isLegacyOrClosed(item.lifecycleStatus) || (brand !== undefined && isLegacyOrClosed(brand.lifecycleStatus));
  const isBlocked = isLegacy || !shouldShowBuyButtons(item);

  // Hard gate: never render any buy button or rel="sponsored" link for bankrupt_legacy / closed_acquired / discontinued
  if (isBlocked) {
    return (
      <Card className="rounded-2xl border-dashed border-status-legacy-stroke bg-status-legacy-bg/60">
        <CardHeader className="py-3.5">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-1.5 text-base font-semibold">
              <ArchiveIcon className="size-4 shrink-0 text-status-legacy-fg" aria-hidden="true" />
              <span>{isLegacy ? labels.legacyBannerTitle : labels.recommendedReplacements}</span>
            </CardTitle>
            <StatusPill tone={isLegacy ? "legacy" : "caution"} size="sm">
              {isLegacy ? labels.legacyBannerTitle : labels.recommendedReplacements}
            </StatusPill>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-3 p-4">
          <p className="text-xs leading-5 text-muted-foreground">
            {isLegacy ? labels.recommendedReplacements : labels.discontinuedBanner}
          </p>

          {replacementItems.length > 0 ? (
            <div className="flex flex-col gap-2">
              {replacementItems.map((replacement) => (
                <Link
                  key={replacement.slug}
                  href={replacement.href}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-foreground"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs text-muted-foreground">{replacement.brandName}</span>
                    <span className="line-clamp-2 leading-5">{replacement.name}</span>
                  </span>
                  <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              ))}
            </div>
          ) : (
            <Button asChild variant="outline" className="w-full justify-between">
              <Link href={categoryHref}>
                <span>{labels.browseCategoryLabel}</span>
                <ArrowRightIcon className="size-4 shrink-0" aria-hidden="true" />
              </Link>
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  if (retailersConfig === undefined) {
    return null;
  }

  const routed = routeAffiliateLinks({
    item,
    brand,
    region,
    retailersConfig,
    affiliateIds: getConfiguredAffiliateIds(),
  });

  if (routed.buyButtonsBlocked) {
    return null;
  }

  const referencePrice = formatItemReferencePrice(item, region, locale);
  const visibleLinks = routed.links.slice(0, 4);
  const hasHpsDemoted = visibleLinks.some((link) => link.isZeroCommissionFlagged || link.demoted);

  return (
    <Card className="rounded-2xl">
      <CardHeader className="gap-3 py-4">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base font-semibold">{labels.buyHeading}</CardTitle>
          {referencePrice !== null ? (
            <span className="text-base font-semibold text-foreground tabular-nums">{referencePrice}</span>
          ) : null}
        </div>

        <div
          role="group"
          aria-label={labels.regionLabel}
          className="grid grid-cols-4 gap-1 rounded-full border border-input bg-secondary p-1"
        >
          {REGIONS.map((code) => {
            const active = region === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                title={labels.regionFull[code]}
                onClick={() => setRegion(code)}
                className={cn(
                  "rounded-full px-2 py-1 text-xs leading-4 font-medium transition-colors",
                  active
                    ? "bg-card font-semibold text-foreground shadow-pill"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {labels.regionShort[code]}
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-2 p-4">
        {visibleLinks.map((link) => {
          const roleBadge = getRoleBadgeText(link, labels);
          const isPrimary = link.buttonRole === "primary";
          return (
            <a
              key={link.retailerId}
              href={link.url}
              target="_blank"
              rel={link.rel}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                isPrimary
                  ? "border-transparent bg-primary text-primary-foreground hover:opacity-90"
                  : "border-input bg-card text-foreground hover:border-foreground hover:bg-secondary/50",
                link.demoted && "opacity-75",
              )}
            >
              <span className="flex min-w-0 flex-col">
                <span className="text-sm leading-5 font-semibold break-words">{link.retailerName}</span>
                {roleBadge !== null && !link.demoted ? (
                  <span
                    className={cn(
                      "text-[11px] leading-4",
                      isPrimary ? "text-primary-foreground/80" : "text-muted-foreground",
                    )}
                  >
                    {roleBadge}
                  </span>
                ) : null}
              </span>
              <ExternalLinkIcon className="size-4 shrink-0 opacity-80" aria-hidden="true" />
            </a>
          );
        })}

        {region === "NA" && hasHpsDemoted ? (
          <div className="mt-1 flex items-start gap-2 rounded-lg border border-border bg-secondary/60 px-3 py-2 text-xs leading-4 text-muted-foreground">
            <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{labels.hpsZeroCommissionNotice}</span>
          </div>
        ) : null}

        {region === "UK" ? (
          <div className="mt-1 flex items-start gap-2 rounded-lg border border-border bg-secondary/60 px-3 py-2 text-xs leading-4 text-muted-foreground">
            <ShieldAlertIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{labels.ukBrexitNotice}</span>
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="flex-col items-start gap-1 py-3 text-[11px] leading-4 text-muted-foreground">
        <p>
          {labels.ftcInlineDisclosure}{" "}
          <Link
            href={localizePath(locale, "/disclosure")}
            className="font-medium text-foreground underline underline-offset-2"
          >
            {labels.disclosureLinkLabel}
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
