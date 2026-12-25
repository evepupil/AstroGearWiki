"use client";

import * as React from "react";
import Link from "next/link";
import { isLegacyOrClosed, shouldShowBuyButtons } from "@astrogear/catalog/runtime";
import { routeAffiliateLinks } from "@astrogear/astro-core/affiliate";
import { ArchiveIcon, ExternalLinkIcon, GlobeIcon, InfoIcon, ShoppingBagIcon, SparklesIcon } from "lucide-react";
import { useSitePreferences } from "@/components/shell/SitePreferencesProvider";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusPill } from "@/components/ui";
import { getConfiguredAffiliateIds } from "@/lib/affiliate-env";
import { formatItemReferencePrice } from "@/lib/format";
import { getBrandPath, getGearPath } from "@/lib/routes";
import type { Brand, CatalogItem, GeoRegion, Locale, RetailersConfig } from "@/lib/types";

const REGIONS: readonly GeoRegion[] = ["EU", "NA", "UK", "JP"];

export interface EditorialBuyCardLabels {
  readonly buyHeading: string;
  readonly regionLabel: string;
  readonly regionNames: Readonly<Record<GeoRegion, string>>;
  readonly primaryChannel: string;
  readonly secondaryChannel: string;
  readonly directChannel: string;
  readonly checkPriceTemplate: string;
  readonly hpsZeroCommissionNotice: string;
  readonly ukBrexitNotice: string;
  readonly ftcInlineDisclosure: string;
  readonly legacyBannerTitle: string;
  readonly legacyNoticeTemplate: string;
  readonly discontinuedBanner: string;
  readonly recommendedReplacements: string;
  readonly bomAccessoriesHeading: string;
  readonly bomAccessoriesSubtitle: string;
  readonly referencePriceLabel: string;
  readonly viewSpecs: string;
}

export interface EditorialBuyCardProps {
  readonly item: CatalogItem;
  readonly brand?: Brand | undefined;
  readonly retailersConfig: RetailersConfig;
  readonly replacementItems?: readonly CatalogItem[] | undefined;
  readonly locale: Locale;
  readonly labels: EditorialBuyCardLabels;
  readonly recommendedAccessories?: readonly CatalogItem[] | undefined;
  readonly compact?: boolean | undefined;
}

function formatButtonLabel(template: string, storeName: string): string {
  return template.replace("{store}", storeName);
}

