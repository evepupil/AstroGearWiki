"use client";

import * as React from "react";
import Link from "next/link";
import { isLegacyOrClosed } from "@astrogear/catalog/runtime";
import {
  ArrowLeftRightIcon,
  CompassIcon,
  PlusIcon,
  RotateCcwIcon,
  ScaleIcon,
  SlidersHorizontalIcon,
  WrenchIcon,
  XIcon,
} from "lucide-react";
import { ProductTile } from "@/components/catalog/ProductTile";
import { useSitePreferences } from "@/components/shell/SitePreferencesProvider";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusPill,
  Switch,
} from "@/components/ui";
import { getGearPath } from "@/lib/routes";
import type { Brand, CatalogItem, EquipmentCategory, InterfacePort, Locale } from "@/lib/types";
import { buildCompareSpecRows, buildFovLinkForItems, buildRigLinkForItems, type CompareLabels } from "./compare-specs";

const CATEGORY_ORDER: readonly EquipmentCategory[] = [
  "smart_telescope",
  "ota",
  "mount",
  "camera",
  "optical_accessory",
  "filter",
];

const DEFAULT_SLUGS_BY_CATEGORY: Readonly<Record<EquipmentCategory, readonly string[]>> = {
  smart_telescope: ["zwo-seestar-s50", "dwarflab-dwarf-3"],
  ota: ["askar-fra400", "william-optics-redcat-51-wifd"],
  mount: ["zwo-am5n", "sky-watcher-wave-150i"],
  camera: ["zwo-asi2600mc-pro", "zwo-asi533mc-pro"],
  optical_accessory: ["askar-fra400-07x-reducer", "william-optics-flat6aiii-08x"],
  filter: ["optolong-l-extreme-2in", "chroma-ha-3nm-36mm"],
};

export interface DynamicCompareUiLabels {
  readonly selectItemsHint: string;
  readonly addToCompare: string;
  readonly removeFromCompare: string;
  readonly maxCompareReached: string;
  readonly onlyDifferences: string;
  readonly showAllRows: string;
  readonly reset: string;
  readonly viewDetails: string;
  readonly openInFov: string;
  readonly openInRig: string;
  readonly metricShort: string;
  readonly imperialShort: string;
  readonly unitSystem: string;
  readonly specColumnLabel: string;
  readonly noDifferencesFound: string;
  readonly legacyNoticeShort: string;
  readonly ariaCategoriesLabel: string;
  readonly compareLabels: CompareLabels;
}

export interface DynamicCompareClientProps {
  readonly locale: Locale;
  readonly allItems: readonly CatalogItem[];
  readonly brands: readonly Brand[];
  readonly interfacePorts: readonly InterfacePort[];
  readonly initialSlugs?: readonly string[] | undefined;
  readonly uiLabels: DynamicCompareUiLabels;
}

function resolveInitialSelection(
  rawSlugs: readonly string[],
  itemsBySlug: ReadonlyMap<string, CatalogItem>,
): {
  readonly category: EquipmentCategory;
  readonly slugs: string[];
} {
  const validItems: CatalogItem[] = [];
  for (const slug of rawSlugs) {
    const cleaned = slug.trim().toLowerCase();
    const item = itemsBySlug.get(cleaned);
    if (item && !validItems.some((existing) => existing.slug === item.slug)) {
      validItems.push(item);
    }
    if (validItems.length >= 4) {
      break;
    }
  }

  if (validItems.length > 0) {
    const category = validItems[0]?.category ?? "smart_telescope";
    const sameCategory = validItems.filter((item) => item.category === category);
    return {
      category,
      slugs: sameCategory.map((item) => item.slug),
    };
  }

  return {
    category: "smart_telescope",
    slugs: [...DEFAULT_SLUGS_BY_CATEGORY.smart_telescope],
  };
}

const urlSearchListeners = new Set<() => void>();

function notifyUrlSearchListeners(): void {
  for (const listener of urlSearchListeners) {
    listener();
  }
}

function subscribeUrlSearch(listener: () => void): () => void {
  urlSearchListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      urlSearchListeners.delete(listener);
    };
  }
  const onPopState = () => {
    notifyUrlSearchListeners();
  };
  window.addEventListener("popstate", onPopState);
  return () => {
    urlSearchListeners.delete(listener);
    window.removeEventListener("popstate", onPopState);
  };
}

function getClientUrlSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function getServerUrlSearch(): string {
  return "";
}

export function DynamicCompareClient({
  locale,
  allItems,
  brands,
  interfacePorts,
  initialSlugs,
  uiLabels,
}: DynamicCompareClientProps) {
  const { unitSystem, toggleUnitSystem, region } = useSitePreferences();

  const itemsBySlug = React.useMemo(() => new Map(allItems.map((item) => [item.slug, item])), [allItems]);
  const brandsById = React.useMemo(() => new Map(brands.map((b) => [b.id, b])), [brands]);
  const portsById = React.useMemo(() => new Map(interfacePorts.map((p) => [p.id, p])), [interfacePorts]);

  const urlSearch = React.useSyncExternalStore(subscribeUrlSearch, getClientUrlSearch, getServerUrlSearch);

  const derivedFromUrl = React.useMemo(() => {
    if (urlSearch !== "") {
      const params = new URLSearchParams(urlSearch);
      const itemsParam = params.get("items");
      if (itemsParam) {
        return resolveInitialSelection(itemsParam.split(","), itemsBySlug);
      }
    }
    return resolveInitialSelection(initialSlugs ?? [], itemsBySlug);
  }, [urlSearch, initialSlugs, itemsBySlug]);

  const [overrideSelection, setOverrideSelection] = React.useState<{
    readonly category: EquipmentCategory;
    readonly slugs: string[];
  } | null>(null);
  const [onlyDifferences, setOnlyDifferences] = React.useState(false);
  const [addCandidate, setAddCandidate] = React.useState<string>("");

  const category = overrideSelection?.category ?? derivedFromUrl.category;
  const selectedSlugs = overrideSelection?.slugs ?? derivedFromUrl.slugs;

  const commitSelection = React.useCallback((nextCategory: EquipmentCategory, nextSlugs: string[]) => {
    setOverrideSelection({ category: nextCategory, slugs: nextSlugs });
    if (typeof window === "undefined") {
      return;
    }
    const url = new URL(window.location.href);
    if (nextSlugs.length > 0) {
      url.searchParams.set("items", nextSlugs.join(","));
    } else {
      url.searchParams.delete("items");
    }
    window.history.replaceState(null, "", url.toString());
    notifyUrlSearchListeners();
  }, []);

  // Default dropdowns strictly exclude bankrupt_legacy / closed_acquired / discontinued items;
  // only items explicitly loaded via URL remain visible in their own slot for backward compatibility.
  const activeCategoryItems = React.useMemo(() => {
    return allItems
      .filter((item) => item.category === category && item.lifecycleStatus === "active")
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allItems, category]);

  const selectedItems = React.useMemo(() => {
    const resolved: CatalogItem[] = [];
    for (const slug of selectedSlugs) {
      const item = itemsBySlug.get(slug);
      if (item && item.category === category) {
        resolved.push(item);
      }
    }
    return resolved;
  }, [selectedSlugs, category, itemsBySlug]);

  const availableToAdd = React.useMemo(() => {
    const selectedSet = new Set(selectedSlugs);
    return activeCategoryItems.filter((item) => !selectedSet.has(item.slug));
  }, [activeCategoryItems, selectedSlugs]);

  const handleCategoryChange = (nextCategory: EquipmentCategory) => {
    const defaults = DEFAULT_SLUGS_BY_CATEGORY[nextCategory].filter(
      (s) => itemsBySlug.get(s)?.lifecycleStatus === "active",
    );
    const fallback =
      defaults.length >= 2
        ? [...defaults]
        : allItems
            .filter((item) => item.category === nextCategory && item.lifecycleStatus === "active")
            .slice(0, 2)
            .map((item) => item.slug);
    setAddCandidate("");
    commitSelection(nextCategory, fallback);
  };

  const handleReplaceSlot = (index: number, nextSlug: string) => {
    if (selectedSlugs.includes(nextSlug)) {
      return;
    }
    const next = selectedSlugs.slice();
    next[index] = nextSlug;
    commitSelection(category, next);
  };

  const handleAddItem = (slug: string) => {
    if (!slug || selectedSlugs.length >= 4 || selectedSlugs.includes(slug)) {
      return;
    }
    const next = [...selectedSlugs, slug];
    setAddCandidate("");
    commitSelection(category, next);
  };

  const handleRemoveSlot = (slug: string) => {
    if (selectedSlugs.length <= 2) {
      return;
    }
    const next = selectedSlugs.filter((entry) => entry !== slug);
    commitSelection(category, next);
  };

  const handleReset = () => {
    const defaults = [...DEFAULT_SLUGS_BY_CATEGORY[category]];
    setOnlyDifferences(false);
    commitSelection(category, defaults);
  };

  const specRows = React.useMemo(
    () =>
      buildCompareSpecRows({
        items: selectedItems,
        brandsById,
        portsById,
        unitSystem,
        region,
        locale,
        labels: uiLabels.compareLabels,
      }),
    [selectedItems, brandsById, portsById, unitSystem, region, locale, uiLabels.compareLabels],
  );

  const visibleRows = React.useMemo(
    () => (onlyDifferences ? specRows.filter((row) => row.hasDifference) : specRows),
    [onlyDifferences, specRows],
  );

  const fovHref = React.useMemo(() => buildFovLinkForItems(selectedItems, locale), [selectedItems, locale]);
  const rigHref = React.useMemo(() => buildRigLinkForItems(selectedItems, locale), [selectedItems, locale]);

  return (
    <div className="flex flex-col gap-5">
      {/* Category selector & control toolbar */}
      <Card variant="workbench">
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ArrowLeftRightIcon className="size-4 text-brand" aria-hidden="true" />
              <CardTitle className="text-base">{uiLabels.selectItemsHint}</CardTitle>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="pill-sm" onClick={toggleUnitSystem}>
                <ScaleIcon className="size-3.5" aria-hidden="true" />
                <span>
                  {uiLabels.unitSystem}: {unitSystem === "metric" ? uiLabels.metricShort : uiLabels.imperialShort}
                </span>
              </Button>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-input bg-card px-3 py-1 text-xs font-medium text-foreground">
                <Switch checked={onlyDifferences} onCheckedChange={setOnlyDifferences} size="sm" />
                <span>{uiLabels.onlyDifferences}</span>
              </label>
              <Button variant="ghost" size="pill-sm" onClick={handleReset}>
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                <span>{uiLabels.reset}</span>
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label={uiLabels.ariaCategoriesLabel}>
            {CATEGORY_ORDER.map((cat) => {
              const active = cat === category;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleCategoryChange(cat)}
                  className={
                    active
                      ? "rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-pill transition-colors"
                      : "rounded-full border border-input bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-foreground"
                  }
                >
                  {uiLabels.compareLabels.categoryLabels[cat]}
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          {/* Active comparison slots (2-4 items) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {selectedItems.map((item, idx) => {
              const isLegacy = isLegacyOrClosed(item.lifecycleStatus);
              return (
                <div
                  key={`${item.slug}-${String(idx)}`}
                  className="flex flex-col gap-2 rounded-lg border border-border bg-secondary/40 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground tabular-nums">#{idx + 1}</span>
                    <div className="flex items-center gap-1.5">
                      {isLegacy && (
                        <StatusPill tone="legacy" size="sm">
                          {uiLabels.compareLabels.lifecycleLabels[item.lifecycleStatus]}
                        </StatusPill>
                      )}
                      {selectedItems.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSlot(item.slug)}
                          aria-label={`${uiLabels.removeFromCompare}: ${item.name}`}
                          className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        >
                          <XIcon className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                  <Select value={item.slug} onValueChange={(val) => handleReplaceSlot(idx, val)}>
                    <SelectTrigger className="w-full" size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {item.lifecycleStatus !== "active" ? (
                        <SelectItem key={item.slug} value={item.slug}>
                          {item.name} ({uiLabels.compareLabels.lifecycleLabels[item.lifecycleStatus]})
                        </SelectItem>
                      ) : null}
                      {activeCategoryItems.map((candidate) => {
                        const disabled = selectedSlugs.includes(candidate.slug) && candidate.slug !== item.slug;
                        return (
                          <SelectItem key={candidate.slug} value={candidate.slug} disabled={disabled}>
                            {candidate.name}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}

            {selectedItems.length < 4 && availableToAdd.length > 0 && (
              <div className="flex flex-col justify-between gap-2 rounded-lg border border-dashed border-input bg-card p-3">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <PlusIcon className="size-3.5" aria-hidden="true" />
                  {uiLabels.addToCompare} ({selectedItems.length}/4)
                </span>
                <Select
                  value={addCandidate}
                  onValueChange={(val) => {
                    handleAddItem(val);
                  }}
                >
                  <SelectTrigger className="w-full" size="sm">
                    <SelectValue placeholder={uiLabels.addToCompare} />
                  </SelectTrigger>
                  <SelectContent>
                    {availableToAdd.map((candidate) => (
                      <SelectItem key={candidate.slug} value={candidate.slug}>
                        {candidate.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Quick workbench CTAs */}
          {(fovHref !== null || rigHref !== null) && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              {fovHref !== null && (
                <Button asChild variant="brand" size="sm">
                  <Link href={fovHref}>
                    <CompassIcon className="size-4" aria-hidden="true" />
                    <span>{uiLabels.openInFov}</span>
                  </Link>
                </Button>
              )}
              {rigHref !== null && (
                <Button asChild variant="outline" size="sm">
                  <Link href={rigHref}>
                    <WrenchIcon className="size-4" aria-hidden="true" />
                    <span>{uiLabels.openInRig}</span>
                  </Link>
                </Button>
              )}
              {selectedItems.some((item) => isLegacyOrClosed(item.lifecycleStatus)) && (
                <span className="ml-auto text-xs text-muted-foreground">{uiLabels.legacyNoticeShort}</span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sticky comparison matrix (horizontal scroll safe for 390px viewports) */}
      <Card className="overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-sm">
            <thead className="sticky top-0 z-20 border-b border-border bg-card shadow-pill">
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-30 w-36 min-w-36 border-r border-border bg-secondary px-3 py-3 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:w-48 sm:min-w-48"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
                    {uiLabels.specColumnLabel}
                  </span>
                </th>
                {selectedItems.map((item) => {
                  const brand = brandsById.get(item.brandId);
                  const isLegacy = isLegacyOrClosed(item.lifecycleStatus);
                  return (
                    <th
                      key={item.slug}
                      scope="col"
                      className="min-w-44 border-r border-border/60 bg-card px-3.5 py-3 text-left align-top last:border-r-0"
                    >
                      <div className="flex flex-col gap-2">
                        <Link href={getGearPath(item, locale)} className="block">
                          <ProductTile
                            image={item.image}
                            fallbackCategory={item.category}
                            alt={item.name}
                            fit="contain"
                            className="h-24 w-full rounded-lg border border-border/60"
                          />
                        </Link>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-medium text-muted-foreground">
                            {brand?.name ?? item.brandId}
                          </span>
                          <Link
                            href={getGearPath(item, locale)}
                            className="line-clamp-2 text-sm font-semibold text-foreground transition-colors hover:underline"
                          >
                            {item.name}
                          </Link>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isLegacy && (
                            <StatusPill tone="legacy" size="sm">
                              {uiLabels.compareLabels.lifecycleLabels[item.lifecycleStatus]}
                            </StatusPill>
                          )}
                          <Link
                            href={getGearPath(item, locale)}
                            className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                          >
                            {uiLabels.viewDetails} →
                          </Link>
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={selectedItems.length + 1}
                    className="px-4 py-8 text-center text-sm text-muted-foreground"
                  >
                    {uiLabels.noDifferencesFound}
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.hasDifference
                        ? "border-b border-border bg-status-adapter-bg/25 transition-colors hover:bg-secondary/60"
                        : "border-b border-border transition-colors hover:bg-secondary/40"
                    }
                  >
                    <th
                      scope="row"
                      className={
                        row.hasDifference
                          ? "sticky left-0 z-10 border-r border-border bg-card px-3 py-2.5 text-left text-xs font-semibold text-foreground"
                          : "sticky left-0 z-10 border-r border-border bg-card px-3 py-2.5 text-left text-xs font-medium text-muted-foreground"
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="line-clamp-2">{row.label}</span>
                        {row.hasDifference && (
                          <Badge variant="adapter" className="hidden px-1.5 py-0 text-[10px] sm:inline-flex">
                            Δ
                          </Badge>
                        )}
                      </div>
                    </th>
                    {row.values.map((val, colIdx) => (
                      <td
                        key={`${row.id}-${String(colIdx)}`}
                        className={
                          row.isNumeric
                            ? "border-r border-border/50 px-3.5 py-2.5 font-mono text-xs text-foreground tabular-nums last:border-r-0 sm:text-sm"
                            : "border-r border-border/50 px-3.5 py-2.5 text-xs text-foreground last:border-r-0 sm:text-sm"
                        }
                      >
                        {val}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
