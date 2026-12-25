"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { EyeIcon, GlobeIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon, XIcon } from "lucide-react";
import { LOCALE_META, SUPPORTED_LOCALES } from "@astrogear/catalog/runtime";
import { BrandAvatar } from "@/components/catalog/BrandAvatar";
import { ProductTile } from "@/components/catalog/ProductTile";
import { Badge, Popover, PopoverContent, PopoverTrigger, Separator, cn } from "@/components/ui";
import { localizePath, switchLocalePathname } from "@/lib/routes";
import { getBrandPath, getGearPath } from "@/lib/routes";
import type { BrandMark, EquipmentCategory, GeoRegion, Locale, ProductImageMeta, ThemeMode } from "@/lib/types";
import { useSitePreferences } from "./SitePreferencesProvider";

export interface HeaderLabels {
  readonly siteTitle: string;
  readonly fovSimulator: string;
  readonly rigBuilder: string;
  readonly rigBuilderShort: string;
  readonly catalog: string;
  readonly smartTelescopes: string;
  readonly telescopes: string;
  readonly mounts: string;
  readonly cameras: string;
  readonly accessories: string;
  readonly compare: string;
  readonly brands: string;
  readonly countries: string;
  readonly backfocus: string;
  readonly guides: string;
  readonly glossary: string;
  readonly data: string;
  readonly about: string;
  readonly menu: string;
  readonly openMenu: string;
  readonly closeMenu: string;
  readonly searchPlaceholder: string;
  readonly searchSubmit: string;
  readonly searchNoResults: string;
  readonly searchClear: string;
  readonly language: string;
  readonly region: string;
  readonly theme: string;
  readonly themeLight: string;
  readonly themeDark: string;
  readonly themeRedNight: string;
  readonly unitSystem: string;
  readonly metricShort: string;
  readonly imperialShort: string;
  readonly toolsGroup: string;
  readonly wikiGroup: string;
  readonly legacyLabel: string;
  readonly regionLabels: Readonly<Record<GeoRegion, string>>;
  readonly categoryLabels: Readonly<Record<EquipmentCategory, string>>;
}

export interface HeaderProps {
  readonly locale: Locale;
  readonly labels: HeaderLabels;
}

interface StaticSearchItemEntry {
  readonly kind: "item";
  readonly slug: string;
  readonly name: string;
  readonly brandName: string;
  readonly category: EquipmentCategory;
  readonly isLegacy: boolean;
  readonly searchText: string;
  readonly image?: ProductImageMeta | undefined;
}

interface StaticSearchBrandEntry {
  readonly kind: "brand";
  readonly slug: string;
  readonly name: string;
  readonly countryCode: string;
  readonly isLegacy: boolean;
  readonly searchText: string;
  readonly icon?: BrandMark | undefined;
}

interface StaticSearchIndex {
  readonly items: readonly StaticSearchItemEntry[];
  readonly brands: readonly StaticSearchBrandEntry[];
}

type SearchResultEntry =
  (StaticSearchItemEntry & { readonly href: string }) | (StaticSearchBrandEntry & { readonly href: string });

let cachedStaticSearchIndex: StaticSearchIndex | null = null;
let pendingSearchIndexFetch: Promise<StaticSearchIndex | null> | null = null;

function loadStaticSearchIndex(): Promise<StaticSearchIndex | null> {
  if (cachedStaticSearchIndex !== null) {
    return Promise.resolve(cachedStaticSearchIndex);
  }
  if (pendingSearchIndexFetch !== null) {
    return pendingSearchIndexFetch;
  }
  pendingSearchIndexFetch = fetch("/search-index.json")
    .then(async (res) => {
      if (!res.ok) {
        return null;
      }
      const data = (await res.json()) as StaticSearchIndex;
      cachedStaticSearchIndex = data;
      return data;
    })
    .catch(() => null)
    .finally(() => {
      pendingSearchIndexFetch = null;
    });
  return pendingSearchIndexFetch;
}

const REGIONS: readonly GeoRegion[] = ["EU", "NA", "UK", "JP"];

