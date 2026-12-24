"use client";

import Link from "next/link";
import { routeAffiliateLinks, type RoutedAffiliateLink } from "@astrogear/astro-core";
import { isLegacyOrClosed, shouldShowBuyButtons } from "@astrogear/catalog";
import { ArchiveIcon, ArrowRightIcon, ExternalLinkIcon, InfoIcon, ShieldAlertIcon } from "lucide-react";
import { useSitePreferences } from "@/components/shell";
import { Badge, Button, Card, CardContent, CardFooter, CardHeader, CardTitle, StatusPill, cn } from "@/components/ui";
import { formatItemReferencePrice } from "@/lib/format";
import { localizePath } from "@/lib/i18n";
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
  readonly retailersConfig: RetailersConfig;
  readonly replacementItems: readonly ReplacementLinkEntry[];
  readonly categoryHref: string;
  readonly locale: Locale;
  readonly labels: RegionalBuyCardLabels;
}

function formatAffiliateButtonText(template: string, storeName: string): string {
  return template.replace("{store}", storeName);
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
      <Card className="border-dashed border-status-legacy-stroke bg-status-legacy-bg/60">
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
                  className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs text-muted-foreground">{replacement.brandName}</span>
                    <span className="line-clamp-2 leading-5">{replacement.name}</span>
                  </span>
                  <ArrowRightIcon className="size-4 shrink-0 text-brand" aria-hidden="true" />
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

  const routed = routeAffiliateLinks({
    item,
    brand,
    region,
    retailersConfig,
  });

  if (routed.buyButtonsBlocked) {
    return null;
  }

  const referencePrice = formatItemReferencePrice(item, region, locale);
  const hasHpsDemoted = routed.links.some((link) => link.isZeroCommissionFlagged || link.demoted);
  const visibleLinks = routed.links.slice(0, 4);

  return (
    <Card>
      <CardHeader className="gap-3 py-4">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base font-semibold">{labels.buyHeading}</CardTitle>
          {referencePrice !== null ? (
            <span className="font-mono text-base font-semibold text-foreground tabular-nums">{referencePrice}</span>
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
                    ? "bg-brand font-semibold text-brand-foreground shadow-pill"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {labels.regionShort[code]}
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-2.5 p-4">
        {visibleLinks.map((link) => {
          const roleBadge = getRoleBadgeText(link, labels);
          const isPrimary = link.buttonRole === "primary";
          return (
            <div key={link.retailerId} className="flex flex-col gap-1">
              <Button
                asChild
                variant={isPrimary ? "brand" : "outline"}
                size="lg"
                className={cn("w-full justify-between px-3.5", link.demoted && "opacity-75")}
              >
                <a href={link.url} target="_blank" rel={link.rel}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate">
                      {formatAffiliateButtonText(labels.affiliateButtonTemplate, link.retailerName)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {roleBadge !== null && !link.demoted ? (
                      <Badge variant={isPrimary ? "secondary" : "outline"} className="px-2 py-0 text-[var(--text-2xs)]">
                        {roleBadge}
                      </Badge>
                    ) : null}
                    <ExternalLinkIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  </span>
                </a>
              </Button>
            </div>
          );
        })}

        {region === "NA" && hasHpsDemoted ? (
          <div className="mt-1 flex items-start gap-2 rounded-md border border-status-adapter-stroke/40 bg-status-adapter-bg/70 px-3 py-2 text-xs leading-4 text-status-adapter-fg">
            <InfoIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{labels.hpsZeroCommissionNotice}</span>
          </div>
        ) : null}

        {region === "UK" ? (
          <div className="mt-1 flex items-start gap-2 rounded-md border border-status-adapter-stroke/40 bg-status-adapter-bg/70 px-3 py-2 text-xs leading-4 text-status-adapter-fg">
            <ShieldAlertIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{labels.ukBrexitNotice}</span>
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="flex-col items-start gap-1 py-3 text-[var(--text-2xs)] leading-4 text-muted-foreground">
        <p>
          {labels.ftcInlineDisclosure}{" "}
          <Link href={localizePath(locale, "/disclosure")} className="font-medium text-brand hover:underline">
            {labels.disclosureLinkLabel}
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
