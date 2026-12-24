import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRightIcon,
  CameraIcon,
  CheckCircle2Icon,
  CompassIcon,
  CrosshairIcon,
  DatabaseIcon,
  GlobeIcon,
  LayersIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  TelescopeIcon,
  WrenchIcon,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { JsonLd } from "@/components/shell";
import {
  getBackfocusPath,
  getBrandsByCountry,
  getCountryPath,
  getEditorial,
  getGuidePath,
  getItemsByCategory,
  getOpenDataSummary,
  getSiteConfig,
  getTranslator,
  getVsPath,
  localizePath,
} from "@/lib/data";
import { buildPageMetadata } from "@/lib/seo";
import type { CuratedBackfocusEntry, Locale } from "@/lib/types";

const ORIGIN_COUNTRY_ORDER: readonly string[] = ["CN", "JP", "US", "FR", "DE", "TW"];

const FEATURED_BACKFOCUS_SLUGS: readonly string[] = [
  "askar-fra400-07x-with-zwo-asi2600mc-pro",
  "askar-fra400-07x-with-zwo-asi2600mc-pro-l-extreme",
  "redcat-51-with-zwo-asi2600mc-pro",
  "celestron-edgehd-8-07x-with-zwo-asi2600mc-pro",
  "askar-103apo-08x-with-zwo-asi2600mc-pro",
  "takahashi-fsq-106edx4-645rd-with-zwo-asi6200mc-pro",
];

const FEATURED_VS_SLUGS: readonly string[] = [
  "seestar-s50-vs-dwarf-3",
  "seestar-s50-vs-vespera-ii",
  "zwo-am5n-vs-sky-watcher-wave-150i",
  "sky-watcher-eq6-r-pro-vs-zwo-am5n",
  "askar-fra400-vs-redcat-51",
  "zwo-asi2600mc-pro-vs-zwo-asi533mc-pro",
];

export function buildHomeMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/",
    title: `${t("site.title")} — ${t("site.tagline")}`,
    description: t("site.description"),
  });
}

function pickFeaturedBySlug<T extends { readonly slug: string }>(
  items: readonly T[],
  preferredSlugs: readonly string[],
  limit: number,
): T[] {
  const bySlug = new Map<string, T>(items.map((item) => [item.slug, item]));
  const picked: T[] = [];
  for (const slug of preferredSlugs) {
    const found = bySlug.get(slug);
    if (found !== undefined) {
      picked.push(found);
    }
  }
  if (picked.length < limit) {
    for (const item of items) {
      if (picked.length >= limit) {
        break;
      }
      if (!picked.some((p) => p.slug === item.slug)) {
        picked.push(item);
      }
    }
  }
  return picked.slice(0, limit);
}

export interface HomeViewProps {
  readonly locale: Locale;
}

