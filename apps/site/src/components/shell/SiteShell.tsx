import type { ReactNode } from "react";
import { getQuickSearchIndex, getTranslator } from "@/lib/data";
import type { Locale } from "@/lib/types";
import { Footer } from "./Footer";
import { Header, type HeaderLabels } from "./Header";
import { SitePreferencesProvider } from "./SitePreferencesProvider";

export interface SiteShellProps {
  readonly locale: Locale;
  readonly children: ReactNode;
}

const SHORT_NAV_LABELS: Readonly<
  Record<
    Locale,
    {
      readonly rigShort: string;
      readonly catalog: string;
      readonly searchPlaceholder: string;
      readonly searchSubmit: string;
    }
  >
> = {
  en: {
    rigShort: "Rig Builder",
    catalog: "Catalog",
    searchPlaceholder: "Search gear, brands...",
    searchSubmit: "Search",
  },
  de: {
    rigShort: "Rig-Planer",
    catalog: "Katalog",
    searchPlaceholder: "Geräte, Marken suchen...",
    searchSubmit: "Suchen",
  },
  fr: {
    rigShort: "Configurateur",
    catalog: "Catalogue",
    searchPlaceholder: "Chercher un équipement...",
    searchSubmit: "Rechercher",
  },
  es: {
    rigShort: "Configurador",
    catalog: "Catálogo",
    searchPlaceholder: "Buscar equipos, marcas...",
    searchSubmit: "Buscar",
  },
  ja: { rigShort: "機材構成", catalog: "カタログ", searchPlaceholder: "機材・ブランドを検索...", searchSubmit: "検索" },
  zh: { rigShort: "配单器", catalog: "器材库", searchPlaceholder: "搜索器材、品牌...", searchSubmit: "搜索" },
};

export function SiteShell({ locale, children }: SiteShellProps) {
  const translator = getTranslator(locale);
  const { t } = translator;
  const searchIndex = getQuickSearchIndex(locale);
  const shortNav = SHORT_NAV_LABELS[locale];

  const headerLabels: HeaderLabels = {
    siteTitle: t("site.title"),
    fovSimulator: t("nav.fovSimulator"),
    rigBuilder: t("nav.rigBuilder"),
    rigBuilderShort: translator.has("nav.rigBuilderShort") ? t("nav.rigBuilderShort") : shortNav.rigShort,
    catalog: translator.has("nav.catalog") ? t("nav.catalog") : shortNav.catalog,
    smartTelescopes: t("nav.smartTelescopes"),
    telescopes: t("nav.telescopes"),
    mounts: t("nav.mounts"),
    cameras: t("nav.cameras"),
    accessories: t("nav.accessories"),
    compare: t("nav.compare"),
    brands: t("nav.brands"),
    countries: t("nav.countries"),
    backfocus: t("nav.backfocus"),
    guides: t("nav.guides"),
    glossary: t("nav.glossary"),
    data: t("nav.data"),
    about: t("nav.about"),
    menu: t("nav.menu"),
    openMenu: t("nav.openMenu"),
    closeMenu: t("nav.closeMenu"),
    searchPlaceholder: translator.has("nav.searchPlaceholderShort")
      ? t("nav.searchPlaceholderShort")
      : shortNav.searchPlaceholder,
    searchSubmit: shortNav.searchSubmit,
    searchNoResults: t("nav.searchNoResults"),
    searchClear: t("nav.searchClear"),
    language: t("nav.language"),
    region: t("nav.region"),
    theme: t("nav.theme"),
    themeLight: t("nav.themeLight"),
    themeDark: t("nav.themeDark"),
    themeRedNight: t("nav.themeRedNight"),
    unitSystem: t("nav.unitSystem"),
    metricShort: t("units.metricShort"),
    imperialShort: t("units.imperialShort"),
    toolsGroup: t("nav.toolsGroup"),
    wikiGroup: t("nav.wikiGroup"),
    legacyLabel: t("lifecycle.bankrupt_legacy"),
    regionLabels: {
      EU: t("detail.region.EU"),
      NA: t("detail.region.NA"),
      UK: t("detail.region.UK"),
      JP: t("detail.region.JP"),
    },
    categoryLabels: {
      smart_telescope: t("nav.smartTelescopes"),
      ota: t("nav.telescopes"),
      mount: t("nav.mounts"),
      camera: t("nav.cameras"),
      optical_accessory: t("nav.accessories"),
      filter: t("nav.accessories"),
    },
  };

  return (
    <SitePreferencesProvider locale={locale}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-foreground"
      >
        {t("site.skipToContent")}
      </a>
      <Header locale={locale} labels={headerLabels} searchIndex={searchIndex} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer locale={locale} translator={translator} />
    </SitePreferencesProvider>
  );
}
