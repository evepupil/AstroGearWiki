"use client";

import * as React from "react";
import Link from "next/link";
import { filterActiveCatalogItems, isLegacyOrClosed } from "@astrogear/catalog";
import { ArrowRightIcon, RotateCcwIcon, ScaleIcon, SearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { GearCard, type GearCardLabels } from "@/components/catalog";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  cn,
} from "@/components/ui";
import { getComparePath } from "@/lib/data";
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

export interface GearDirectoryLabels {
  readonly searchPlaceholder: string;
  readonly searchClear: string;
  readonly allOption: string;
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
  readonly enumLabels: Readonly<Record<string, string>>;
  readonly card: GearCardLabels;
}

export interface GearDirectoryClientProps {
  readonly segment: DirectoryCategorySegment;
  readonly locale: Locale;
  readonly entries: readonly DirectoryItemEntry[];
  readonly brands: readonly DirectoryBrandOption[];
  readonly labels: GearDirectoryLabels;
}

type SortKey = "name" | "price_asc" | "price_desc" | "focal_desc" | "aperture_desc" | "weight_asc" | "payload_desc";
type PriceBand = "all" | "under_500" | "500_1500" | "1500_3000" | "over_3000";
type FocalBand = "all" | "short" | "mid" | "long";
type AccessoryKindFilter = "all" | "optical_accessory" | "filter";

const PRICE_BAND_LABELS: Readonly<Record<PriceBand, string>> = {
  all: "All",
  under_500: "< $500",
  "500_1500": "$500 – $1,500",
  "1500_3000": "$1,500 – $3,000",
  over_3000: "> $3,000",
};

const FOCAL_BAND_LABELS: Readonly<Record<FocalBand, string>> = {
  all: "All",
  short: "< 400 mm",
  mid: "400 – 800 mm",
  long: "> 800 mm",
};

function matchesPriceBand(priceUsd: number | null | undefined, band: PriceBand): boolean {
  if (band === "all") {
    return true;
  }
  if (priceUsd === undefined || priceUsd === null) {
    return false;
  }
  switch (band) {
    case "under_500":
      return priceUsd < 500;
    case "500_1500":
      return priceUsd >= 500 && priceUsd <= 1500;
    case "1500_3000":
      return priceUsd > 1500 && priceUsd <= 3000;
    case "over_3000":
      return priceUsd > 3000;
  }
}

function getNumericWeight(item: CatalogItem): number {
  if (item.category === "smart_telescope") {
    return item.specs.totalWeightKg;
  }
  if (item.category === "mount") {
    return item.specs.mountHeadWeightKg;
  }
  return item.weightKg ?? Number.MAX_SAFE_INTEGER;
}

function getNumericPayload(item: CatalogItem): number {
  if (item.category !== "mount") {
    return 0;
  }
  if (item.specs.driveType === "harmonic") {
    return item.specs.harmonicWithCwKg ?? item.specs.harmonicNoCwKg ?? 0;
  }
  return item.specs.ratedPayloadKg ?? 0;
}

function getNumericAperture(item: CatalogItem): number {
  if (item.category === "smart_telescope" || item.category === "ota") {
    return item.specs.apertureMm;
  }
  return 0;
}

function getNumericFocalLength(item: CatalogItem): number {
  if (item.category === "smart_telescope" || item.category === "ota") {
    return item.specs.focalLengthMm;
  }
  return 0;
}

function formatMatchLabel(count: number, labels: GearDirectoryLabels): string {
  if (count === 0) {
    return labels.matchesZero;
  }
  if (count === 1) {
    return labels.matchesOne;
  }
  return labels.matchesOtherTemplate.replace("{count}", String(count));
}