export function HomeView({ locale }: HomeViewProps) {
  const { t } = getTranslator(locale);
  const editorial = getEditorial(locale);
  const openData = getOpenDataSummary();
  const site = getSiteConfig();

  // Live hardware category counts
  const smartCount = getItemsByCategory("smart_telescope").length;
  const otaCount = getItemsByCategory("ota").length;
  const mountCount = getItemsByCategory("mount").length;
  const cameraCount = getItemsByCategory("camera").length;
  const opticalAccessoryCount = getItemsByCategory("optical_accessory").length;
  const filterCount = getItemsByCategory("filter").length;
  const accessoriesCombinedCount = opticalAccessoryCount + filterCount;

  const fovBasePath = localizePath(locale, "/fov-simulator");
  const rigBasePath = localizePath(locale, "/rig-builder");

  const fovQuickScenarios = [
    {
      label: "Seestar S50 vs DWARF 3 on M31",
      href: `${fovBasePath}?m=s&s=zwo-seestar-s50,dwarflab-dwarf-3&t=m31`,
    },
    {
      label: "S50 + DWARF 3 + Vespera II (2×2)",
      href: `${fovBasePath}?m=s&s=zwo-seestar-s50,dwarflab-dwarf-3,vaonis-vespera-ii&t=m31&ms=2x2`,
    },
    {
      label: "RedCat 51 + ASI2600MC on M42",
      href: `${fovBasePath}?m=c&o=william-optics-redcat-51-wifd&c=zwo-asi2600mc-pro&t=m42`,
    },
  ];

  const rigQuickScenarios = [
    {
      label: "Askar FRA400 + 0.7x 55mm",
      href: `${rigBasePath}?o=askar-fra400&mt=zwo-am5n&c=zwo-asi2600mc-pro&rd=askar-fra400-07x-reducer`,
    },
    {
      label: "ZWO AM5N Harmonic Payload",
      href: `${rigBasePath}?o=william-optics-redcat-51-wifd&mt=zwo-am5n&c=zwo-asi2600mc-pro`,
    },
    {
      label: 'EdgeHD 8" + 0.7x (105mm)',
      href: `${rigBasePath}?o=celestron-edgehd-8&mt=sky-watcher-eq6-r-pro&c=zwo-asi2600mc-pro&rd=celestron-07x-reducer-edgehd-8`,
    },
  ];

  const categoryEntries = [
    {
      key: "smart_telescope",
      title: t("nav.smartTelescopes"),
      count: smartCount,
      subCount: null,
      href: localizePath(locale, "/smart-telescopes"),
      icon: SparklesIcon,
    },
    {
      key: "ota",
      title: t("nav.telescopes"),
      count: otaCount,
      subCount: null,
      href: localizePath(locale, "/telescopes"),
      icon: TelescopeIcon,
    },
    {
      key: "mount",
      title: t("nav.mounts"),
      count: mountCount,
      subCount: null,
      href: localizePath(locale, "/mounts"),
      icon: CompassIcon,
    },
    {
      key: "camera",
      title: t("nav.cameras"),
      count: cameraCount,
      subCount: null,
      href: localizePath(locale, "/cameras"),
      icon: CameraIcon,
    },
    {
      key: "accessories",
      title: t("nav.accessories"),
      count: accessoriesCombinedCount,
      subCount: `${String(opticalAccessoryCount)} + ${String(filterCount)}`,
      href: localizePath(locale, "/accessories"),
      icon: SlidersHorizontalIcon,
    },
  ];

  const featuredVs = pickFeaturedBySlug(editorial.curatedVs, FEATURED_VS_SLUGS, 6);
  const featuredBackfocus: CuratedBackfocusEntry[] = pickFeaturedBySlug(
    editorial.curatedBackfocus,
    FEATURED_BACKFOCUS_SLUGS,
    6,
  );
  const featuredGuides = editorial.guides.slice(0, 3);

  const webSiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.siteName,
    url: site.siteOrigin,
    description: t("site.description"),
  };

  return (
    <div className="container-wiki flex flex-col gap-10 py-6 md:py-8">
      <JsonLd data={webSiteJsonLd} />

      {/* Above-the-Fold Zero-Fluff Engineering Header + Dual Core Interactive Workbench Cards */}
      <section aria-labelledby="home-hero-heading" className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand">{t("home.heroBadge")}</Badge>
            <Badge variant="safe" className="gap-1">
              <ShieldCheckIcon className="size-3" aria-hidden="true" />
              <span>{t("fov.cleanBadge")}</span>
            </Badge>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {openData.totalItems} {t("data.recordCount")} · {openData.totalBrands} {t("data.brandCount")}
            </span>
          </div>
          <h1
            id="home-hero-heading"
            className="text-[var(--text-2xl)] leading-[var(--leading-2xl)] font-bold tracking-tight text-foreground"
          >
            {t("home.heroTitle")}
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">{t("home.heroSubtitle")}</p>
        </div>

        {/* Dual Workbench Direct-Launch Cards */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Workbench 1: Dual-Track FOV & Sampling Simulator */}
          <Card variant="workbench" className="overflow-hidden border-brand/25">
            <CardHeader className="bg-secondary/35 pb-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground">
                    <CrosshairIcon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <CardTitle className="text-lg">{t("home.toolFovTitle")}</CardTitle>
                    <CardDescription className="mt-0.5">{t("home.toolFovDesc")}</CardDescription>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
              <ul className="flex flex-col gap-2 text-sm text-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-status-safe-stroke" aria-hidden="true" />
                  <span>{t("home.toolFovBullet1")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-status-safe-stroke" aria-hidden="true" />
                  <span>{t("home.toolFovBullet2")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-status-safe-stroke" aria-hidden="true" />
                  <span>{t("home.toolFovBullet3")}</span>
                </li>
              </ul>

              {/* Quick-Launch Scenario Capsules */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {fovQuickScenarios.map((scenario) => (
                    <Link
                      key={scenario.href}
                      href={scenario.href}
                      className="inline-flex items-center gap-1 rounded-full border border-input bg-card px-2.5 py-1 font-mono text-xs text-foreground transition-colors hover:border-brand hover:text-brand"
                    >
                      <span>{scenario.label}</span>
                      <ArrowRightIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </div>

              <div className="pt-1">
                <Button asChild variant="brand" size="lg" className="w-full sm:w-auto">
                  <Link href={fovBasePath}>
                    <CrosshairIcon className="size-4" aria-hidden="true" />
                    <span>{t("home.ctaFov")}</span>
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Workbench 2: Deep-Sky Rig Payload & 55mm Backfocus Builder */}
          <Card variant="workbench" className="overflow-hidden border-brand/25">
            <CardHeader className="bg-secondary/35 pb-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground">
                    <WrenchIcon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <CardTitle className="text-lg">{t("home.toolRigTitle")}</CardTitle>
                    <CardDescription className="mt-0.5">{t("home.toolRigDesc")}</CardDescription>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
              <ul className="flex flex-col gap-2 text-sm text-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-status-safe-stroke" aria-hidden="true" />
                  <span>{t("home.toolRigBullet1")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-status-safe-stroke" aria-hidden="true" />
                  <span>{t("home.toolRigBullet2")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-status-safe-stroke" aria-hidden="true" />
                  <span>{t("home.toolRigBullet3")}</span>
                </li>
              </ul>

              {/* Quick-Launch Scenario Capsules */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {rigQuickScenarios.map((scenario) => (
                    <Link
                      key={scenario.href}
                      href={scenario.href}
                      className="inline-flex items-center gap-1 rounded-full border border-input bg-card px-2.5 py-1 font-mono text-xs text-foreground transition-colors hover:border-brand hover:text-brand"
                    >
                      <span>{scenario.label}</span>
                      <ArrowRightIcon className="size-3 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </div>

              <div className="pt-1">
                <Button asChild variant="brand" size="lg" className="w-full sm:w-auto">
                  <Link href={rigBasePath}>
                    <WrenchIcon className="size-4" aria-hidden="true" />
                    <span>{t("home.ctaRig")}</span>
                    <ArrowRightIcon className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <p className="text-xs text-muted-foreground">{t("home.cleanToolsNote")}</p>
      </section>

      {/* 6-Category Hardware Catalog Quick Browse */}
      <section aria-labelledby="home-categories-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="home-categories-heading"
              className="text-[var(--text-xl)] leading-[var(--leading-xl)] font-bold tracking-tight text-foreground"
            >
              {t("home.categoriesHeading")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("home.categoriesSubtitle")}</p>
          </div>
          <Link
            href={localizePath(locale, "/compare")}
            className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
          >
            <ScaleIcon className="size-4" aria-hidden="true" />
            <span>{t("nav.compare")}</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {categoryEntries.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.key}
                href={cat.href}
                className="group flex flex-col justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-brand"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex size-9 items-center justify-center rounded-md bg-secondary text-brand">
                    <Icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-2xl font-bold text-foreground tabular-nums">{cat.count}</span>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm font-semibold text-foreground group-hover:text-brand">{cat.title}</span>
                    <ArrowRightIcon
                      className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                      aria-hidden="true"
                    />
                  </div>
                  {cat.subCount !== null ? (
                    <div className="mt-0.5 font-mono text-xs text-muted-foreground tabular-nums">({cat.subCount})</div>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Popular A vs B Curated Comparisons */}
      <section aria-labelledby="home-vs-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="home-vs-heading"
            className="text-[var(--text-xl)] leading-[var(--leading-xl)] font-bold tracking-tight text-foreground"
          >
            {t("home.curatedVsHeading")}
          </h2>
          <Link
            href={localizePath(locale, "/compare")}
            className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
          >
            <span>{t("common.showAll")}</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {featuredVs.map((vs) => (
            <Link
              key={vs.slug}
              href={getVsPath(vs.slug, locale)}
              className="group flex flex-col justify-between gap-2.5 rounded-lg border border-border bg-card p-4 transition-colors hover:border-brand"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="line-clamp-2 text-[var(--text-base)] leading-[var(--leading-base)] font-semibold text-foreground group-hover:text-brand">
                  {vs.title}
                </h3>
                <ArrowRightIcon
                  className="mt-1 size-4 shrink-0 text-muted-foreground group-hover:text-brand"
                  aria-hidden="true"
                />
              </div>
              <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{vs.verdict}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Popular Backfocus Recipes */}
      <section aria-labelledby="home-backfocus-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="home-backfocus-heading"
            className="text-[var(--text-xl)] leading-[var(--leading-xl)] font-bold tracking-tight text-foreground"
          >
            {t("home.curatedBackfocusHeading")}
          </h2>
          <Link
            href={localizePath(locale, "/backfocus")}
            className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
          >
            <span>{t("common.showAll")}</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {featuredBackfocus.map((bf) => (
            <Link
              key={bf.slug}
              href={getBackfocusPath(bf.slug, locale)}
              className="group flex flex-col justify-between gap-2.5 rounded-lg border border-border bg-card p-4 transition-colors hover:border-brand"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <LayersIcon className="size-4 shrink-0 text-brand" aria-hidden="true" />
                  <h3 className="line-clamp-2 text-[var(--text-base)] leading-[var(--leading-base)] font-semibold text-foreground group-hover:text-brand">
                    {bf.title}
                  </h3>
                </div>
                <ArrowRightIcon
                  className="mt-1 size-4 shrink-0 text-muted-foreground group-hover:text-brand"
                  aria-hidden="true"
                />
              </div>
              <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{bf.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* 6 Origin Countries Grid */}
      <section aria-labelledby="home-origins-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="home-origins-heading"
            className="text-[var(--text-xl)] leading-[var(--leading-xl)] font-bold tracking-tight text-foreground"
          >
            {t("home.originsHeading")}
          </h2>
          <Link
            href={localizePath(locale, "/countries")}
            className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
          >
            <GlobeIcon className="size-4" aria-hidden="true" />
            <span>{t("nav.countries")}</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ORIGIN_COUNTRY_ORDER.map((code) => {
            const brandCount = getBrandsByCountry(code).length;
            return (
              <Link
                key={code}
                href={getCountryPath(code, locale)}
                className="group flex flex-col gap-2 rounded-lg border border-border bg-card p-4 transition-colors hover:border-brand"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-xs font-bold text-brand">
                      {code}
                    </span>
                    <span className="text-sm font-semibold text-foreground group-hover:text-brand">
                      {t(`country.${code}`)}
                    </span>
                  </div>
                  <Badge variant="outline" className="font-mono text-xs tabular-nums">
                    {brandCount} {t("nav.brands")}
                  </Badge>
                </div>
                <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{t(`country.${code}.desc`)}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Technical Guides + Open Dataset (/data/) Strip */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Technical Guides Preview */}
        <div className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[var(--text-xl)] leading-[var(--leading-xl)] font-bold tracking-tight text-foreground">
              {t("home.guidesHeading")}
            </h2>
            <Link
              href={localizePath(locale, "/guides")}
              className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
            >
              <span>{t("common.showAll")}</span>
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {featuredGuides.map((guide) => (
              <Link
                key={guide.slug}
                href={getGuidePath(guide.slug, locale)}
                className="group flex flex-col justify-between gap-2 rounded-lg border border-border bg-card p-4 transition-colors hover:border-brand"
              >
                <h3 className="line-clamp-2 text-sm font-semibold text-foreground group-hover:text-brand">
                  {guide.title}
                </h3>
                <p className="line-clamp-3 text-xs leading-5 text-muted-foreground">{guide.summary}</p>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {t("guides.readingTime", { minutes: guide.readingMinutes })}
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* Open Data (/data/) Entry Card */}
        <Card className="flex flex-col justify-between">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="adapter" className="font-mono">
                {openData.license}
              </Badge>
              <DatabaseIcon className="size-4 text-brand" aria-hidden="true" />
            </div>
            <CardTitle className="mt-2 text-base">{t("data.pageTitle")}</CardTitle>
            <CardDescription>{t("data.pageSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-4">
            <div className="flex flex-wrap gap-1.5 font-mono text-xs text-muted-foreground tabular-nums">
              <Badge variant="outline">JSON</Badge>
              <Badge variant="outline">CSV</Badge>
              <Badge variant="outline">Schema</Badge>
              <Badge variant="secondary">{openData.totalItems} items</Badge>
            </div>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link href={localizePath(locale, "/data")}>
                <DatabaseIcon className="size-4" aria-hidden="true" />
                <span>{t("nav.data")}</span>
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
