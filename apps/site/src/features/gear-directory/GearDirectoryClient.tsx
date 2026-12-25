"use client";

import * as React from "react";
import Link from "next/link";
import { filterActiveCatalogItems, isLegacyOrClosed, roundTo } from "@astrogear/catalog/runtime";
import {
  CameraIcon,
  CheckIcon,
  CompassIcon,
  LayoutGridIcon,
  PlusIcon,
  RotateCcwIcon,
  ScaleIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  TableIcon,
  TelescopeIcon,
  XIcon,
} from "lucide-react";
import { ProductCard, getCardTextSummary, type GearCardLabels } from "@/components/catalog/ProductCard";
import { ProductTile } from "@/components/catalog/ProductTile";
import { useSitePreferences } from "@/components/shell/SitePreferencesProvider";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  Switch,
  cn,
} from "@/components/ui";
import {
  formatFocalRatio,
  formatFovDimensions,
  formatItemReferencePrice,
  formatLengthValue,
  formatWeightValue,
} from "@/lib/format";
import { getComparePath } from "@/lib/routes";
import type { CatalogItem, DirectoryCategorySegment, Locale } from "@/lib/types";

export interface DirectoryItemEntry {
  readonly item: CatalogItem;
  readonly brandName: string;
  readonly href: string;
  readonly searchText: string;
}

export interface DirectoryBrandOption {
  readonly id: string;
  readonly name: string;
}

export interface DirectorySiblingNav {
  readonly segment: DirectoryCategorySegment;
  readonly label: string;
  readonly href: string;
}

export interface GearDirectoryLabels {
  readonly title: string;
  readonly description: string;
  readonly searchPlaceholder: string;
  readonly searchClear: string;
  readonly allOption: string;
  readonly filtersButton: string;
  readonly showItemsTemplate: string;
  readonly cardViewLabel: string;
  readonly tableViewLabel: string;
  readonly tableModelHeader: string;
  readonly tableTypeHeader: string;
  readonly tableKeySpecHeader: string;
  readonly ariaViewMode: string;
  readonly filterBrand: string;
  readonly filterOpticalDesign: string;
  readonly filterDriveType: string;
  readonly filterCameraType: string;
  readonly filterColorType: string;
  readonly filterAccessoryType: string;
  readonly filterFilterType: string;
  readonly filterPrice: string;
  readonly filterFocalLength: string;
  readonly filterMosaicOnly: string;
  readonly filterEqOnly: string;
  readonly accessoriesKindAll: string;
  readonly accessoriesKindOptical: string;
  readonly accessoriesKindFilter: string;
  readonly sortBy: string;
  readonly sortName: string;
  readonly sortPriceAsc: string;
  readonly sortPriceDesc: string;
  readonly sortFocalLength: string;
  readonly sortAperture: string;
  readonly sortWeight: string;
  readonly sortPayload: string;
  readonly includeLegacy: string;
  readonly includeDiscontinued: string;
  readonly clearFilters: string;
  readonly resetFilters: string;
  readonly noMatches: string;
  readonly matchesZero: string;
  readonly matchesOne: string;
  readonly matchesOtherTemplate: string;
  readonly compareNow: string;
  readonly selectItemsHint: string;
  readonly maxCompareReached: string;
  readonly closeLabel: string;
  readonly enumLabels: Readonly<Record<string, string>>;
  readonly card: GearCardLabels;
}

export interface GearDirectoryClientProps {
  readonly segment: DirectoryCategorySegment;
  readonly locale: Locale;
  readonly siblings: readonly DirectorySiblingNav[];
  readonly entries: readonly DirectoryItemEntry[];
  readonly brands: readonly DirectoryBrandOption[];
  readonly labels: GearDirectoryLabels;
}

type SortKey = "name" | "price_asc" | "price_desc" | "focal_desc" | "aperture_desc" | "weight_asc" | "payload_desc";
type ViewMode = "cards" | "table";
type AccessoryKindFilter = "all" | "optical_accessory" | "filter";

function renderSegmentIcon(seg: DirectoryCategorySegment) {
  const cls = "size-5";
  switch (seg) {
    case "smart-telescopes":
      return <SparklesIcon className={cls} strokeWidth={1.5} aria-hidden="true" />;
    case "telescopes":
      return <TelescopeIcon className={cls} strokeWidth={1.5} aria-hidden="true" />;
    case "mounts":
      return <CompassIcon className={cls} strokeWidth={1.5} aria-hidden="true" />;
    case "cameras":
      return <CameraIcon className={cls} strokeWidth={1.5} aria-hidden="true" />;
    case "accessories":
      return <SlidersHorizontalIcon className={cls} strokeWidth={1.5} aria-hidden="true" />;
  }
}

function getNumericWeight(item: CatalogItem): number {
  if (item.category === "smart_telescope") return item.specs.totalWeightKg;
  if (item.category === "mount") return item.specs.mountHeadWeightKg;
  return item.weightKg ?? Number.MAX_SAFE_INTEGER;
}

