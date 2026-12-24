"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDownIcon, EyeIcon, GlobeIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon, XIcon } from "lucide-react";
import { LOCALE_META, SUPPORTED_LOCALES } from "@astrogear/catalog";
import {
  Badge,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Separator,
  cn,
} from "@/components/ui";
import { localizePath, switchLocalePathname } from "@/lib/i18n";
import type {
  EquipmentCategory,
  GeoRegion,
  Locale,
  QuickSearchBrandEntry,
  QuickSearchIndex,
  QuickSearchItemEntry,
  ThemeMode,
} from "@/lib/types";
import { useSitePreferences } from "./SitePreferencesProvider";

export interface HeaderLabels {
  readonly siteTitle: string;
  readonly fovSimulator: string;
  readonly rigBuilder: string;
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
  readonly menu: string;
  readonly openMenu: string;
  readonly closeMenu: string;
  readonly searchPlaceholder: string;
  readonly searchShortcut: string;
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
  readonly searchIndex: QuickSearchIndex;
}

type SearchResultEntry = QuickSearchBrandEntry | QuickSearchItemEntry;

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

function filterSearchResults(searchIndex: QuickSearchIndex, rawQuery: string): SearchResultEntry[] {
  const query = rawQuery.trim().toLowerCase();
  if (query === "") {
    return [];
  }
  const tokens = query.split(/\s+/).filter(Boolean);
  const matchesAll = (text: string): boolean => tokens.every((token) => text.includes(token));

  const matchedBrands = searchIndex.brands.filter((entry) => matchesAll(entry.searchText)).slice(0, 3);
  const matchedItems = searchIndex.items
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
    .slice(0, 8 - matchedBrands.length);

  return [...matchedBrands, ...matchedItems];
}

