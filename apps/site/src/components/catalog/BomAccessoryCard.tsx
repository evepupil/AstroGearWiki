"use client";

import Link from "next/link";
import { routeAffiliateLinks } from "@astrogear/astro-core/affiliate";
import { isLegacyOrClosed, shouldShowBuyButtons } from "@astrogear/catalog/runtime";
import { ArrowUpRightIcon, ExternalLinkIcon } from "lucide-react";
import { useSitePreferences } from "@/components/shell/SitePreferencesProvider";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui";
import { getConfiguredAffiliateIds } from "@/lib/affiliate-env";
import { formatLengthValue } from "@/lib/format";
import { localizePath } from "@/lib/routes";
import type { Brand, CatalogItem, Locale, RetailersConfig } from "@/lib/types";

export interface BomAccessoryEntry {
  readonly item: CatalogItem;
  readonly href: string;
  readonly typeLabel: string;
}

export interface BomAccessoryCardLabels {
  readonly heading: string;
  readonly subtitle: string;
  readonly checkAtStoreTemplate: string;
  readonly viewSpecs: string;
  readonly ftcInlineDisclosure: string;
  readonly disclosureLinkLabel: string;
}

export interface BomAccessoryCardProps {
  readonly item: CatalogItem;
  readonly brand?: Brand | undefined;
  readonly retailersConfig?: RetailersConfig | undefined;
  readonly accessories: readonly BomAccessoryEntry[];
  readonly locale: Locale;
  readonly labels: BomAccessoryCardLabels;
}

function getAccessoryQuickSpec(accessory: CatalogItem, unitSystem: "metric" | "imperial"): string {
  if (accessory.category === "optical_accessory") {
    const parts = [formatLengthValue(accessory.specs.opticalLengthMm, unitSystem, 1)];
    if (accessory.specs.magnificationFactor !== undefined && accessory.specs.magnificationFactor !== null) {
      parts.unshift(`${String(accessory.specs.magnificationFactor)}×`);
    }
    return parts.join(" · ");
  }
  if (accessory.category === "filter") {
    return formatLengthValue(accessory.specs.thicknessMm, unitSystem, 1);
  }
  return "";
}

export function BomAccessoryCard({ item, brand, retailersConfig, accessories, locale, labels }: BomAccessoryCardProps) {
  const { region, unitSystem } = useSitePreferences();

  if (accessories.length === 0) {
    return null;
  }

  const isLegacyOrRetired =
    isLegacyOrClosed(item.lifecycleStatus) ||
    (brand !== undefined && isLegacyOrClosed(brand.lifecycleStatus)) ||
    !shouldShowBuyButtons(item);

  // On bankrupt_legacy / closed_acquired / discontinued pages (or missing retailersConfig): NEVER render rel="sponsored" or external affiliate links.
  if (isLegacyOrRetired || retailersConfig === undefined) {
    return (
      <Card className="rounded-2xl">
        <CardHeader className="py-3.5">
          <CardTitle className="text-base font-semibold">{labels.heading}</CardTitle>
          <CardDescription className="text-xs">{labels.subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 p-4">
          {accessories.map((entry) => {
            const quickSpec = getAccessoryQuickSpec(entry.item, unitSystem);
            return (
              <Link
                key={entry.item.slug}
                href={entry.href}
                className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm transition-colors hover:border-foreground"
              >
                <span className="min-w-0">
                  <span className="line-clamp-2 font-medium text-foreground">{entry.item.name}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span>{entry.typeLabel}</span>
                    {quickSpec !== "" ? <span className="tabular-nums">· {quickSpec}</span> : null}
                  </span>
                </span>
                <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            );
          })}
        </CardContent>
      </Card>
    );
  }

  const routed = routeAffiliateLinks({
    item,
    brand,
    region,
    retailersConfig,
    affiliateIds: getConfiguredAffiliateIds(),
    recommendedAccessories: accessories.map((entry) => entry.item),
  });

  const boostBySlug = new Map(routed.accessoryBoostLinks.map((boost) => [boost.itemSlug, boost]));

  return (
    <Card className="rounded-2xl">
      <CardHeader className="py-3.5">
        <CardTitle className="text-base font-semibold">{labels.heading}</CardTitle>
        <CardDescription className="text-xs">{labels.subtitle}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-2.5 p-4">
        {accessories.map((entry) => {
          const boost = boostBySlug.get(entry.item.slug);
          const quickSpec = getAccessoryQuickSpec(entry.item, unitSystem);
          return (
            <div
              key={entry.item.slug}
              className="flex flex-col gap-2 rounded-xl border border-border bg-background/60 p-3"
            >
              <div className="min-w-0">
                <Link
                  href={entry.href}
                  className="line-clamp-2 text-sm leading-5 font-medium text-foreground transition-colors hover:underline"
                >
                  {entry.item.name}
                </Link>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span>{entry.typeLabel}</span>
                  {quickSpec !== "" ? <span className="tabular-nums">· {quickSpec}</span> : null}
                </div>
              </div>

              {boost !== undefined ? (
                <a
                  href={boost.url}
                  target="_blank"
                  rel={boost.rel}
                  className="inline-flex w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
                >
                  <span className="break-words">{boost.retailerName}</span>
                  <ExternalLinkIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </a>
              ) : (
                <Link
                  href={entry.href}
                  className="inline-flex w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
                >
                  <span>{labels.viewSpecs}</span>
                  <ArrowUpRightIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              )}
            </div>
          );
        })}
      </CardContent>

      {routed.accessoryBoostLinks.length > 0 ? (
        <CardFooter className="py-2.5 text-[11px] leading-4 text-muted-foreground">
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
      ) : null}
    </Card>
  );
}