function getNumericPayload(item: CatalogItem): number {
  if (item.category !== "mount") return 0;
  return item.specs.driveType === "harmonic"
    ? (item.specs.harmonicWithCwKg ?? item.specs.harmonicNoCwKg ?? 0)
    : (item.specs.ratedPayloadKg ?? 0);
}

function getNumericAperture(item: CatalogItem): number {
  if (item.category === "smart_telescope" || item.category === "ota") return item.specs.apertureMm;
  return 0;
}

function getNumericFocalLength(item: CatalogItem): number {
  if (item.category === "smart_telescope" || item.category === "ota") return item.specs.focalLengthMm;
  return 0;
}

/**
 * Primary numeric metric used for the 12-bar histogram slider inside the Filters dialog.
 */
function getHistogramSpec(
  segment: DirectoryCategorySegment,
  labels: GearDirectoryLabels,
): {
  readonly label: string;
  readonly unit: string;
  readonly extract: (item: CatalogItem) => number | null;
} {
  switch (segment) {
    case "smart-telescopes":
      return {
        label: labels.card.metricLabels.aperture,
        unit: "mm",
        extract: (item) => (item.category === "smart_telescope" ? item.specs.apertureMm : null),
      };
    case "telescopes":
      return {
        label: labels.card.metricLabels.focalLength,
        unit: "mm",
        extract: (item) => (item.category === "ota" ? item.specs.focalLengthMm : null),
      };
    case "mounts":
      return {
        label: labels.card.metricLabels.payload,
        unit: "kg",
        extract: (item) => (item.category === "mount" ? getNumericPayload(item) : null),
      };
    case "cameras":
      return {
        label: labels.card.metricLabels.sensor,
        unit: "mm",
        extract: (item) => (item.category === "camera" ? item.specs.diagonalMm : null),
      };
    case "accessories":
      return {
        label: labels.filterPrice,
        unit: "USD",
        extract: (item) => item.priceUsd ?? null,
      };
  }
}

function formatMatchLabel(count: number, labels: GearDirectoryLabels): string {
  if (count === 0) return labels.matchesZero;
  if (count === 1) return labels.matchesOne;
  return labels.matchesOtherTemplate.replace("{count}", String(count));
}