export function Header({ locale, labels, searchIndex }: HeaderProps) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { theme, setTheme, unitSystem, setUnitSystem, region, setRegion } = useSitePreferences();

  const [query, setQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [catalogMenuOpen, setCatalogMenuOpen] = React.useState(false);
  const [localeMenuOpen, setLocaleMenuOpen] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const desktopSearchInputRef = React.useRef<HTMLInputElement | null>(null);
  const mobileSearchInputRef = React.useRef<HTMLInputElement | null>(null);
  const searchContainerRef = React.useRef<HTMLDivElement | null>(null);

  const results = React.useMemo(() => filterSearchResults(searchIndex, query), [searchIndex, query]);
  const showDropdown = searchFocused && query.trim().length > 0;
  const clampedActiveIndex = results.length === 0 ? 0 : Math.min(activeIndex, results.length - 1);

  React.useEffect(() => {
    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey && !isEditableElement(event.target)) {
        event.preventDefault();
        if (window.innerWidth < 640) {
          setMobileSearchOpen(true);
          window.requestAnimationFrame(() => {
            mobileSearchInputRef.current?.focus();
          });
        } else {
          desktopSearchInputRef.current?.focus();
        }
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
      setMobileSearchOpen(false);
      router.push(entry.href);
    },
    [router],
  );

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setSearchFocused(false);
      setMobileSearchOpen(false);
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

  const primaryNav = React.useMemo(
    () => [
      { label: labels.fovSimulator, href: localizePath(locale, "/fov-simulator"), xlOnly: false },
      { label: labels.rigBuilder, href: localizePath(locale, "/rig-builder"), xlOnly: false },
      { label: labels.smartTelescopes, href: localizePath(locale, "/smart-telescopes"), xlOnly: true },
      { label: labels.compare, href: localizePath(locale, "/compare"), xlOnly: false },
    ],
    [labels, locale],
  );

  const catalogNavLinks = React.useMemo(
    () => [
      { label: labels.smartTelescopes, href: localizePath(locale, "/smart-telescopes") },
      { label: labels.telescopes, href: localizePath(locale, "/telescopes") },
      { label: labels.mounts, href: localizePath(locale, "/mounts") },
      { label: labels.cameras, href: localizePath(locale, "/cameras") },
      { label: labels.accessories, href: localizePath(locale, "/accessories") },
      { label: labels.backfocus, href: localizePath(locale, "/backfocus") },
      { label: labels.brands, href: localizePath(locale, "/brands") },
      { label: labels.countries, href: localizePath(locale, "/countries") },
      { label: labels.guides, href: localizePath(locale, "/guides") },
      { label: labels.glossary, href: localizePath(locale, "/glossary") },
      { label: labels.data, href: localizePath(locale, "/data") },
    ],
    [labels, locale],
  );

  const isNavActive = (href: string): boolean => {
    const normalizedCurrent = pathname.endsWith("/") ? pathname : `${pathname}/`;
    return normalizedCurrent === href || normalizedCurrent.startsWith(href);
  };

  const themeOptions: readonly { readonly mode: ThemeMode; readonly label: string; readonly icon: React.ReactNode }[] =
    [
      { mode: "light", label: labels.themeLight, icon: <SunIcon className="size-3.5" aria-hidden="true" /> },
      { mode: "dark", label: labels.themeDark, icon: <MoonIcon className="size-3.5" aria-hidden="true" /> },
      { mode: "red-night", label: labels.themeRedNight, icon: <EyeIcon className="size-3.5" aria-hidden="true" /> },
    ];

  const renderSearchResultsList = (listboxId: string) => (
    <div id={listboxId} role="listbox" aria-label={labels.searchPlaceholder} className="max-h-80 overflow-y-auto p-1.5">
      {results.length === 0 ? (
        <div className="px-3 py-4 text-center text-sm text-muted-foreground">{labels.searchNoResults}</div>
      ) : (
        results.map((entry, index) => {
          const active = index === clampedActiveIndex;
          return (
            <button
              key={`${entry.kind}-${entry.slug}`}
              type="button"
              role="option"
              aria-selected={active}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => navigateToResult(entry)}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                active ? "bg-secondary text-foreground" : "text-foreground hover:bg-secondary/60",
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">
                  {entry.kind === "item" ? `${entry.brandName} ${entry.name}`.trim() : entry.name}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {entry.kind === "item"
                    ? labels.categoryLabels[entry.category]
                    : `${labels.brands} · ${entry.countryCode}`}
                </div>
              </div>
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
  );

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-sm">
      <div className="container-wiki flex h-[var(--header-height)] items-center justify-between gap-2 sm:gap-3">
        {/* Left: Optical Crosshair Brand Mark */}
        <Link
          href={localizePath(locale, "/")}
          className="flex shrink-0 items-center gap-2 rounded-md py-1 text-foreground transition-opacity hover:opacity-90"
        >
          <OpticalReticleLogo />
          <span className="text-[18px] leading-6 font-bold tracking-tight sm:text-[20px]">{labels.siteTitle}</span>
        </Link>

        {/* Center: Primary Navigation (>=1024px) */}
        <nav aria-label="Primary" className="hidden min-w-0 items-center gap-0.5 lg:flex">
          {primaryNav.map((item) => {
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-2.5 py-1.5 text-sm leading-5 whitespace-nowrap transition-colors",
                  item.xlOnly && "hidden xl:inline-flex",
                  active
                    ? "bg-secondary font-semibold text-brand"
                    : "font-medium text-foreground/85 hover:bg-secondary/70 hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}

          <Popover open={catalogMenuOpen} onOpenChange={setCatalogMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-expanded={catalogMenuOpen}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm leading-5 font-medium whitespace-nowrap transition-colors",
                  catalogMenuOpen
                    ? "bg-secondary text-brand"
                    : "text-foreground/85 hover:bg-secondary/70 hover:text-foreground",
                )}
              >
                <span>{labels.menu}</span>
                <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-60 p-1.5">
              <div className="px-2.5 py-1 text-xs font-semibold text-muted-foreground">{labels.wikiGroup}</div>
              <div className="flex flex-col gap-0.5">
                {catalogNavLinks.map((entry) => {
                  const active = isNavActive(entry.href);
                  return (
                    <Link
                      key={entry.href}
                      href={entry.href}
                      onClick={() => setCatalogMenuOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "rounded-md px-2.5 py-1.5 text-sm transition-colors",
                        active ? "bg-secondary font-semibold text-brand" : "text-foreground hover:bg-secondary/70",
                      )}
                    >
                      {entry.label}
                    </Link>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>
        </nav>

        {/* Right: Quick Search + Units + Tri-State Theme + Locale + Mobile Drawer */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Desktop / Tablet Pill Quick Search (>=640px) */}
          <div ref={searchContainerRef} className="relative hidden sm:block">
            <div className="flex h-9 w-36 items-center gap-1.5 rounded-full border border-input bg-card px-2.5 shadow-pill transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 xl:w-44 xl:px-3">
              <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                ref={desktopSearchInputRef}
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveIndex(0);
                  setSearchFocused(true);
                }}
                onFocus={() => setSearchFocused(true)}
                onKeyDown={handleSearchKeyDown}
                placeholder={labels.searchPlaceholder}
                aria-label={labels.searchPlaceholder}
                role="combobox"
                aria-expanded={showDropdown}
                aria-controls="header-quick-search-results"
                aria-autocomplete="list"
                className="w-full min-w-0 bg-transparent text-xs leading-4 text-foreground outline-none placeholder:text-muted-foreground"
              />
              {query.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    desktopSearchInputRef.current?.focus();
                  }}
                  aria-label={labels.searchClear}
                  className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-3" aria-hidden="true" />
                </button>
              ) : (
                <kbd className="hidden rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground md:inline-block">
                  {labels.searchShortcut}
                </kbd>
              )}
            </div>

            {showDropdown ? (
              <div className="agw-animate-pop absolute right-0 mt-2 w-80 rounded-xl border border-border bg-popover shadow-float">
                {renderSearchResultsList("header-quick-search-results")}
              </div>
            ) : null}
          </div>

          {/* Mobile Search Icon Button (<640px) */}
          <Button
            variant="outline"
            size="icon-sm"
            className="rounded-full sm:hidden"
            aria-label={labels.searchPlaceholder}
            aria-expanded={mobileSearchOpen}
            onClick={() => {
              setMobileSearchOpen((prev) => {
                const next = !prev;
                if (next) {
                  window.requestAnimationFrame(() => {
                    mobileSearchInputRef.current?.focus();
                  });
                }
                return next;
              });
            }}
          >
            <SearchIcon className="size-4" aria-hidden="true" />
          </Button>

          {/* Unit Toggle: mm/kg | in/lb (>=768px) */}
          <div
            role="group"
            aria-label={labels.unitSystem}
            className="hidden h-9 items-center rounded-full border border-input bg-secondary p-0.5 text-xs tabular-nums md:inline-flex"
          >
            <button
              type="button"
              onClick={() => setUnitSystem("metric")}
              aria-pressed={unitSystem === "metric"}
              className={cn(
                "h-full rounded-full px-2 font-medium whitespace-nowrap transition-colors",
                unitSystem === "metric"
                  ? "bg-card font-semibold text-foreground shadow-pill"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {labels.metricShort}
            </button>
            <button
              type="button"
              onClick={() => setUnitSystem("imperial")}
              aria-pressed={unitSystem === "imperial"}
              className={cn(
                "h-full rounded-full px-2 font-medium whitespace-nowrap transition-colors",
                unitSystem === "imperial"
                  ? "bg-card font-semibold text-foreground shadow-pill"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {labels.imperialShort}
            </button>
          </div>

          {/* Tri-State Theme Switcher: Light | Dark | Red Night (Always Visible) */}
          <div
            role="group"
            aria-label={labels.theme}
            className="inline-flex h-9 items-center rounded-full border border-input bg-secondary p-0.5"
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
                    "inline-flex size-7 items-center justify-center rounded-full transition-colors",
                    active
                      ? option.mode === "red-night"
                        ? "bg-brand text-brand-foreground shadow-pill"
                        : "bg-card text-brand shadow-pill"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.icon}
                </button>
              );
            })}
          </div>

          {/* 6-Language Switcher (>=640px) */}
          <div className="hidden sm:block">
            <Popover open={localeMenuOpen} onOpenChange={setLocaleMenuOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="pill-sm" className="h-9 px-2.5" aria-label={labels.language}>
                  <GlobeIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  <span className="font-mono text-xs font-semibold uppercase">{locale}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-44 p-1.5">
                <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">{labels.language}</div>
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
                          "flex items-center justify-between rounded-md px-2.5 py-1.5 text-sm transition-colors",
                          active ? "bg-secondary font-semibold text-brand" : "text-foreground hover:bg-secondary/70",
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

          {/* Mobile Drawer Trigger (<1024px) */}
          <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
            <Button
              variant="outline"
              size="icon-sm"
              className="rounded-full lg:hidden"
              aria-label={labels.openMenu}
              onClick={() => setDrawerOpen(true)}
            >
              <MenuIcon className="size-4" aria-hidden="true" />
            </Button>

            <DialogContent
              showCloseButton={false}
              className="fixed top-0 right-0 left-auto h-dvh w-[min(320px,88vw)] max-w-none translate-x-0 translate-y-0 gap-0 overflow-y-auto rounded-none rounded-l-xl border-y-0 border-r-0 p-5"
            >
              <div className="flex items-center justify-between gap-2 pb-4">
                <DialogTitle className="flex items-center gap-2 text-base font-bold">
                  <OpticalReticleLogo />
                  <span>{labels.siteTitle}</span>
                </DialogTitle>
                <DialogClose asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={labels.closeMenu}>
                    <XIcon className="size-4" aria-hidden="true" />
                  </Button>
                </DialogClose>
              </div>

              <Separator className="mb-4" />

              <div className="flex flex-col gap-5">
                {/* Workbenches */}
                <div className="flex flex-col gap-1">
                  <div className="px-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {labels.toolsGroup}
                  </div>
                  <Link
                    href={localizePath(locale, "/fov-simulator")}
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-md px-2.5 py-2 text-sm font-medium text-foreground hover:bg-secondary"
                  >
                    {labels.fovSimulator}
                  </Link>
                  <Link
                    href={localizePath(locale, "/rig-builder")}
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-md px-2.5 py-2 text-sm font-medium text-foreground hover:bg-secondary"
                  >
                    {labels.rigBuilder}
                  </Link>
                </div>

                {/* Catalog & Guides */}
                <div className="flex flex-col gap-1">
                  <div className="px-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {labels.wikiGroup}
                  </div>
                  {[
                    { label: labels.smartTelescopes, path: "/smart-telescopes" },
                    { label: labels.telescopes, path: "/telescopes" },
                    { label: labels.mounts, path: "/mounts" },
                    { label: labels.cameras, path: "/cameras" },
                    { label: labels.accessories, path: "/accessories" },
                    { label: labels.compare, path: "/compare" },
                    { label: labels.backfocus, path: "/backfocus" },
                    { label: labels.brands, path: "/brands" },
                    { label: labels.countries, path: "/countries" },
                    { label: labels.guides, path: "/guides" },
                    { label: labels.glossary, path: "/glossary" },
                    { label: labels.data, path: "/data" },
                  ].map((item) => (
                    <Link
                      key={item.path}
                      href={localizePath(locale, item.path)}
                      onClick={() => setDrawerOpen(false)}
                      className="rounded-md px-2.5 py-1.5 text-sm text-foreground hover:bg-secondary"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>

                <Separator />

                {/* Mobile Preferences: Units & Region */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">{labels.unitSystem}</span>
                    <div className="inline-flex h-8 items-center rounded-full border border-input bg-secondary p-0.5 text-xs tabular-nums">
                      <button
                        type="button"
                        onClick={() => setUnitSystem("metric")}
                        className={cn(
                          "h-full rounded-full px-2.5 font-medium",
                          unitSystem === "metric" ? "bg-card text-foreground shadow-pill" : "text-muted-foreground",
                        )}
                      >
                        {labels.metricShort}
                      </button>
                      <button
                        type="button"
                        onClick={() => setUnitSystem("imperial")}
                        className={cn(
                          "h-full rounded-full px-2.5 font-medium",
                          unitSystem === "imperial" ? "bg-card text-foreground shadow-pill" : "text-muted-foreground",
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
                          className={cn(
                            "rounded-md border py-1 text-xs font-semibold transition-colors",
                            region === code
                              ? "border-brand bg-brand text-brand-foreground"
                              : "border-input bg-card text-foreground hover:border-brand",
                          )}
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mobile 6-Language Grid */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">{labels.language}</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SUPPORTED_LOCALES.map((targetLocale) => {
                        const active = targetLocale === locale;
                        return (
                          <Link
                            key={targetLocale}
                            href={switchLocalePathname(pathname, targetLocale)}
                            onClick={() => setDrawerOpen(false)}
                            className={cn(
                              "flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs font-medium",
                              active
                                ? "border-brand bg-secondary font-semibold text-brand"
                                : "border-border bg-card text-foreground hover:bg-secondary/60",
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
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Expandable Mobile Quick Search Bar (<640px) */}
      {mobileSearchOpen ? (
        <div className="border-t border-border bg-card px-5 py-3 sm:hidden">
          <div className="flex h-10 items-center gap-2 rounded-full border border-input bg-background px-3.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={mobileSearchInputRef}
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
                setSearchFocused(true);
              }}
              onFocus={() => setSearchFocused(true)}
              onKeyDown={handleSearchKeyDown}
              placeholder={labels.searchPlaceholder}
              aria-label={labels.searchPlaceholder}
              className="w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setMobileSearchOpen(false);
              }}
              aria-label={labels.searchClear}
              className="rounded-full p-1 text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
          {query.trim().length > 0 ? (
            <div className="mt-2 rounded-xl border border-border bg-popover shadow-float">
              {renderSearchResultsList("mobile-quick-search-results")}
            </div>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