function OpticalReticleLogo() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="size-7 shrink-0 text-brand"
    >
      <circle cx="14" cy="14" r="10.5" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="14" cy="14" r="4" stroke="currentColor" strokeWidth="1.5" />
      <line x1="14" y1="1.5" x2="14" y2="7.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <line x1="14" y1="20.5" x2="14" y2="26.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <line x1="1.5" y1="14" x2="7.5" y2="14" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <line x1="20.5" y1="14" x2="26.5" y2="14" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="14" cy="14" r="1.25" fill="currentColor" />
    </svg>
  );
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function filterSearchResults(
  searchIndex: StaticSearchIndex | null,
  rawQuery: string,
  locale: Locale,
): SearchResultEntry[] {
  if (searchIndex === null) {
    return [];
  }
  const query = rawQuery.trim().toLowerCase();
  if (query === "") {
    return [];
  }
  const tokens = query.split(/\s+/).filter(Boolean);
  const matchesAll = (text: string): boolean => tokens.every((token) => text.includes(token));

  const matchedBrands: SearchResultEntry[] = searchIndex.brands
    .filter((entry) => matchesAll(entry.searchText))
    .slice(0, 2)
    .map((entry) => ({ ...entry, href: getBrandPath(entry.slug, locale) }));
  const matchedItems: SearchResultEntry[] = searchIndex.items
    .filter((entry) => matchesAll(entry.searchText))
    .sort((a, b) => {
      if (a.isLegacy !== b.isLegacy) {
        return a.isLegacy ? 1 : -1;
      }
      const aStarts = a.name.toLowerCase().startsWith(query) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(query) ? 0 : 1;
      if (aStarts !== bStarts) {
        return aStarts - bStarts;
      }
      return a.name.localeCompare(b.name);
    })
    .slice(0, 7 - matchedBrands.length)
    .map((entry) => ({ ...entry, href: getGearPath(entry.category, entry.slug, locale) }));

  return [...matchedItems, ...matchedBrands];
}