export function GearDirectoryClient({ segment, locale, siblings, entries, brands, labels }: GearDirectoryClientProps) {
  const { unitSystem, region } = useSitePreferences();

  const [viewMode, setViewMode] = React.useState<ViewMode>("cards");
  const [filterModalOpen, setFilterModalOpen] = React.useState(false);

  const [query, setQuery] = React.useState("");
  const [selectedBrandIds, setSelectedBrandIds] = React.useState<string[]>([]);
  const [sortKey, setSortKey] = React.useState<SortKey>("name");
  const [includeLegacy, setIncludeLegacy] = React.useState(false);
  const [includeDiscontinued, setIncludeDiscontinued] = React.useState(false);

  // Category-specific quick facets
  const [mosaicOnly, setMosaicOnly] = React.useState(false);
  const [eqOnly, setEqOnly] = React.useState(false);
  const [opticalDesign, setOpticalDesign] = React.useState("all");
  const [driveType, setDriveType] = React.useState("all");
  const [cameraType, setCameraType] = React.useState("all");
  const [colorType, setColorType] = React.useState("all");
  const [accessoryKind, setAccessoryKind] = React.useState<AccessoryKindFilter>("all");
  const [accessoryType, setAccessoryType] = React.useState("all");
  const [filterType, setFilterType] = React.useState("all");

  // Multi-select compare (up to 4)
  const [selectedSlugs, setSelectedSlugs] = React.useState<string[]>([]);

  // 12-bar numeric histogram domain
  const histSpec = React.useMemo(() => getHistogramSpec(segment, labels), [segment, labels]);
  const histDomain = React.useMemo(() => {
    const vals = entries
      .map((e) => histSpec.extract(e.item))
      .filter((v): v is number => v !== null && Number.isFinite(v) && v > 0);
    if (vals.length === 0) {
      return { min: 0, max: 100, bins: Array.from({ length: 12 }, () => 0), maxBin: 1 };
    }
    const min = Math.floor(Math.min(...vals));
    const max = Math.ceil(Math.max(...vals));
    const span = Math.max(1, max - min);
    const bins = Array.from({ length: 12 }, () => 0);
    for (const v of vals) {
      const idx = Math.min(11, Math.floor(((v - min) / span) * 12));
      bins[idx] = (bins[idx] ?? 0) + 1;
    }
    return { min, max, bins, maxBin: Math.max(1, ...bins) };
  }, [entries, histSpec]);

  const [rangeBounds, setRangeBounds] = React.useState<[number, number] | null>(null);
  const activeRange = React.useMemo<[number, number]>(
    () => rangeBounds ?? [histDomain.min, histDomain.max],
    [rangeBounds, histDomain.min, histDomain.max],
  );
  const isRangeFiltered = rangeBounds !== null && (rangeBounds[0] > histDomain.min || rangeBounds[1] < histDomain.max);

  const legacyCount = React.useMemo(
    () => entries.filter((entry) => isLegacyOrClosed(entry.item.lifecycleStatus)).length,
    [entries],
  );
  const discontinuedCount = React.useMemo(
    () => entries.filter((entry) => entry.item.lifecycleStatus === "discontinued").length,
    [entries],
  );

  const opticalDesignOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const { item } of entries) {
      if (item.category === "ota") set.add(item.specs.opticalDesign);
    }
    return Array.from(set).sort();
  }, [entries]);

  const cameraTypeOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const { item } of entries) {
      if (item.category === "camera") set.add(item.specs.cameraType);
    }
    return Array.from(set).sort();
  }, [entries]);

  const accessoryTypeOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const { item } of entries) {
      if (item.category === "optical_accessory") set.add(item.specs.accessoryType);
    }
    return Array.from(set).sort();
  }, [entries]);

  const filterTypeOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const { item } of entries) {
      if (item.category === "filter") set.add(item.specs.filterType);
    }
    return Array.from(set).sort();
  }, [entries]);

  const brandCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const { item } of entries) {
      if (!includeLegacy && isLegacyOrClosed(item.lifecycleStatus)) continue;
      if (!includeDiscontinued && item.lifecycleStatus === "discontinued") continue;
      map.set(item.brandId, (map.get(item.brandId) ?? 0) + 1);
    }
    return map;
  }, [entries, includeLegacy, includeDiscontinued]);

  const entryBySlug = React.useMemo(() => new Map(entries.map((entry) => [entry.item.slug, entry])), [entries]);

  const filteredEntries = React.useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const lifecycleAllowed = new Set(
      filterActiveCatalogItems(
        entries.map((entry) => entry.item),
        { includeDiscontinued, includeLegacy },
      ).map((item) => item.slug),
    );

    const matched = entries.filter((entry) => {
      const { item } = entry;
      if (!lifecycleAllowed.has(item.slug)) return false;
      if (normalizedQuery !== "" && !entry.searchText.includes(normalizedQuery)) return false;
      if (selectedBrandIds.length > 0 && !selectedBrandIds.includes(item.brandId)) return false;

      if (isRangeFiltered) {
        const val = histSpec.extract(item);
        if (val === null || val < activeRange[0] || val > activeRange[1]) return false;
      }

      if (segment === "smart-telescopes" && item.category === "smart_telescope") {
        if (mosaicOnly && !item.specs.supportsMosaic) return false;
        if (eqOnly && !item.specs.eqModeSupported) return false;
      }

      if (segment === "telescopes" && item.category === "ota") {
        if (opticalDesign !== "all" && item.specs.opticalDesign !== opticalDesign) return false;
      }

      if (segment === "mounts" && item.category === "mount") {
        if (driveType !== "all" && item.specs.driveType !== driveType) return false;
      }

      if (segment === "cameras" && item.category === "camera") {
        if (cameraType !== "all" && item.specs.cameraType !== cameraType) return false;
        if (colorType !== "all" && item.specs.colorType !== colorType) return false;
      }

      if (segment === "accessories") {
        if (accessoryKind !== "all" && item.category !== accessoryKind) return false;
        if (accessoryType !== "all") {
          if (item.category !== "optical_accessory" || item.specs.accessoryType !== accessoryType) return false;
        }
        if (filterType !== "all") {
          if (item.category !== "filter" || item.specs.filterType !== filterType) return false;
        }
      }

      return true;
    });

    return [...matched].sort((a, b) => {
      switch (sortKey) {
        case "price_asc": {
          const ap = a.item.priceUsd ?? Number.MAX_SAFE_INTEGER;
          const bp = b.item.priceUsd ?? Number.MAX_SAFE_INTEGER;
          return ap !== bp ? ap - bp : a.item.name.localeCompare(b.item.name);
        }
        case "price_desc": {
          const ap = a.item.priceUsd ?? -1;
          const bp = b.item.priceUsd ?? -1;
          return ap !== bp ? bp - ap : a.item.name.localeCompare(b.item.name);
        }
        case "focal_desc": {
          const af = getNumericFocalLength(a.item);
          const bf = getNumericFocalLength(b.item);
          return af !== bf ? bf - af : a.item.name.localeCompare(b.item.name);
        }
        case "aperture_desc": {
          const aa = getNumericAperture(a.item);
          const ba = getNumericAperture(b.item);
          return aa !== ba ? ba - aa : a.item.name.localeCompare(b.item.name);
        }
        case "weight_asc": {
          const aw = getNumericWeight(a.item);
          const bw = getNumericWeight(b.item);
          return aw !== bw ? aw - bw : a.item.name.localeCompare(b.item.name);
        }
        case "payload_desc": {
          const ap = getNumericPayload(a.item);
          const bp = getNumericPayload(b.item);
          return ap !== bp ? bp - ap : a.item.name.localeCompare(b.item.name);
        }
        case "name":
        default: {
          // Put items with real photography first on default view when names tie or keep alphabetical
          return a.item.name.localeCompare(b.item.name);
        }
      }
    });
  }, [
    entries,
    query,
    selectedBrandIds,
    isRangeFiltered,
    histSpec,
    activeRange,
    sortKey,
    includeLegacy,
    includeDiscontinued,
    segment,
    mosaicOnly,
    eqOnly,
    opticalDesign,
    driveType,
    cameraType,
    colorType,
    accessoryKind,
    accessoryType,
    filterType,
  ]);

  const activeFilterCount =
    (query.trim() !== "" ? 1 : 0) +
    selectedBrandIds.length +
    (isRangeFiltered ? 1 : 0) +
    (mosaicOnly ? 1 : 0) +
    (eqOnly ? 1 : 0) +
    (opticalDesign !== "all" ? 1 : 0) +
    (driveType !== "all" ? 1 : 0) +
    (cameraType !== "all" ? 1 : 0) +
    (colorType !== "all" ? 1 : 0) +
    (accessoryKind !== "all" ? 1 : 0) +
    (accessoryType !== "all" ? 1 : 0) +
    (filterType !== "all" ? 1 : 0) +
    (includeLegacy ? 1 : 0) +
    (includeDiscontinued ? 1 : 0);

  const resetAllFilters = React.useCallback(() => {
    setQuery("");
    setSelectedBrandIds([]);
    setRangeBounds(null);
    setMosaicOnly(false);
    setEqOnly(false);
    setOpticalDesign("all");
    setDriveType("all");
    setCameraType("all");
    setColorType("all");
    setAccessoryKind("all");
    setAccessoryType("all");
    setFilterType("all");
    setIncludeLegacy(false);
    setIncludeDiscontinued(false);
  }, []);

  const toggleBrand = (id: string) => {
    setSelectedBrandIds((prev) => (prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]));
  };

  const toggleCompareSlug = React.useCallback((slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((item) => item !== slug);
      if (prev.length >= 4) return prev;
      return [...prev, slug];
    });
  }, []);

  const sortOptions: readonly { readonly value: SortKey; readonly label: string }[] = React.useMemo(() => {
    const base: { value: SortKey; label: string }[] = [{ value: "name", label: labels.sortName }];
    if (segment === "smart-telescopes" || segment === "telescopes") {
      base.push({ value: "aperture_desc", label: labels.sortAperture });
      base.push({ value: "focal_desc", label: labels.sortFocalLength });
    }
    if (segment === "mounts") {
      base.push({ value: "payload_desc", label: labels.sortPayload });
    }
    base.push({ value: "weight_asc", label: labels.sortWeight });
    base.push({ value: "price_asc", label: labels.sortPriceAsc });
    base.push({ value: "price_desc", label: labels.sortPriceDesc });
    return base;
  }, [segment, labels]);

  // Quick facet shortcuts displayed beside category icons in the sticky icon bar
  const quickFacets = React.useMemo(() => {
    const items: {
      readonly id: string;
      readonly label: string;
      readonly active: boolean;
      readonly onClick: () => void;
    }[] = [];
    if (segment === "smart-telescopes") {
      items.push({
        id: "mosaic",
        label: labels.filterMosaicOnly,
        active: mosaicOnly,
        onClick: () => setMosaicOnly((v) => !v),
      });
      items.push({
        id: "eq",
        label: labels.filterEqOnly,
        active: eqOnly,
        onClick: () => setEqOnly((v) => !v),
      });
    } else if (segment === "telescopes") {
      for (const design of ["refractor_petzval", "refractor_triplet", "edgehd", "sct"]) {
        if (opticalDesignOptions.includes(design)) {
          items.push({
            id: design,
            label: labels.enumLabels[`design.${design}`] ?? design,
            active: opticalDesign === design,
            onClick: () => setOpticalDesign((prev) => (prev === design ? "all" : design)),
          });
        }
      }
    } else if (segment === "mounts") {
      for (const drive of ["harmonic", "german_worm", "alt_az"]) {
        items.push({
          id: drive,
          label: labels.enumLabels[`driveType.${drive}`] ?? drive,
          active: driveType === drive,
          onClick: () => setDriveType((prev) => (prev === drive ? "all" : drive)),
        });
      }
    } else if (segment === "cameras") {
      for (const color of ["osc", "mono"]) {
        items.push({
          id: color,
          label: labels.enumLabels[`colorType.${color}`] ?? color,
          active: colorType === color,
          onClick: () => setColorType((prev) => (prev === color ? "all" : color)),
        });
      }
    } else if (segment === "accessories") {
      items.push({
        id: "optical_accessory",
        label: labels.accessoriesKindOptical,
        active: accessoryKind === "optical_accessory",
        onClick: () => setAccessoryKind((prev) => (prev === "optical_accessory" ? "all" : "optical_accessory")),
      });
      items.push({
        id: "filter",
        label: labels.accessoriesKindFilter,
        active: accessoryKind === "filter",
        onClick: () => setAccessoryKind((prev) => (prev === "filter" ? "all" : "filter")),
      });
    }
    return items;
  }, [segment, labels, mosaicOnly, eqOnly, opticalDesign, opticalDesignOptions, driveType, colorType, accessoryKind]);

  return (
    <div className="flex flex-col">
      {/* Sticky Minimalist Icon Category Bar + Pinned Right Filters Button (wiki-tpl exact pattern) */}
      <div className="sticky top-[72px] z-30 border-b border-border bg-background md:top-20">
        <div className="container-wiki flex items-center justify-between gap-4 py-3">
          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-6 overflow-x-auto">
            {siblings.map((sib) => {
              const active = sib.segment === segment;
              return (
                <Link
                  key={sib.segment}
                  href={sib.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex shrink-0 flex-col items-center gap-1.5 pb-2 text-xs whitespace-nowrap transition-colors",
                    active
                      ? "font-semibold text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-foreground"
                      : "font-medium text-muted-foreground hover:text-foreground",
                  )}
                >
                  {renderSegmentIcon(sib.segment)}
                  <span>{sib.label}</span>
                </Link>
              );
            })}

            {quickFacets.length > 0 ? (
              <>
                <span aria-hidden="true" className="h-7 w-px shrink-0 bg-border" />
                <div className="flex shrink-0 items-center gap-2">
                  {quickFacets.map((facet) => (
                    <button
                      key={facet.id}
                      type="button"
                      aria-pressed={facet.active}
                      onClick={facet.onClick}
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors",
                        facet.active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-card text-foreground hover:border-foreground",
                      )}
                    >
                      {facet.label}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setFilterModalOpen(true)}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-input bg-card px-4 text-sm font-medium text-foreground transition-colors hover:border-foreground"
          >
            <SlidersHorizontalIcon className="size-4" aria-hidden="true" />
            <span>{labels.filtersButton}</span>
            {activeFilterCount > 0 ? (
              <span className="grid size-5 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background tabular-nums">
                {activeFilterCount}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="container-wiki flex flex-col gap-6 py-6 md:py-8">
        {/* Heading + Sort & View Toolbar */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
              {labels.title}
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{labels.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-medium text-muted-foreground tabular-nums">
              {formatMatchLabel(filteredEntries.length, labels)}
            </span>

            {activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-input bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-foreground"
              >
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                <span>{labels.clearFilters}</span>
              </button>
            ) : null}

            <Select value={sortKey} onValueChange={(value) => setSortKey(value as SortKey)}>
              <SelectTrigger
                className="h-9 w-[176px] rounded-full bg-card text-xs font-medium"
                aria-label={labels.sortBy}
              >
                <SelectValue placeholder={labels.sortBy} />
              </SelectTrigger>
              <SelectContent>
                {sortOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Card View / Table View Segmented Toggle */}
            <div
              role="group"
              aria-label={labels.ariaViewMode}
              className="inline-flex h-9 items-center rounded-full border border-input bg-card p-0.5"
            >
              <button
                type="button"
                aria-label={labels.cardViewLabel}
                aria-pressed={viewMode === "cards"}
                onClick={() => setViewMode("cards")}
                className={cn(
                  "grid size-7.5 place-items-center rounded-full transition-colors",
                  viewMode === "cards"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <LayoutGridIcon className="size-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={labels.tableViewLabel}
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={cn(
                  "grid size-7.5 place-items-center rounded-full transition-colors",
                  viewMode === "table"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <TableIcon className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Empty State / Results Grid / Table View */}
        {filteredEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card px-6 py-14 text-center">
            <p className="text-base font-medium text-foreground">{labels.noMatches}</p>
            <Button type="button" variant="outline" size="sm" onClick={resetAllFilters}>
              <RotateCcwIcon className="size-3.5" aria-hidden="true" />
              <span>{labels.resetFilters}</span>
            </Button>
          </div>
        ) : viewMode === "cards" ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
            {filteredEntries.map((entry, idx) => (
              <ProductCard
                key={entry.item.slug}
                item={entry.item}
                brandName={entry.brandName}
                href={entry.href}
                priority={idx < 10}
                selectedForCompare={selectedSlugs.includes(entry.item.slug)}
                compareDisabled={selectedSlugs.length >= 4}
                onToggleCompare={toggleCompareSlug}
                labels={{
                  addToCompare: labels.card.addToCompare,
                  removeFromCompare: labels.card.removeFromCompare,
                  maxCompareReached: labels.card.maxCompareReached,
                  lifecycleLabels: labels.card.lifecycleLabels,
                  enumLabels: labels.enumLabels,
                }}
              />
            ))}
          </div>
        ) : (
          /* Table View (wiki-tpl white 12px rounded container, 72px rows, 48px thumbnail) */
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <thead className="border-b border-border bg-background/60">
                  <tr>
                    <th className="w-[175px] max-w-[175px] px-3 py-3 text-left text-xs font-medium text-muted-foreground sm:w-auto sm:max-w-none sm:px-4">
                      {labels.tableModelHeader}
                    </th>
                    <th className="px-2.5 py-3 text-left text-xs font-medium text-muted-foreground sm:px-3">
                      {labels.tableTypeHeader}
                    </th>
                    <th className="px-2.5 py-3 text-right text-xs font-medium text-muted-foreground sm:px-3">
                      {segment === "accessories" ? labels.tableKeySpecHeader : histSpec.label}
                    </th>
                    <th className="px-2.5 py-3 text-right text-xs font-medium text-muted-foreground sm:px-3">
                      {labels.card.metricLabels.weight}
                    </th>
                    <th className="px-2.5 py-3 text-right text-xs font-medium text-muted-foreground sm:px-3">
                      {labels.filterPrice}
                    </th>
                    <th className="w-14 px-3 py-3 text-right text-xs font-medium text-muted-foreground sm:w-16 sm:px-4">
                      {labels.compareNow}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredEntries.map((entry) => {
                    const { item } = entry;
                    const summary = getCardTextSummary(item, entry.brandName, unitSystem, labels.enumLabels);
                    const weight = getNumericWeight(item);
                    const price = isLegacyOrClosed(item.lifecycleStatus)
                      ? null
                      : formatItemReferencePrice(item, region, locale);
                    const selected = selectedSlugs.includes(item.slug);
                    const keyMetric =
                      item.category === "smart_telescope"
                        ? `${formatLengthValue(item.specs.apertureMm, unitSystem, 0)} · ${formatFovDimensions(item.specs.nativeFovWdeg, item.specs.nativeFovHdeg, 1)}`
                        : item.category === "ota"
                          ? `${formatLengthValue(item.specs.focalLengthMm, unitSystem, 0)} · ${formatFocalRatio(item.specs.focalRatio)}`
                          : item.category === "mount"
                            ? formatWeightValue(getNumericPayload(item), unitSystem, 1)
                            : item.category === "camera"
                              ? `${roundTo(item.specs.diagonalMm, 1)} mm · ${roundTo(item.specs.pixelSizeUm, 2)} μm`
                              : summary.headline;

                    return (
                      <tr key={item.slug} className="min-h-[68px] transition-colors hover:bg-muted/50">
                        <td className="max-w-[175px] px-3 py-2.5 sm:max-w-[260px] sm:px-4">
                          <Link href={entry.href} className="flex items-center gap-2.5 sm:gap-3">
                            <ProductTile
                              image={item.image}
                              fallbackCategory={item.category}
                              alt=""
                              fit="contain"
                              className="size-10 shrink-0 rounded-lg border border-border/50 sm:size-12"
                            />
                            <span className="min-w-0">
                              <span className="line-clamp-2 leading-tight font-medium text-foreground hover:underline sm:truncate">
                                {item.name}
                              </span>
                              <span className="block truncate text-xs text-muted-foreground">{entry.brandName}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-2.5 py-2.5 text-muted-foreground sm:px-3">
                          {summary.line1.split(" · ")[1] ?? "—"}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-medium whitespace-nowrap text-foreground tabular-nums sm:px-3">
                          {keyMetric}
                        </td>
                        <td className="px-2.5 py-2.5 text-right whitespace-nowrap text-foreground tabular-nums sm:px-3">
                          {weight < Number.MAX_SAFE_INTEGER ? formatWeightValue(weight, unitSystem, 2) : "—"}
                        </td>
                        <td className="px-2.5 py-2.5 text-right whitespace-nowrap text-foreground tabular-nums sm:px-3">
                          {price ?? "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right sm:px-4">
                          <button
                            type="button"
                            disabled={!selected && selectedSlugs.length >= 4}
                            aria-pressed={selected}
                            aria-label={selected ? labels.card.removeFromCompare : labels.card.addToCompare}
                            onClick={() => toggleCompareSlug(item.slug)}
                            className={cn(
                              "inline-grid size-8 place-items-center rounded-full border transition-colors disabled:opacity-40",
                              selected
                                ? "border-foreground bg-foreground text-background"
                                : "border-input bg-card text-foreground hover:border-foreground",
                            )}
                          >
                            {selected ? (
                              <CheckIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
                            ) : (
                              <PlusIcon className="size-4" strokeWidth={2.25} aria-hidden="true" />
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Centered Filters Dialog (wiki-tpl: 12-bar distribution histogram + brands + facets + sticky footer never clipped) */}
      <Dialog open={filterModalOpen} onOpenChange={setFilterModalOpen}>
        <DialogContent
          closeLabel={labels.closeLabel}
          className="max-h-[min(82vh,calc(100dvh-48px))] max-w-xl gap-0 overflow-hidden rounded-2xl !p-0"
        >
          <DialogHeader className="shrink-0 border-b border-border px-6 py-4">
            <DialogTitle className="text-base font-semibold">{labels.filtersButton}</DialogTitle>
          </DialogHeader>

          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
            {/* Keyword filter inside modal */}
            <div className="relative">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={labels.searchPlaceholder}
                aria-label={labels.searchPlaceholder}
                className="h-10 rounded-xl pr-9 pl-10"
              />
              {query !== "" ? (
                <button
                  type="button"
                  aria-label={labels.searchClear}
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <XIcon className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {/* 12-Bar Distribution Histogram + Dual Range Slider */}
            {histDomain.max > histDomain.min ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-semibold text-foreground">{histSpec.label}</span>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {activeRange[0]} – {activeRange[1]} {histSpec.unit}
                  </span>
                </div>

                <div className="rounded-xl border border-border bg-background/50 p-4">
                  <div className="mb-2 flex h-14 items-end gap-1" aria-hidden="true">
                    {histDomain.bins.map((count, idx) => {
                      const binMin = histDomain.min + ((histDomain.max - histDomain.min) * idx) / 12;
                      const binMax = histDomain.min + ((histDomain.max - histDomain.min) * (idx + 1)) / 12;
                      const inRange = binMax >= activeRange[0] && binMin <= activeRange[1];
                      const heightPct = count === 0 ? 4 : Math.max(12, Math.round((count / histDomain.maxBin) * 100));
                      return (
                        <div
                          key={idx}
                          className={cn(
                            "flex-1 rounded-t-xs transition-colors",
                            count === 0 ? "bg-border" : inRange ? "bg-foreground/80" : "bg-input",
                          )}
                          style={{ height: `${String(heightPct)}%` }}
                        />
                      );
                    })}
                  </div>

                  <Slider
                    variant="default"
                    min={histDomain.min}
                    max={histDomain.max}
                    step={histDomain.max - histDomain.min > 200 ? 10 : 1}
                    value={activeRange}
                    onValueChange={(vals) => {
                      if (vals.length === 2 && vals[0] !== undefined && vals[1] !== undefined) {
                        setRangeBounds([vals[0], vals[1]]);
                      }
                    }}
                  />

                  <div className="mt-1 flex justify-between font-mono text-xs text-muted-foreground tabular-nums">
                    <span>
                      {histDomain.min} {histSpec.unit}
                    </span>
                    <span>
                      {histDomain.max} {histSpec.unit}
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Brand Multi-Select */}
            <div className="flex flex-col gap-2.5">
              <span className="text-base font-semibold text-foreground">{labels.filterBrand}</span>
              <div className="flex flex-wrap gap-2">
                {brands.map((brand) => {
                  const selected = selectedBrandIds.includes(brand.id);
                  const count = brandCounts.get(brand.id) ?? 0;
                  return (
                    <button
                      key={brand.id}
                      type="button"
                      disabled={count === 0 && !selected}
                      aria-pressed={selected}
                      onClick={() => toggleBrand(brand.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors disabled:opacity-40",
                        selected
                          ? "border-primary bg-primary font-medium text-primary-foreground"
                          : "border-input bg-card text-foreground hover:border-foreground",
                      )}
                    >
                      <span>{brand.name}</span>
                      <span className={cn("text-xs tabular-nums", selected ? "opacity-80" : "text-muted-foreground")}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category-Specific Facets */}
            {segment === "telescopes" && opticalDesignOptions.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                <span className="text-base font-semibold text-foreground">{labels.filterOpticalDesign}</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={opticalDesign === "all"}
                    onClick={() => setOpticalDesign("all")}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                      opticalDesign === "all"
                        ? "border-primary bg-primary font-medium text-primary-foreground"
                        : "border-input bg-card text-foreground hover:border-foreground",
                    )}
                  >
                    {labels.allOption}
                  </button>
                  {opticalDesignOptions.map((design) => (
                    <button
                      key={design}
                      type="button"
                      aria-pressed={opticalDesign === design}
                      onClick={() => setOpticalDesign(design)}
                      className={cn(
                        "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                        opticalDesign === design
                          ? "border-primary bg-primary font-medium text-primary-foreground"
                          : "border-input bg-card text-foreground hover:border-foreground",
                      )}
                    >
                      {labels.enumLabels[`design.${design}`] ?? design}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {segment === "cameras" && cameraTypeOptions.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                <span className="text-base font-semibold text-foreground">{labels.filterCameraType}</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={cameraType === "all"}
                    onClick={() => setCameraType("all")}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                      cameraType === "all"
                        ? "border-primary bg-primary font-medium text-primary-foreground"
                        : "border-input bg-card text-foreground hover:border-foreground",
                    )}
                  >
                    {labels.allOption}
                  </button>
                  {cameraTypeOptions.map((ct) => (
                    <button
                      key={ct}
                      type="button"
                      aria-pressed={cameraType === ct}
                      onClick={() => setCameraType(ct)}
                      className={cn(
                        "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                        cameraType === ct
                          ? "border-primary bg-primary font-medium text-primary-foreground"
                          : "border-input bg-card text-foreground hover:border-foreground",
                      )}
                    >
                      {labels.enumLabels[`cameraType.${ct}`] ?? ct}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {segment === "accessories" && (accessoryTypeOptions.length > 0 || filterTypeOptions.length > 0) ? (
              <div className="flex flex-col gap-4">
                {accessoryKind !== "filter" && accessoryTypeOptions.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <span className="text-base font-semibold text-foreground">{labels.filterAccessoryType}</span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        aria-pressed={accessoryType === "all"}
                        onClick={() => setAccessoryType("all")}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-medium",
                          accessoryType === "all"
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-card text-foreground hover:border-foreground",
                        )}
                      >
                        {labels.allOption}
                      </button>
                      {accessoryTypeOptions.map((acc) => (
                        <button
                          key={acc}
                          type="button"
                          aria-pressed={accessoryType === acc}
                          onClick={() => setAccessoryType(acc)}
                          className={cn(
                            "rounded-full border px-3 py-1 text-xs font-medium",
                            accessoryType === acc
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-card text-foreground hover:border-foreground",
                          )}
                        >
                          {labels.enumLabels[`accessoryType.${acc}`] ?? acc}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {accessoryKind !== "optical_accessory" && filterTypeOptions.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <span className="text-base font-semibold text-foreground">{labels.filterFilterType}</span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        aria-pressed={filterType === "all"}
                        onClick={() => setFilterType("all")}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-medium",
                          filterType === "all"
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-card text-foreground hover:border-foreground",
                        )}
                      >
                        {labels.allOption}
                      </button>
                      {filterTypeOptions.map((ft) => (
                        <button
                          key={ft}
                          type="button"
                          aria-pressed={filterType === ft}
                          onClick={() => setFilterType(ft)}
                          className={cn(
                            "rounded-full border px-3 py-1 text-xs font-medium",
                            filterType === ft
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-card text-foreground hover:border-foreground",
                          )}
                        >
                          {labels.enumLabels[`filterType.${ft}`] ?? ft}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Lifecycle Toggles */}
            {legacyCount > 0 || discontinuedCount > 0 ? (
              <div className="flex flex-col gap-3 border-t border-border pt-4">
                {legacyCount > 0 ? (
                  <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-foreground select-none">
                    <span>
                      {labels.includeLegacy} (Orion / Meade · {legacyCount})
                    </span>
                    <Switch checked={includeLegacy} onCheckedChange={setIncludeLegacy} />
                  </label>
                ) : null}
                {discontinuedCount > 0 ? (
                  <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-foreground select-none">
                    <span>
                      {labels.includeDiscontinued} ({discontinuedCount})
                    </span>
                    <Switch checked={includeDiscontinued} onCheckedChange={setIncludeDiscontinued} />
                  </label>
                ) : null}
              </div>
            ) : null}
          </div>

          <DialogFooter className="mx-0 mb-0 shrink-0 flex-row items-center justify-between rounded-b-2xl border-t border-border bg-card px-6 py-4 sm:justify-between">
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-sm font-medium text-foreground underline underline-offset-2 hover:opacity-80"
            >
              {labels.clearFilters}
            </button>
            <Button
              type="button"
              variant="default"
              size="lg"
              disabled={filteredEntries.length === 0}
              onClick={() => setFilterModalOpen(false)}
              className="rounded-lg px-5"
            >
              {labels.showItemsTemplate.replace("{count}", String(filteredEntries.length))}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Bottom Compare Tray (wiki-tpl pattern) */}
      {selectedSlugs.length > 0 ? (
        <div className="fixed bottom-5 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-border bg-card px-4 py-2 shadow-float">
          <div className="flex items-center gap-2 overflow-x-auto">
            {selectedSlugs.map((slug) => {
              const entry = entryBySlug.get(slug);
              if (!entry) return null;
              return (
                <span
                  key={slug}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-secondary py-1 pr-2 pl-1 text-xs font-medium text-foreground"
                >
                  <ProductTile
                    image={entry.item.image}
                    fallbackCategory={entry.item.category}
                    alt=""
                    fit="contain"
                    className="size-6 rounded-full"
                  />
                  <span className="max-w-[110px] truncate">{entry.item.name}</span>
                  <button
                    type="button"
                    aria-label={`${labels.card.removeFromCompare}: ${entry.item.name}`}
                    onClick={() => toggleCompareSlug(slug)}
                    className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <XIcon className="size-3" aria-hidden="true" />
                  </button>
                </span>
              );
            })}
          </div>

          <Button asChild variant="default" size="pill-sm" className="shrink-0">
            <Link href={getComparePath(selectedSlugs, locale)}>
              <ScaleIcon className="size-3.5" aria-hidden="true" />
              <span>
                {labels.compareNow} ({selectedSlugs.length})
              </span>
            </Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