export function GearDirectoryClient({ segment, locale, entries, brands, labels }: GearDirectoryClientProps) {
  const [query, setQuery] = React.useState("");
  const [brandId, setBrandId] = React.useState("all");
  const [priceBand, setPriceBand] = React.useState<PriceBand>("all");
  const [sortKey, setSortKey] = React.useState<SortKey>("name");
  const [includeLegacy, setIncludeLegacy] = React.useState(false);
  const [includeDiscontinued, setIncludeDiscontinued] = React.useState(false);

  // Category-specific filters
  const [mosaicOnly, setMosaicOnly] = React.useState(false);
  const [eqOnly, setEqOnly] = React.useState(false);
  const [opticalDesign, setOpticalDesign] = React.useState("all");
  const [focalBand, setFocalBand] = React.useState<FocalBand>("all");
  const [driveType, setDriveType] = React.useState("all");
  const [cameraType, setCameraType] = React.useState("all");
  const [colorType, setColorType] = React.useState("all");
  const [accessoryKind, setAccessoryKind] = React.useState<AccessoryKindFilter>("all");
  const [accessoryType, setAccessoryType] = React.useState("all");
  const [filterType, setFilterType] = React.useState("all");

  // Multi-select compare (up to 4)
  const [selectedSlugs, setSelectedSlugs] = React.useState<string[]>([]);

  const legacyCount = React.useMemo(
    () => entries.filter((entry) => isLegacyOrClosed(entry.item.lifecycleStatus)).length,
    [entries],
  );
  const discontinuedCount = React.useMemo(
    () => entries.filter((entry) => entry.item.lifecycleStatus === "discontinued").length,
    [entries],
  );

  // Dynamic category facet option values present in data
  const opticalDesignOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const { item } of entries) {
      if (item.category === "ota") {
        set.add(item.specs.opticalDesign);
      }
    }
    return Array.from(set).sort();
  }, [entries]);

  const cameraTypeOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const { item } of entries) {
      if (item.category === "camera") {
        set.add(item.specs.cameraType);
      }
    }
    return Array.from(set).sort();
  }, [entries]);

  const accessoryTypeOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const { item } of entries) {
      if (item.category === "optical_accessory") {
        set.add(item.specs.accessoryType);
      }
    }
    return Array.from(set).sort();
  }, [entries]);

  const filterTypeOptions = React.useMemo(() => {
    const set = new Set<string>();
    for (const { item } of entries) {
      if (item.category === "filter") {
        set.add(item.specs.filterType);
      }
    }
    return Array.from(set).sort();
  }, [entries]);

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
      if (!lifecycleAllowed.has(item.slug)) {
        return false;
      }
      if (normalizedQuery !== "" && !entry.searchText.includes(normalizedQuery)) {
        return false;
      }
      if (brandId !== "all" && item.brandId !== brandId) {
        return false;
      }
      if (!matchesPriceBand(item.priceUsd, priceBand)) {
        return false;
      }

      if (segment === "smart-telescopes" && item.category === "smart_telescope") {
        if (mosaicOnly && !item.specs.supportsMosaic) {
          return false;
        }
        if (eqOnly && !item.specs.eqModeSupported) {
          return false;
        }
      }

      if (segment === "telescopes" && item.category === "ota") {
        if (opticalDesign !== "all" && item.specs.opticalDesign !== opticalDesign) {
          return false;
        }
        if (focalBand === "short" && item.specs.focalLengthMm >= 400) {
          return false;
        }
        if (focalBand === "mid" && (item.specs.focalLengthMm < 400 || item.specs.focalLengthMm > 800)) {
          return false;
        }
        if (focalBand === "long" && item.specs.focalLengthMm <= 800) {
          return false;
        }
      }

      if (segment === "mounts" && item.category === "mount") {
        if (driveType !== "all" && item.specs.driveType !== driveType) {
          return false;
        }
      }

      if (segment === "cameras" && item.category === "camera") {
        if (cameraType !== "all" && item.specs.cameraType !== cameraType) {
          return false;
        }
        if (colorType !== "all" && item.specs.colorType !== colorType) {
          return false;
        }
      }

      if (segment === "accessories") {
        if (accessoryKind !== "all" && item.category !== accessoryKind) {
          return false;
        }
        if (accessoryType !== "all") {
          if (item.category !== "optical_accessory" || item.specs.accessoryType !== accessoryType) {
            return false;
          }
        }
        if (filterType !== "all") {
          if (item.category !== "filter" || item.specs.filterType !== filterType) {
            return false;
          }
        }
      }

      return true;
    });

    const sorted = [...matched].sort((a, b) => {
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
        default:
          return a.item.name.localeCompare(b.item.name);
      }
    });

    return sorted;
  }, [
    entries,
    query,
    brandId,
    priceBand,
    sortKey,
    includeLegacy,
    includeDiscontinued,
    segment,
    mosaicOnly,
    eqOnly,
    opticalDesign,
    focalBand,
    driveType,
    cameraType,
    colorType,
    accessoryKind,
    accessoryType,
    filterType,
  ]);

  const hasActiveFilters =
    query.trim() !== "" ||
    brandId !== "all" ||
    priceBand !== "all" ||
    mosaicOnly ||
    eqOnly ||
    opticalDesign !== "all" ||
    focalBand !== "all" ||
    driveType !== "all" ||
    cameraType !== "all" ||
    colorType !== "all" ||
    accessoryKind !== "all" ||
    accessoryType !== "all" ||
    filterType !== "all";

  const resetAllFilters = React.useCallback(() => {
    setQuery("");
    setBrandId("all");
    setPriceBand("all");
    setMosaicOnly(false);
    setEqOnly(false);
    setOpticalDesign("all");
    setFocalBand("all");
    setDriveType("all");
    setCameraType("all");
    setColorType("all");
    setAccessoryKind("all");
    setAccessoryType("all");
    setFilterType("all");
  }, []);

  const toggleCompareSlug = React.useCallback((slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((item) => item !== slug);
      }
      if (prev.length >= 4) {
        return prev;
      }
      return [...prev, slug];
    });
  }, []);

  const sortOptions: readonly { readonly value: SortKey; readonly label: string }[] = React.useMemo(() => {
    const base: { value: SortKey; label: string }[] = [
      { value: "name", label: labels.sortName },
      { value: "price_asc", label: labels.sortPriceAsc },
      { value: "price_desc", label: labels.sortPriceDesc },
    ];
    if (segment === "smart-telescopes" || segment === "telescopes") {
      base.push({ value: "aperture_desc", label: labels.sortAperture });
      base.push({ value: "focal_desc", label: labels.sortFocalLength });
    }
    if (segment === "mounts") {
      base.push({ value: "payload_desc", label: labels.sortPayload });
    }
    base.push({ value: "weight_asc", label: labels.sortWeight });
    return base;
  }, [segment, labels]);

  return (
    <div className="flex flex-col gap-5">
      {/* Filter Control Card */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
          {/* Top row: Search + Brand + Sort */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_200px_200px]">
            <div className="relative min-w-0">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={labels.searchPlaceholder}
                aria-label={labels.searchPlaceholder}
                className="pr-8 pl-9"
              />
              {query !== "" ? (
                <button
                  type="button"
                  aria-label={labels.searchClear}
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <XIcon className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <Select value={brandId} onValueChange={setBrandId}>
              <SelectTrigger className="w-full" aria-label={labels.filterBrand}>
                <SelectValue placeholder={labels.filterBrand} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {labels.filterBrand}: {labels.allOption}
                </SelectItem>
                {brands.map((brand) => (
                  <SelectItem key={brand.id} value={brand.id}>
                    {brand.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={sortKey} onValueChange={(value) => setSortKey(value as SortKey)}>
              <SelectTrigger className="w-full" aria-label={labels.sortBy}>
                <SelectValue placeholder={labels.sortBy} />
              </SelectTrigger>
              <SelectContent>
                {sortOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {labels.sortBy}: {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Category-specific facet controls */}
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3.5">
            {segment === "smart-telescopes" ? (
              <>
                <button
                  type="button"
                  aria-pressed={mosaicOnly}
                  onClick={() => setMosaicOnly((v) => !v)}
                  className={cn(
                    "inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                    mosaicOnly
                      ? "border-brand bg-brand text-brand-foreground"
                      : "border-input bg-card text-foreground hover:border-brand",
                  )}
                >
                  {labels.filterMosaicOnly}
                </button>
                <button
                  type="button"
                  aria-pressed={eqOnly}
                  onClick={() => setEqOnly((v) => !v)}
                  className={cn(
                    "inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                    eqOnly
                      ? "border-brand bg-brand text-brand-foreground"
                      : "border-input bg-card text-foreground hover:border-brand",
                  )}
                >
                  {labels.filterEqOnly}
                </button>
              </>
            ) : null}

            {segment === "telescopes" ? (
              <>
                <Select value={opticalDesign} onValueChange={setOpticalDesign}>
                  <SelectTrigger
                    size="sm"
                    className="w-full sm:w-auto sm:min-w-[190px]"
                    aria-label={labels.filterOpticalDesign}
                  >
                    <SelectValue placeholder={labels.filterOpticalDesign} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {labels.filterOpticalDesign}: {labels.allOption}
                    </SelectItem>
                    {opticalDesignOptions.map((design) => (
                      <SelectItem key={design} value={design}>
                        {labels.enumLabels[`design.${design}`] ?? design}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div role="group" aria-label={labels.filterFocalLength} className="flex flex-wrap items-center gap-1.5">
                  {(["all", "short", "mid", "long"] as const).map((band) => {
                    const active = focalBand === band;
                    return (
                      <button
                        key={band}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFocalBand(band)}
                        className={cn(
                          "inline-flex h-8 items-center rounded-full border px-3 font-mono text-xs font-medium tabular-nums transition-colors",
                          active
                            ? "border-brand bg-brand text-brand-foreground"
                            : "border-input bg-card text-foreground hover:border-brand",
                        )}
                      >
                        {band === "all" ? `${labels.filterFocalLength}: ${labels.allOption}` : FOCAL_BAND_LABELS[band]}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            {segment === "mounts" ? (
              <div role="group" aria-label={labels.filterDriveType} className="flex flex-wrap items-center gap-1.5">
                {(["all", "german_worm", "harmonic", "alt_az"] as const).map((drive) => {
                  const active = driveType === drive;
                  return (
                    <button
                      key={drive}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDriveType(drive)}
                      className={cn(
                        "inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                        active
                          ? "border-brand bg-brand text-brand-foreground"
                          : "border-input bg-card text-foreground hover:border-brand",
                      )}
                    >
                      {drive === "all"
                        ? `${labels.filterDriveType}: ${labels.allOption}`
                        : (labels.enumLabels[`driveType.${drive}`] ?? drive)}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {segment === "cameras" ? (
              <>
                <Select value={cameraType} onValueChange={setCameraType}>
                  <SelectTrigger
                    size="sm"
                    className="w-full sm:w-auto sm:min-w-[180px]"
                    aria-label={labels.filterCameraType}
                  >
                    <SelectValue placeholder={labels.filterCameraType} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {labels.filterCameraType}: {labels.allOption}
                    </SelectItem>
                    {cameraTypeOptions.map((ct) => (
                      <SelectItem key={ct} value={ct}>
                        {labels.enumLabels[`cameraType.${ct}`] ?? ct}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div role="group" aria-label={labels.filterColorType} className="flex flex-wrap items-center gap-1.5">
                  {(["all", "osc", "mono"] as const).map((ct) => {
                    const active = colorType === ct;
                    return (
                      <button
                        key={ct}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setColorType(ct)}
                        className={cn(
                          "inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                          active
                            ? "border-brand bg-brand text-brand-foreground"
                            : "border-input bg-card text-foreground hover:border-brand",
                        )}
                      >
                        {ct === "all"
                          ? `${labels.filterColorType}: ${labels.allOption}`
                          : (labels.enumLabels[`colorType.${ct}`] ?? ct)}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            {segment === "accessories" ? (
              <>
                <div
                  role="group"
                  aria-label={labels.filterAccessoryType}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {(
                    [
                      { value: "all", label: labels.accessoriesKindAll },
                      { value: "optical_accessory", label: labels.accessoriesKindOptical },
                      { value: "filter", label: labels.accessoriesKindFilter },
                    ] as const
                  ).map((option) => {
                    const active = accessoryKind === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setAccessoryKind(option.value);
                          if (option.value === "filter") {
                            setAccessoryType("all");
                          } else if (option.value === "optical_accessory") {
                            setFilterType("all");
                          }
                        }}
                        className={cn(
                          "inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors",
                          active
                            ? "border-brand bg-brand text-brand-foreground"
                            : "border-input bg-card text-foreground hover:border-brand",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                {accessoryKind !== "filter" ? (
                  <Select value={accessoryType} onValueChange={setAccessoryType}>
                    <SelectTrigger
                      size="sm"
                      className="w-full sm:w-auto sm:min-w-[180px]"
                      aria-label={labels.filterAccessoryType}
                    >
                      <SelectValue placeholder={labels.filterAccessoryType} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        {labels.filterAccessoryType}: {labels.allOption}
                      </SelectItem>
                      {accessoryTypeOptions.map((acc) => (
                        <SelectItem key={acc} value={acc}>
                          {labels.enumLabels[`accessoryType.${acc}`] ?? acc}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}

                {accessoryKind !== "optical_accessory" ? (
                  <Select value={filterType} onValueChange={setFilterType}>
                    <SelectTrigger
                      size="sm"
                      className="w-full sm:w-auto sm:min-w-[180px]"
                      aria-label={labels.filterFilterType}
                    >
                      <SelectValue placeholder={labels.filterFilterType} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        {labels.filterFilterType}: {labels.allOption}
                      </SelectItem>
                      {filterTypeOptions.map((ft) => (
                        <SelectItem key={ft} value={ft}>
                          {labels.enumLabels[`filterType.${ft}`] ?? ft}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
              </>
            ) : null}

            {/* Price tier select */}
            <Select value={priceBand} onValueChange={(value) => setPriceBand(value as PriceBand)}>
              <SelectTrigger size="sm" className="w-full sm:w-auto sm:min-w-[160px]" aria-label={labels.filterPrice}>
                <SelectValue placeholder={labels.filterPrice} />
              </SelectTrigger>
              <SelectContent>
                {(["all", "under_500", "500_1500", "1500_3000", "over_3000"] as const).map((band) => (
                  <SelectItem key={band} value={band}>
                    {band === "all" ? `${labels.filterPrice}: ${labels.allOption}` : PRICE_BAND_LABELS[band]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Bottom bar: Lifecycle switches + Match count + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-muted-foreground select-none">
                <Switch
                  size="sm"
                  checked={includeLegacy}
                  onCheckedChange={setIncludeLegacy}
                  aria-label={labels.includeLegacy}
                />
                <span>
                  {labels.includeLegacy} (Orion / Meade)
                  {legacyCount > 0 ? <span className="ml-1 font-mono tabular-nums">({legacyCount})</span> : null}
                </span>
              </label>

              {discontinuedCount > 0 ? (
                <label className="inline-flex cursor-pointer items-center gap-2 text-muted-foreground select-none">
                  <Switch
                    size="sm"
                    checked={includeDiscontinued}
                    onCheckedChange={setIncludeDiscontinued}
                    aria-label={labels.includeDiscontinued}
                  />
                  <span>
                    {labels.includeDiscontinued}
                    <span className="ml-1 font-mono tabular-nums">({discontinuedCount})</span>
                  </span>
                </label>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="font-mono tabular-nums">
                {formatMatchLabel(filteredEntries.length, labels)}
              </Badge>

              {hasActiveFilters ? (
                <Button type="button" variant="ghost" size="xs" onClick={resetAllFilters}>
                  <RotateCcwIcon className="size-3" aria-hidden="true" />
                  <span>{labels.clearFilters}</span>
                </Button>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Compare Tray (when >= 1 item selected) */}
      {selectedSlugs.length > 0 ? (
        <div
          role="region"
          aria-label={labels.compareNow}
          className="sticky top-[78px] z-30 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand/50 bg-card/95 px-4 py-3 shadow-float backdrop-blur-xs"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <ScaleIcon className="size-4 text-brand" aria-hidden="true" />
              <span className="font-mono tabular-nums">{selectedSlugs.length}/4</span>
            </span>

            {selectedSlugs.map((slug) => {
              const entry = entryBySlug.get(slug);
              return (
                <Badge key={slug} variant="outline" className="max-w-[180px] gap-1 pr-1">
                  <span className="truncate">{entry?.item.name ?? slug}</span>
                  <button
                    type="button"
                    aria-label={labels.card.removeFromCompare}
                    onClick={() => toggleCompareSlug(slug)}
                    className="rounded-full p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <XIcon className="size-3" aria-hidden="true" />
                  </button>
                </Badge>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button type="button" variant="ghost" size="xs" onClick={() => setSelectedSlugs([])}>
              {labels.clearFilters}
            </Button>

            {selectedSlugs.length >= 2 ? (
              <Button asChild variant="brand" size="sm">
                <Link href={getComparePath(selectedSlugs, locale)}>
                  <span>{labels.compareNow}</span>
                  <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">{labels.selectItemsHint}</span>
            )}
          </div>
        </div>
      ) : null}

      {/* Grid or Empty State */}
      {filteredEntries.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <SlidersHorizontalIcon className="size-8 text-muted-foreground" aria-hidden="true" />
            <div className="font-mono text-lg font-semibold text-foreground tabular-nums">{labels.matchesZero}</div>
            <p className="max-w-md text-sm text-muted-foreground">{labels.noMatches}</p>
            <Button type="button" variant="brand" size="pill" onClick={resetAllFilters}>
              <RotateCcwIcon className="size-3.5" aria-hidden="true" />
              <span>{labels.resetFilters}</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEntries.map((entry) => (
            <GearCard
              key={entry.item.slug}
              item={entry.item}
              brandName={entry.brandName}
              href={entry.href}
              locale={locale}
              labels={labels.card}
              selectedForCompare={selectedSlugs.includes(entry.item.slug)}
              compareDisabled={selectedSlugs.length >= 4}
              onToggleCompare={toggleCompareSlug}
            />
          ))}
        </div>
      )}
    </div>
  );
}