export function Header({ locale, labels }: HeaderProps) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { theme, setTheme, unitSystem, setUnitSystem, region, setRegion } = useSitePreferences();

  const [query, setQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [searchIndex, setSearchIndex] = React.useState<StaticSearchIndex | null>(() => cachedStaticSearchIndex);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [localeMenuOpen, setLocaleMenuOpen] = React.useState(false);
  const [mainMenuOpen, setMainMenuOpen] = React.useState(false);

  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const searchContainerRef = React.useRef<HTMLDivElement | null>(null);

  const ensureSearchIndexLoaded = React.useCallback(() => {
    if (searchIndex !== null) {
      return;
    }
    void loadStaticSearchIndex().then((loaded) => {
      if (loaded !== null) {
        setSearchIndex(loaded);
      }
    });
  }, [searchIndex]);

  const results = React.useMemo(() => filterSearchResults(searchIndex, query, locale), [searchIndex, query, locale]);
  const showDropdown = searchFocused && query.trim().length > 0;
  const clampedActiveIndex = results.length === 0 ? 0 : Math.min(activeIndex, results.length - 1);

  React.useEffect(() => {
    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey && !isEditableElement(event.target)) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", onGlobalKeyDown);
    };
  }, []);

  React.useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, []);

  const navigateToResult = React.useCallback(
    (entry: SearchResultEntry) => {
      setQuery("");
      setSearchFocused(false);
      router.push(entry.href);
    },
    [router],
  );

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setSearchFocused(false);
      event.currentTarget.blur();
      return;
    }
    if (results.length === 0) {
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === "Enter") {
      const selected = results[clampedActiveIndex];
      if (selected) {
        event.preventDefault();
        navigateToResult(selected);
      }
    }
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const selected = results[clampedActiveIndex];
    if (selected) {
      navigateToResult(selected);
    } else {
      searchInputRef.current?.focus();
    }
  };

  const primaryNav = React.useMemo(
    () => [
      { label: labels.fovSimulator, href: localizePath(locale, "/fov-simulator") },
      { label: labels.rigBuilderShort, href: localizePath(locale, "/rig-builder") },
      { label: labels.catalog, href: localizePath(locale, "/smart-telescopes") },
      { label: labels.compare, href: localizePath(locale, "/compare") },
    ],
    [labels, locale],
  );

  const isNavActive = (href: string): boolean => {
    const normalizedCurrent = pathname.endsWith("/") ? pathname : `${pathname}/`;
    if (href === localizePath(locale, "/smart-telescopes")) {
      const catalogPaths = ["/smart-telescopes", "/telescopes", "/mounts", "/cameras", "/accessories"].map((p) =>
        localizePath(locale, p),
      );
      return catalogPaths.some((p) => normalizedCurrent === p || normalizedCurrent.startsWith(p));
    }
    return normalizedCurrent === href || normalizedCurrent.startsWith(href);
  };

  const themeOptions: readonly { readonly mode: ThemeMode; readonly label: string; readonly icon: React.ReactNode }[] =
    [
      { mode: "light", label: labels.themeLight, icon: <SunIcon className="size-3.5" aria-hidden="true" /> },
      { mode: "dark", label: labels.themeDark, icon: <MoonIcon className="size-3.5" aria-hidden="true" /> },
      { mode: "red-night", label: labels.themeRedNight, icon: <EyeIcon className="size-3.5" aria-hidden="true" /> },
    ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-[72px] max-w-[1168px] items-center justify-between gap-2.5 px-4 md:h-20 md:gap-4 md:px-6">
        {/* Left: Brand Mark (logo icon always visible; wordmark >= md) */}
        <Link
          href={localizePath(locale, "/")}
          aria-label={labels.siteTitle}
          className="flex shrink-0 items-center gap-2 rounded-md py-1 text-foreground transition-opacity hover:opacity-85"
        >
          <OpticalReticleLogo />
          <span className="hidden text-[20px] leading-6 font-bold tracking-tight text-foreground md:inline lg:text-[21px]">
            {labels.siteTitle}
          </span>
        </Link>

        {/* Primary Navigation (4 concise links, monochrome, never wraps, >= lg) */}
        <nav aria-label="Primary" className="hidden shrink-0 items-center gap-4 lg:flex xl:gap-5">
          {primaryNav.map((item) => {
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "text-[15px] leading-5 whitespace-nowrap transition-colors",
                  active ? "font-semibold text-foreground" : "font-normal text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Center: Wide Airbnb-Style Pill Quick Search (full placeholder visible, never truncated) */}
        <div ref={searchContainerRef} className="relative min-w-0 flex-1 lg:max-w-[330px] xl:max-w-[360px]">
          <form
            role="search"
            onSubmit={handleSearchSubmit}
            className="flex h-10 w-full items-center rounded-full border border-input bg-card shadow-pill transition-shadow hover:shadow-float md:h-12"
          >
            <SearchIcon className="ml-3.5 size-4 shrink-0 text-muted-foreground md:hidden" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
                setSearchFocused(true);
                ensureSearchIndexLoaded();
              }}
              onFocus={() => {
                setSearchFocused(true);
                ensureSearchIndexLoaded();
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder={labels.searchPlaceholder}
              aria-label={labels.searchPlaceholder}
              role="combobox"
              aria-expanded={showDropdown}
              aria-controls="header-quick-search-results"
              aria-autocomplete="list"
              autoComplete="off"
              className="h-full min-w-0 flex-1 rounded-full bg-transparent px-2.5 text-sm font-medium text-foreground placeholder:font-medium placeholder:text-muted-foreground focus-visible:outline-none md:pl-5 [&::-webkit-search-cancel-button]:hidden"
            />
            {query.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  searchInputRef.current?.focus();
                }}
                aria-label={labels.searchClear}
                className="mr-1 grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <XIcon className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="submit"
              aria-label={labels.searchSubmit}
              className="mr-1.5 hidden size-9 shrink-0 place-items-center rounded-full bg-brand text-brand-foreground transition hover:brightness-95 md:grid"
            >
              <SearchIcon className="size-4" strokeWidth={2.75} aria-hidden="true" />
            </button>
          </form>

          {showDropdown ? (
            <div className="agw-animate-pop absolute right-0 left-0 z-50 mt-2.5 w-full min-w-[290px] rounded-2xl border border-border bg-popover p-2 shadow-float md:left-0 md:w-[min(92vw,390px)]">
              <div
                id="header-quick-search-results"
                role="listbox"
                aria-label={labels.searchPlaceholder}
                className="max-h-80 overflow-y-auto"
              >
                {results.length === 0 ? (
                  <div className="px-3 py-5 text-center text-sm text-muted-foreground">{labels.searchNoResults}</div>
                ) : (
                  results.map((entry, index) => {
                    const active = index === clampedActiveIndex;
                    return (
                      <button
                        key={`${entry.kind}-${entry.slug}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => navigateToResult(entry)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors",
                          active ? "bg-muted" : "hover:bg-muted/70",
                        )}
                      >
                        {entry.kind === "item" ? (
                          <ProductTile
                            image={entry.image}
                            fallbackCategory={entry.category}
                            alt=""
                            fit="contain"
                            className="size-12 shrink-0 rounded-lg border border-border/50"
                          />
                        ) : (
                          <BrandAvatar name={entry.name} icon={entry.icon} className="size-10 shrink-0" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{entry.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {entry.kind === "item"
                              ? `${entry.brandName} · ${labels.categoryLabels[entry.category]}`
                              : `${labels.brands} · ${entry.countryCode}`}
                          </span>
                        </span>
                        {entry.isLegacy ? (
                          <Badge variant="legacy" className="text-[11px]">
                            {labels.legacyLabel}
                          </Badge>
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right Controls: Globe Language + Tri-State Theme (3 buttons preserved for screenshot.mjs) + Main Menu */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Globe Language Switcher (>= md) */}
          <div className="hidden md:block">
            <Popover open={localeMenuOpen} onOpenChange={setLocaleMenuOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={labels.language}
                  className="grid size-10 place-items-center rounded-full text-foreground transition-colors hover:bg-muted data-[state=open]:bg-muted"
                >
                  <GlobeIcon className="size-4" strokeWidth={2} aria-hidden="true" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" sideOffset={10} className="w-56 rounded-2xl p-2 shadow-float">
                <div className="px-2.5 py-1.5 text-xs font-semibold text-muted-foreground">{labels.language}</div>
                <div className="flex flex-col gap-0.5">
                  {SUPPORTED_LOCALES.map((targetLocale) => {
                    const active = targetLocale === locale;
                    const meta = LOCALE_META[targetLocale];
                    return (
                      <Link
                        key={targetLocale}
                        href={switchLocalePathname(pathname, targetLocale)}
                        onClick={() => setLocaleMenuOpen(false)}
                        aria-current={active ? "true" : undefined}
                        className={cn(
                          "flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors",
                          active ? "bg-muted font-semibold text-foreground" : "text-foreground hover:bg-muted/70",
                        )}
                      >
                        <span>{meta.nativeName}</span>
                        <span className="font-mono text-xs uppercase text-muted-foreground">{targetLocale}</span>
                      </Link>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
          </div>

          {/* Tri-State Theme Switcher: Light | Dark | Red Night (Always Visible — 3 buttons for screenshot.mjs) */}
          <div
            role="group"
            aria-label={labels.theme}
            className="inline-flex h-9 items-center rounded-full border border-input bg-card p-0.5 md:h-10"
          >
            {themeOptions.map((option) => {
              const active = theme === option.mode;
              return (
                <button
                  key={option.mode}
                  type="button"
                  onClick={() => setTheme(option.mode)}
                  aria-label={option.label}
                  aria-pressed={active}
                  title={option.label}
                  className={cn(
                    "inline-flex size-7 items-center justify-center rounded-full transition-colors md:size-8",
                    active
                      ? option.mode === "red-night"
                        ? "bg-brand text-brand-foreground"
                        : "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.icon}
                </button>
              );
            })}
          </div>

          {/* Main Menu Circular Button (contains Units, Region, All Catalog & Reference Links, Mobile Languages) */}
          <Popover open={mainMenuOpen} onOpenChange={setMainMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={labels.openMenu}
                className="grid size-9 place-items-center rounded-full border border-input bg-card text-foreground transition-shadow hover:shadow-float data-[state=open]:shadow-float md:size-10"
              >
                <MenuIcon className="size-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={10}
              className="max-h-[min(80vh,calc(100dvh-100px))] w-76 overflow-y-auto rounded-2xl p-2.5 shadow-float"
            >
              {/* Workbenches & Core */}
              <div className="flex flex-col gap-0.5">
                <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">{labels.toolsGroup}</div>
                {[
                  { label: labels.fovSimulator, href: localizePath(locale, "/fov-simulator") },
                  { label: labels.rigBuilder, href: localizePath(locale, "/rig-builder") },
                  { label: labels.compare, href: localizePath(locale, "/compare") },
                ].map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMainMenuOpen(false)}
                    className="rounded-lg px-2 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>

              <Separator className="my-1.5" />

              {/* Catalog & Reference (compact 2-column grid so region buttons never clip on 900px viewports) */}
              <div className="flex flex-col gap-1">
                <div className="px-2 py-0.5 text-xs font-semibold text-muted-foreground">{labels.wikiGroup}</div>
                <div className="grid grid-cols-2 gap-0.5">
                  {[
                    { label: labels.smartTelescopes, href: localizePath(locale, "/smart-telescopes") },
                    { label: labels.telescopes, href: localizePath(locale, "/telescopes") },
                    { label: labels.mounts, href: localizePath(locale, "/mounts") },
                    { label: labels.cameras, href: localizePath(locale, "/cameras") },
                    { label: labels.accessories, href: localizePath(locale, "/accessories") },
                    { label: labels.brands, href: localizePath(locale, "/brands") },
                    { label: labels.countries, href: localizePath(locale, "/countries") },
                    { label: labels.backfocus, href: localizePath(locale, "/backfocus") },
                    { label: labels.guides, href: localizePath(locale, "/guides") },
                    { label: labels.glossary, href: localizePath(locale, "/glossary") },
                    { label: labels.data, href: localizePath(locale, "/data") },
                    { label: labels.about, href: localizePath(locale, "/about") },
                  ].map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMainMenuOpen(false)}
                      className="truncate rounded-lg px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>

              <Separator className="my-1.5" />

              {/* Preferences: Units + Shopping Region */}
              <div className="flex flex-col gap-2.5 px-2 py-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">{labels.unitSystem}</span>
                  <div className="inline-flex h-8 items-center rounded-full border border-input bg-secondary p-0.5 text-xs tabular-nums">
                    <button
                      type="button"
                      onClick={() => setUnitSystem("metric")}
                      aria-pressed={unitSystem === "metric"}
                      className={cn(
                        "h-full rounded-full px-2.5 font-medium transition-colors",
                        unitSystem === "metric" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                      )}
                    >
                      {labels.metricShort}
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnitSystem("imperial")}
                      aria-pressed={unitSystem === "imperial"}
                      className={cn(
                        "h-full rounded-full px-2.5 font-medium transition-colors",
                        unitSystem === "imperial" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                      )}
                    >
                      {labels.imperialShort}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-muted-foreground">{labels.region}</span>
                  <div className="grid grid-cols-4 gap-1">
                    {REGIONS.map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setRegion(code)}
                        title={labels.regionLabels[code]}
                        aria-pressed={region === code}
                        className={cn(
                          "rounded-lg border py-1 text-xs font-semibold transition-colors",
                          region === code
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-card text-foreground hover:border-foreground",
                        )}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mobile Languages (< md) */}
                <div className="flex flex-col gap-1.5 md:hidden">
                  <span className="text-xs font-semibold text-muted-foreground">{labels.language}</span>
                  <div className="grid grid-cols-2 gap-1">
                    {SUPPORTED_LOCALES.map((targetLocale) => {
                      const active = targetLocale === locale;
                      return (
                        <Link
                          key={targetLocale}
                          href={switchLocalePathname(pathname, targetLocale)}
                          onClick={() => setMainMenuOpen(false)}
                          className={cn(
                            "flex items-center justify-between rounded-lg border px-2 py-1.5 text-xs font-medium",
                            active
                              ? "border-primary bg-secondary font-semibold text-foreground"
                              : "border-border bg-card text-foreground hover:bg-muted",
                          )}
                        >
                          <span>{LOCALE_META[targetLocale].nativeName}</span>
                          <span className="font-mono uppercase text-muted-foreground">{targetLocale}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </header>
  );
}
