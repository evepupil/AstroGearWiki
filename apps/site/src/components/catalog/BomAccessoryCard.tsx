"use client";

import Link from "next/link";
import { routeAffiliateLinks } from "@astrogear/astro-core";
import { isLegacyOrClosed, shouldShowBuyButtons } from "@astrogear/catalog";
import { ArrowUpRightIcon, ExternalLinkIcon, WrenchIcon } from "lucide-react";
import { useSitePreferences } from "@/components/shell";
import { Badge, Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui";
import { formatLengthValue } from "@/lib/format";
import { localizePath } from "@/lib/i18n";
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
  readonly retailersConfig: RetailersConfig;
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

  // On bankrupt_legacy / closed_acquired / discontinued pages: NEVER render rel="sponsored" or external affiliate links.
  if (isLegacyOrRetired) {
    return (
      <Card>
        <CardHeader className="py-3.5">
          <CardTitle className="flex items-center gap-1.5 text-base font-semibold">
            <WrenchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>{labels.heading}</span>
          </CardTitle>
          <CardDescription className="text-xs">{labels.subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 p-4">
          {accessories.map((entry) => {
            const quickSpec = getAccessoryQuickSpec(entry.item, unitSystem);
            return (
              <Link
                key={entry.item.slug}
                href={entry.href}
                className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-border bg-secondary/40 px-3 py-2 text-sm transition-colors hover:border-brand hover:bg-secondary"
              >
                <span className="min-w-0">
                  <span className="line-clamp-2 font-medium text-foreground">{entry.item.name}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span>{entry.typeLabel}</span>
                    {quickSpec !== "" ? <span className="font-mono tabular-nums">· {quickSpec}</span> : null}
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
    recommendedAccessories: accessories.map((entry) => entry.item),
  });

  const boostBySlug = new Map(routed.accessoryBoostLinks.map((boost) => [boost.itemSlug, boost]));

  return (
    <Card>
      <CardHeader className="py-3.5">
        <CardTitle className="flex items-center gap-1.5 text-base font-semibold">
          <WrenchIcon className="size-4 shrink-0 text-brand" aria-hidden="true" />
          <span>{labels.heading}</span>
        </CardTitle>
        <CardDescription className="text-xs">{labels.subtitle}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-2.5 p-4">
        {accessories.map((entry) => {
          const boost = boostBySlug.get(entry.item.slug);
          const quickSpec = getAccessoryQuickSpec(entry.item, unitSystem);
          return (
            <div
              key={entry.item.slug}
              className="flex flex-col gap-2 rounded-lg border border-border bg-secondary/35 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={entry.href}
                    className="line-clamp-2 text-sm leading-5 font-medium text-foreground transition-colors hover:text-brand"
                  >
                    {entry.item.name}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="px-2 py-0 text-[var(--text-2xs)]">
                      {entry.typeLabel}
                    </Badge>
                    {quickSpec !== "" ? (
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">{quickSpec}</span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {boost !== undefined ? (
                  <Button asChild variant="outline" size="xs" className="flex-1 justify-between">
                    <a href={boost.url} target="_blank" rel={boost.rel}>
                      <span className="truncate">
                        {labels.checkAtStoreTemplate.replace("{store}", boost.retailerName)}
                      </span>
                      <ExternalLinkIcon className="size-3 shrink-0" aria-hidden="true" />
                    </a>
                  </Button>
                ) : (
                  <Button asChild variant="outline" size="xs" className="flex-1 justify-between">
                    <Link href={entry.href}>
                      <span>{labels.viewSpecs}</span>
                      <ArrowUpRightIcon className="size-3 shrink-0" aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>

      {routed.accessoryBoostLinks.length > 0 ? (
        <CardFooter className="py-2.5 text-[var(--text-2xs)] leading-4 text-muted-foreground">
          <p>
            {labels.ftcInlineDisclosure}{" "}
            <Link href={localizePath(locale, "/disclosure")} className="font-medium text-brand hover:underline">
              {labels.disclosureLinkLabel}
            </Link>
          </p>
        </CardFooter>
      ) : null}
    </Card>
  );
}
