"use client";

import * as React from "react";
import { LOCALE_META } from "@astrogear/catalog/runtime";
import type { GeoRegion, Locale, ThemeMode, UnitSystem } from "@/lib/types";
import { REGION_STORAGE_KEY, THEME_STORAGE_KEY, UNIT_STORAGE_KEY } from "./ThemeInitScript";

const THEME_ORDER: readonly ThemeMode[] = ["light", "dark", "red-night"];

const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === THEME_STORAGE_KEY ||
      event.key === UNIT_STORAGE_KEY ||
      event.key === REGION_STORAGE_KEY
    ) {
      notifyListeners();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function isThemeMode(value: string | null | undefined): value is ThemeMode {
  return value === "light" || value === "dark" || value === "red-night";
}

function isUnitSystem(value: string | null | undefined): value is UnitSystem {
  return value === "metric" || value === "imperial";
}

function isGeoRegion(value: string | null | undefined): value is GeoRegion {
  return value === "EU" || value === "NA" || value === "UK" || value === "JP";
}

function readStoredString(key: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredString(key: string, value: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function getThemeSnapshot(): ThemeMode {
  const stored = readStoredString(THEME_STORAGE_KEY);
  if (isThemeMode(stored)) {
    return stored;
  }
  if (typeof document !== "undefined") {
    const domTheme = document.documentElement.dataset["theme"];
    if (isThemeMode(domTheme)) {
      return domTheme;
    }
  }
  return "light";
}

function getServerThemeSnapshot(): ThemeMode {
  return "light";
}

export interface SitePreferencesContextValue {
  readonly theme: ThemeMode;
  readonly unitSystem: UnitSystem;
  readonly region: GeoRegion;
  setTheme(next: ThemeMode): void;
  cycleTheme(): void;
  setUnitSystem(next: UnitSystem): void;
  toggleUnitSystem(): void;
  setRegion(next: GeoRegion): void;
}

const SitePreferencesContext = React.createContext<SitePreferencesContextValue | null>(null);

export interface SitePreferencesProviderProps {
  readonly locale: Locale;
  readonly children: React.ReactNode;
}

export function SitePreferencesProvider({ locale, children }: SitePreferencesProviderProps) {
  const localeDefaults = LOCALE_META[locale];
  const defaultUnit = localeDefaults.defaultUnitSystem;
  const defaultRegion = localeDefaults.defaultRegion;

  const theme = React.useSyncExternalStore(subscribePreferences, getThemeSnapshot, getServerThemeSnapshot);

  const unitSystem = React.useSyncExternalStore<UnitSystem>(
    subscribePreferences,
    () => {
      const stored = readStoredString(UNIT_STORAGE_KEY);
      return isUnitSystem(stored) ? stored : defaultUnit;
    },
    () => defaultUnit,
  );

  const region = React.useSyncExternalStore<GeoRegion>(
    subscribePreferences,
    () => {
      const stored = readStoredString(REGION_STORAGE_KEY);
      return isGeoRegion(stored) ? stored : defaultRegion;
    },
    () => defaultRegion,
  );

  React.useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
  }, [theme]);

  const setTheme = React.useCallback((next: ThemeMode) => {
    document.documentElement.dataset["theme"] = next;
    writeStoredString(THEME_STORAGE_KEY, next);
    notifyListeners();
  }, []);

  const cycleTheme = React.useCallback(() => {
    const currentIndex = THEME_ORDER.indexOf(theme);
    const nextTheme = THEME_ORDER[(currentIndex + 1) % THEME_ORDER.length] ?? "light";
    setTheme(nextTheme);
  }, [setTheme, theme]);

  const setUnitSystem = React.useCallback((next: UnitSystem) => {
    writeStoredString(UNIT_STORAGE_KEY, next);
    notifyListeners();
  }, []);

  const toggleUnitSystem = React.useCallback(() => {
    setUnitSystem(unitSystem === "metric" ? "imperial" : "metric");
  }, [setUnitSystem, unitSystem]);

  const setRegion = React.useCallback((next: GeoRegion) => {
    writeStoredString(REGION_STORAGE_KEY, next);
    notifyListeners();
  }, []);

  const value = React.useMemo<SitePreferencesContextValue>(
    () => ({
      theme,
      unitSystem,
      region,
      setTheme,
      cycleTheme,
      setUnitSystem,
      toggleUnitSystem,
      setRegion,
    }),
    [theme, unitSystem, region, setTheme, cycleTheme, setUnitSystem, toggleUnitSystem, setRegion],
  );

  return <SitePreferencesContext.Provider value={value}>{children}</SitePreferencesContext.Provider>;
}

export function useSitePreferences(): SitePreferencesContextValue {
  const context = React.useContext(SitePreferencesContext);
  if (context === null) {
    throw new Error("useSitePreferences must be used inside SitePreferencesProvider");
  }
  return context;
}