export function EditorialBuyCard({
  item,
  brand,
  retailersConfig,
  replacementItems = [],
  locale,
  labels,
  recommendedAccessories,
  compact = false,
}: EditorialBuyCardProps) {
  const { region, setRegion } = useSitePreferences();
  const affiliateIds = React.useMemo(() => getConfiguredAffiliateIds(), []);

  const routed = React.useMemo(
    () =>
      routeAffiliateLinks({
        item,
        brand,
        region,
        retailersConfig,
        affiliateIds,
        recommendedAccessories,
      }),
    [item, brand, region, retailersConfig, affiliateIds, recommendedAccessories],
  );

  const referencePrice = formatItemReferencePrice(item, region, locale);
  const isLegacy =
    isLegacyOrClosed(item.lifecycleStatus) || (brand !== undefined && isLegacyOrClosed(brand.lifecycleStatus));

  if (routed.buyButtonsBlocked || isLegacy || !shouldShowBuyButtons(item)) {
    const cleanNotice = labels.legacyNoticeTemplate
      .replace("{status}", item.lifecycleStatus.replace(/_/g, " "))
      .replace(/\(([^()]*\([^()]*\)[^()]*)\)/g, "$1");
    return (
      <Card variant="subtle" className="border-dashed border-status-legacy-stroke/70">
        <CardHeader className="py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ArchiveIcon className="size-4 text-status-legacy-fg" aria-hidden="true" />
              <span>{item.name}</span>
            </CardTitle>
            <StatusPill tone="legacy" size="sm">
              {labels.legacyBannerTitle}
            </StatusPill>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 pt-4 text-sm">
          <p className="text-muted-foreground">{isLegacy ? cleanNotice : labels.discontinuedBanner}</p>

          {(replacementItems.length > 0 || routed.replacementBrandSlug !== null) && (
            <div className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
              <span className="text-xs font-semibold text-foreground">{labels.recommendedReplacements}</span>
              <div className="flex flex-wrap gap-2">
                {replacementItems.map((rep) => (
                  <Link
                    key={rep.slug}
                    href={getGearPath(rep, locale)}
                    className="inline-flex items-center gap-1 rounded-full border border-input bg-secondary/60 px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand hover:text-brand"
                  >
                    <span>{rep.name}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}
                {routed.replacementBrandSlug !== null && (
                  <Link
                    href={getBrandPath(routed.replacementBrandSlug, locale)}
                    className="inline-flex items-center gap-1 rounded-full border border-brand/40 bg-status-adapter-bg px-3 py-1 text-xs font-medium text-status-adapter-fg transition-colors hover:brightness-95"
                  >
                    <span>{routed.replacementBrandSlug}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  const visibleLinks = routed.links.slice(0, 3);
  const hasVisibleHpsDemoted = visibleLinks.some((link) => link.isZeroCommissionFlagged || link.demoted);

  return (
    <Card>
      <CardHeader className={compact ? "gap-2.5 px-4 py-3.5" : "gap-3"}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-muted-foreground">{brand?.name ?? labels.buyHeading}</span>
            <CardTitle className="text-base">
              <Link href={getGearPath(item, locale)} className="transition-colors hover:text-brand">
                {item.name}
              </Link>
            </CardTitle>
          </div>
          {referencePrice !== null && (
            <Badge variant="outline" className="font-mono tabular-nums">
              {referencePrice}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={labels.regionLabel}>
          <GlobeIcon className="mr-0.5 size-3.5 text-muted-foreground" aria-hidden="true" />
          {REGIONS.map((code) => {
            const active = code === region;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setRegion(code)}
                aria-pressed={active}
                className={
                  active
                    ? "rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-brand-foreground"
                    : "rounded-full border border-input bg-card px-2.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:border-brand hover:text-foreground"
                }
              >
                {code}
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className={compact ? "flex flex-col gap-3 p-4" : "flex flex-col gap-3.5"}>
        <div className="flex flex-col gap-2">
          {visibleLinks.map((link) => {
            const isPrimary = link.buttonRole === "primary";
            const roleLabel =
              link.buttonRole === "primary"
                ? labels.primaryChannel
                : link.buttonRole === "direct"
                  ? labels.directChannel
                  : labels.secondaryChannel;

            return (
              <Button
                key={link.retailerId}
                asChild
                variant={isPrimary ? "brand" : "outline"}
                size={compact ? "sm" : "default"}
                className="w-full justify-between"
              >
                <a href={link.url} target="_blank" rel={link.rel}>
                  <span className="flex items-center gap-2 truncate">
                    <ShoppingBagIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{formatButtonLabel(labels.checkPriceTemplate, link.retailerName)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="text-[11px] opacity-85">{roleLabel}</span>
                    <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                  </span>
                </a>
              </Button>
            );
          })}
        </div>

        {region === "NA" && hasVisibleHpsDemoted && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <InfoIcon className="mt-0.5 size-3.5 shrink-0 text-status-adapter-fg" aria-hidden="true" />
            <span>{labels.hpsZeroCommissionNotice}</span>
          </p>
        )}

        {region === "UK" && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <InfoIcon className="mt-0.5 size-3.5 shrink-0 text-status-adapter-fg" aria-hidden="true" />
            <span>{labels.ukBrexitNotice}</span>
          </p>
        )}

        {routed.accessoryBoostLinks.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <SparklesIcon className="size-3.5 text-brand" aria-hidden="true" />
              <span>{labels.bomAccessoriesHeading}</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {routed.accessoryBoostLinks.slice(0, 4).map((acc) => (
                <a
                  key={`${acc.itemSlug}-${acc.retailerId}`}
                  href={acc.url}
                  target="_blank"
                  rel={acc.rel}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-secondary/40 px-2.5 py-1.5 text-xs transition-colors hover:border-brand"
                >
                  <span className="truncate font-medium text-foreground">{acc.itemName}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-brand">
                    <span>{acc.retailerName}</span>
                    <ExternalLinkIcon className="size-3" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}

        <p className="border-t border-border pt-2.5 text-[11px] leading-4 text-muted-foreground">
          {labels.ftcInlineDisclosure}
        </p>
      </CardContent>
    </Card>
  );
}

export interface KitBuyItemEntry {
  readonly item: CatalogItem;
  readonly brand?: Brand | undefined;
}

export interface BackfocusKitBuyCardProps {
  readonly mainItems: readonly KitBuyItemEntry[];
  readonly accessoryItems: readonly KitBuyItemEntry[];
  readonly retailersConfig: RetailersConfig;
  readonly locale: Locale;
  readonly labels: EditorialBuyCardLabels;
  readonly kitHeading: string;
}

export function BackfocusKitBuyCard({
  mainItems,
  accessoryItems,
  retailersConfig,
  locale,
  labels,
  kitHeading,
}: BackfocusKitBuyCardProps) {
  const { region, setRegion } = useSitePreferences();
  const affiliateIds = React.useMemo(() => getConfiguredAffiliateIds(), []);

  const routedMain = React.useMemo(
    () =>
      mainItems.map(({ item, brand }) => {
        const result = routeAffiliateLinks({
          item,
          brand,
          region,
          retailersConfig,
          affiliateIds,
        });
        return { item, brand, result };
      }),
    [mainItems, region, retailersConfig, affiliateIds],
  );

  const routedAccessories = React.useMemo(
    () =>
      accessoryItems.map(({ item, brand }) => {
        const result = routeAffiliateLinks({
          item,
          brand,
          region,
          retailersConfig,
          affiliateIds,
        });
        return { item, brand, result };
      }),
    [accessoryItems, region, retailersConfig, affiliateIds],
  );

  const hasVisibleHpsDemoted =
    routedMain.some((entry) =>
      entry.result.links.slice(0, 2).some((link) => link.isZeroCommissionFlagged || link.demoted),
    ) ||
    routedAccessories.some((entry) => {
      const top = entry.result.links[0];
      return top !== undefined && (top.isZeroCommissionFlagged || top.demoted);
    });

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShoppingBagIcon className="size-4 text-brand" aria-hidden="true" />
            <span>{kitHeading}</span>
          </CardTitle>
          <div className="flex items-center gap-1" role="group" aria-label={labels.regionLabel}>
            {REGIONS.map((code) => {
              const active = code === region;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setRegion(code)}
                  aria-pressed={active}
                  className={
                    active
                      ? "rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-brand-foreground"
                      : "rounded-full border border-input bg-card px-2.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:border-brand hover:text-foreground"
                  }
                >
                  {code}
                </button>
              );
            })}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {/* High-ticket primary hardware (OTA + Camera + Reducer) */}
        <div className="flex flex-col gap-3">
          {routedMain.map(({ item, brand, result }) => {
            const price = formatItemReferencePrice(item, region, locale);
            const isLegacy =
              isLegacyOrClosed(item.lifecycleStatus) ||
              (brand !== undefined && isLegacyOrClosed(brand.lifecycleStatus));

            return (
              <div key={item.slug} className="flex flex-col gap-2 rounded-lg border border-border bg-secondary/35 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={getGearPath(item, locale)}
                      className="line-clamp-1 text-sm font-semibold text-foreground hover:text-brand"
                    >
                      {item.name}
                    </Link>
                    <span className="text-xs text-muted-foreground">{brand?.name ?? item.brandId}</span>
                  </div>
                  {price !== null && !isLegacy && (
                    <Badge variant="outline" className="shrink-0 font-mono tabular-nums">
                      {price}
                    </Badge>
                  )}
                </div>

                {result.buyButtonsBlocked || isLegacy ? (
                  <StatusPill tone="legacy" size="sm" className="w-fit">
                    {labels.legacyBannerTitle}
                  </StatusPill>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {result.links.slice(0, 2).map((link) => (
                      <Button
                        key={link.retailerId}
                        asChild
                        variant={link.buttonRole === "primary" ? "brand" : "outline"}
                        size="xs"
                        className="flex-1"
                      >
                        <a href={link.url} target="_blank" rel={link.rel}>
                          <span className="truncate">{link.retailerName}</span>
                          <ExternalLinkIcon className="size-3 shrink-0" aria-hidden="true" />
                        </a>
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Spacers, adapters, filters & SVBONY accessory boost */}
        {routedAccessories.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <div className="flex flex-col gap-0.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <SparklesIcon className="size-3.5 text-brand" aria-hidden="true" />
                {labels.bomAccessoriesHeading}
              </span>
              <span className="text-xs text-muted-foreground">{labels.bomAccessoriesSubtitle}</span>
            </div>

            <div className="flex flex-col gap-2">
              {routedAccessories.map(({ item, result }) => {
                const topLink = result.links[0];
                const price = formatItemReferencePrice(item, region, locale);
                if (result.buyButtonsBlocked || !topLink) {
                  return null;
                }
                return (
                  <div
                    key={item.slug}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2"
                  >
                    <div className="min-w-0">
                      <Link
                        href={getGearPath(item, locale)}
                        className="line-clamp-1 text-xs font-medium text-foreground hover:text-brand"
                      >
                        {item.name}
                      </Link>
                      {price !== null && (
                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{price}</span>
                      )}
                    </div>
                    <Button asChild variant="outline" size="xs" className="shrink-0">
                      <a href={topLink.url} target="_blank" rel={topLink.rel}>
                        <span>{topLink.retailerName}</span>
                        <ExternalLinkIcon className="size-3" aria-hidden="true" />
                      </a>
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {region === "NA" && hasVisibleHpsDemoted && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <InfoIcon className="mt-0.5 size-3.5 shrink-0 text-status-adapter-fg" aria-hidden="true" />
            <span>{labels.hpsZeroCommissionNotice}</span>
          </p>
        )}
        {region === "UK" && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <InfoIcon className="mt-0.5 size-3.5 shrink-0 text-status-adapter-fg" aria-hidden="true" />
            <span>{labels.ukBrexitNotice}</span>
          </p>
        )}

        <p className="border-t border-border pt-2.5 text-[11px] leading-4 text-muted-foreground">
          {labels.ftcInlineDisclosure}
        </p>
      </CardContent>
    </Card>
  );
}
