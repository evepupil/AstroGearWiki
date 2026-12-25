import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRightIcon } from "lucide-react";
import {
  CountryCard,
  ProductCard,
  ProductCarousel,
  ProductDirectory,
  buildEnumLabels,
  type ProductCardLabels,
  type ProductDirectoryGroup,
} from "@/components/catalog";
import { JsonLd } from "@/components/shell";
import { HomeMiniFov } from "@/features/home-mini-fov";
import {
  getAllBrands,
  getAllItems,
  getBackfocusPath,
  getBrandsByCountry,
  getCountryPath,
  getEditorial,
  getGearPath,
  getItemsByCategory,
  getSiteConfig,
  getTranslator,
  getVsPath,
  localizePath,
} from "@/lib/data";
import { buildPageMetadata } from "@/lib/seo";
import type { CatalogItem, CuratedBackfocusEntry, Locale, SmartTelescopeItem } from "@/lib/types";

const ORIGIN_COUNTRY_ORDER: readonly string[] = ["CN", "JP", "US", "FR", "DE", "TW"];

const HERO_SMART_SCOPE_SLUGS: readonly string[] = [
  "zwo-seestar-s50",
  "dwarflab-dwarf-3",
  "vaonis-vespera-ii",
  "zwo-seestar-s30",
  "zwo-seestar-s50-pro",
  "celestron-origin",
];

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

const HOME_EXTRA_COPY: Readonly<
  Record<
    Locale,
    {
      readonly shelfOtas: string;
      readonly shelfMounts: string;
      readonly shelfCameras: string;
      readonly allGearTitle: string;
      readonly showMore: string;
      readonly scopesPicker: string;
      readonly previous: string;
      readonly next: string;
    }
  >
> = {
  en: {
    shelfOtas: "Popular Refractors & OTAs",
    shelfMounts: "Harmonic & EQ Mounts",
    shelfCameras: "Cooled Astro Cameras",
    allGearTitle: "All Equipment",
    showMore: "Show more",
    scopesPicker: "Smart Scopes",
    previous: "Previous",
    next: "Next",
  },
  de: {
    shelfOtas: "Beliebte Refraktoren & OTAs",
    shelfMounts: "Harmonic- & EQ-Montierungen",
    shelfCameras: "Gekühlte Astrokameras",
    allGearTitle: "Alle Geräte",
    showMore: "Mehr anzeigen",
    scopesPicker: "Smart-Teleskope",
    previous: "Zurück",
    next: "Weiter",
  },
  fr: {
    shelfOtas: "Réfracteurs & tubes optiques",
    shelfMounts: "Montures harmoniques & EQ",
    shelfCameras: "Caméras astro refroidies",
    allGearTitle: "Tout le matériel",
    showMore: "Afficher plus",
    scopesPicker: "Télescopes intelligents",
    previous: "Précédent",
    next: "Suivant",
  },
  es: {
    shelfOtas: "Refractores y tubos ópticos",
    shelfMounts: "Monturas armónicas y EQ",
    shelfCameras: "Cámaras astro refrigeradas",
    allGearTitle: "Todo el equipo",
    showMore: "Mostrar más",
    scopesPicker: "Telescopios inteligentes",
    previous: "Anterior",
    next: "Siguiente",
  },
  ja: {
    shelfOtas: "人気の鏡筒・屈折望遠鏡",
    shelfMounts: "波動歯車・赤道儀架台",
    shelfCameras: "冷却天体カメラ",
    allGearTitle: "すべての機材一覧",
    showMore: "もっと見る",
    scopesPicker: "スマート望遠鏡",
    previous: "前へ",
    next: "次へ",
  },
  zh: {
    shelfOtas: "热门折射镜与望远镜镜筒",
    shelfMounts: "谐波与德式赤道仪",
    shelfCameras: "冷冻深空天文相机",
    allGearTitle: "全部器材型号索引",
    showMore: "展开更多",
    scopesPicker: "智能望远镜",
    previous: "上一页",
    next: "下一页",
  },
};

export function buildHomeMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  return buildPageMetadata({
    locale,
    pathname: "/",
    title: `${t("site.title")} — ${t("site.tagline")}`,
    description: t("site.description"),
    absoluteTitle: true,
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
      if (picked.length >= limit) break;
      if (!picked.some((p) => p.slug === item.slug)) {
        picked.push(item);
      }
    }
  }
  return picked.slice(0, limit);
}

/**
 * Prioritize items with real product photography first, then spread across brands for visual variety.
 */
function pickShelfItems(
  items: readonly CatalogItem[],
  preferredSlugs: readonly string[],
  limit: number,
): CatalogItem[] {
  const withImage = (item: CatalogItem): number => (item.image !== undefined ? 0 : 1);
  const bySlug = new Map(items.map((i) => [i.slug, i]));
  const picked: CatalogItem[] = [];
  const seen = new Set<string>();

  for (const slug of preferredSlugs) {
    const found = bySlug.get(slug);
    if (found !== undefined && !seen.has(found.slug)) {
      picked.push(found);
      seen.add(found.slug);
    }
  }

  const remaining = items
    .filter((item) => !seen.has(item.slug))
    .sort((a, b) => {
      const imgDiff = withImage(a) - withImage(b);
      if (imgDiff !== 0) return imgDiff;
      return a.name.localeCompare(b.name);
    });

  for (const item of remaining) {
    if (picked.length >= limit) break;
    picked.push(item);
  }
  return picked.slice(0, limit);
}

const SHOWCASE_CATEGORY_RANK: Readonly<Record<CatalogItem["category"], number>> = {
  smart_telescope: 0,
  ota: 1,
  mount: 2,
  camera: 3,
  optical_accessory: 4,
  filter: 5,
};

function pickCountryShowcase(countryCode: string, allActiveItems: readonly CatalogItem[]): CatalogItem[] {
  const countryBrands = getBrandsByCountry(countryCode);
  const brandIds = new Set(countryBrands.map((b) => b.id));
  const candidates = allActiveItems
    .filter((item) => brandIds.has(item.brandId))
    .sort((a, b) => {
      const imgDiff = (a.image ? 0 : 1) - (b.image ? 0 : 1);
      if (imgDiff !== 0) return imgDiff;
      const catDiff = SHOWCASE_CATEGORY_RANK[a.category] - SHOWCASE_CATEGORY_RANK[b.category];
      if (catDiff !== 0) return catDiff;
      return a.name.localeCompare(b.name);
    });

  const picked: CatalogItem[] = [];
  const usedBrands = new Set<string>();

  // First pass: one product per distinct brand
  for (const item of candidates) {
    if (picked.length >= 3) break;
    if (!usedBrands.has(item.brandId)) {
      picked.push(item);
      usedBrands.add(item.brandId);
    }
  }

  // Second pass: fill up to 3 items
  for (const item of candidates) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => p.slug === item.slug)) {
      picked.push(item);
    }
  }

  return picked;
}

export interface HomeViewProps {
  readonly locale: Locale;
}

export function HomeView({ locale }: HomeViewProps) {
  const translator = getTranslator(locale);
  const { t } = translator;
  const editorial = getEditorial(locale);
  const site = getSiteConfig();
  const extra = HOME_EXTRA_COPY[locale];

  const allBrands = getAllBrands();
  const brandById = new Map(allBrands.map((b) => [b.id, b]));
  const enumLabels = buildEnumLabels(translator);

  const activeFilter = { includeDiscontinued: false, includeLegacy: false } as const;
  const activeSmartScopes = getItemsByCategory("smart_telescope", activeFilter).filter(
    (item): item is SmartTelescopeItem => item.category === "smart_telescope",
  );
  const activeOtas = getItemsByCategory("ota", activeFilter);
  const activeMounts = getItemsByCategory("mount", activeFilter);
  const activeCameras = getItemsByCategory("camera", activeFilter);
  const activeAccessories = [
    ...getItemsByCategory("optical_accessory", activeFilter),
    ...getItemsByCategory("filter", activeFilter),
  ];
  const allActiveItems = getAllItems(activeFilter);

  const heroSmartScopes = pickFeaturedBySlug(activeSmartScopes, HERO_SMART_SCOPE_SLUGS, 6);

  const smartShelf = pickShelfItems(
    activeSmartScopes,
    [
      "zwo-seestar-s50",
      "dwarflab-dwarf-3",
      "vaonis-vespera-ii",
      "zwo-seestar-s30",
      "celestron-origin",
      "zwo-seestar-s50-pro",
      "unistellar-odyssey-pro",
      "vaonis-vespera-pro",
      "dwarflab-dwarf-mini",
      "zwo-seestar-s30-pro",
    ],
    10,
  );

  const otaShelf = pickShelfItems(
    activeOtas,
    [
      "askar-fra400",
      "william-optics-redcat-51-wifd",
      "askar-103apo",
      "celestron-edgehd-8",
      "takahashi-fsq-106edx4",
      "sky-watcher-esprit-100ed",
      "william-optics-redcat-71-wifd",
      "askar-fra500",
      "celestron-rasa-8",
      "svbony-sv550-80mm",
    ],
    10,
  );

  const mountShelf = pickShelfItems(
    activeMounts,
    [
      "zwo-am5n",
      "sky-watcher-wave-150i",
      "zwo-am3",
      "sky-watcher-eq6-r-pro",
      "ioptron-hem27",
      "sky-watcher-star-adventurer-gti",
      "celestron-cgx",
      "ioptron-hae29",
      "sky-watcher-wave-100i",
      "sky-watcher-heq5-pro",
    ],
    10,
  );

  const cameraShelf = pickShelfItems(
    activeCameras,
    [
      "zwo-asi2600mc-pro",
      "zwo-asi533mc-pro",
      "zwo-asi6200mm-pro",
      "zwo-asi2600mc-duo",
      "player-one-poseidon-c-pro",
      "qhyccd-qhy268c",
      "zwo-asi585mc-air",
      "zwo-asi183mm-pro",
      "svbony-sv605cc",
      "canon-eos-ra",
    ],
    10,
  );

  const cardLabels: ProductCardLabels = {
    addToCompare: t("catalog.addToCompare"),
    removeFromCompare: t("catalog.removeFromCompare"),
    maxCompareReached: t("catalog.maxCompareReached"),
    lifecycleLabels: {
      active: t("lifecycle.active"),
      discontinued: t("lifecycle.discontinued"),
      bankrupt_legacy: t("lifecycle.bankrupt_legacy"),
      closed_acquired: t("lifecycle.closed_acquired"),
    },
    enumLabels,
  };

  const featuredVs = pickFeaturedBySlug(editorial.curatedVs, FEATURED_VS_SLUGS, 6);
  const featuredBackfocus: CuratedBackfocusEntry[] = pickFeaturedBySlug(
    editorial.curatedBackfocus,
    FEATURED_BACKFOCUS_SLUGS,
    6,
  );

  const directoryGroups: ProductDirectoryGroup[] = [
    {
      id: "smart-telescopes",
      label: t("nav.smartTelescopes"),
      items: [...activeSmartScopes].sort((a, b) => a.name.localeCompare(b.name)),
    },
    {
      id: "telescopes",
      label: t("nav.telescopes"),
      items: [...activeOtas].sort((a, b) => a.name.localeCompare(b.name)),
    },
    {
      id: "mounts",
      label: t("nav.mounts"),
      items: [...activeMounts].sort((a, b) => a.name.localeCompare(b.name)),
    },
    {
      id: "cameras",
      label: t("nav.cameras"),
      items: [...activeCameras].sort((a, b) => a.name.localeCompare(b.name)),
    },
    {
      id: "accessories",
      label: t("nav.accessories"),
      items: [...activeAccessories].sort((a, b) => a.name.localeCompare(b.name)),
    },
  ];

  const webSiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.siteName,
    url: site.siteOrigin,
    description: t("site.description"),
  };

  return (
    <div className="container-wiki flex flex-col gap-10 py-6 md:gap-12 md:py-8">
      <JsonLd data={webSiteJsonLd} />

      {/* Block 1: Above-the-Fold Interactive Smart Telescope FOV Comparator (GolfSimWiki benchmark) */}
      <section aria-labelledby="home-hero-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <h1
            id="home-hero-heading"
            className="text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]"
          >
            {t("home.heroTitle")}
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground sm:text-[15px]">{t("home.heroSubtitle")}</p>
        </div>

        <HomeMiniFov
          smartScopes={heroSmartScopes}
          fovBasePath={localizePath(locale, "/fov-simulator")}
          rigBasePath={localizePath(locale, "/rig-builder")}
          labels={{
            targetLabel: t("fov.targetLabel"),
            scopesLabel: extra.scopesPicker,
            mosaicLabel: t("fov.mosaic2x2"),
            fitsNative: t("fov.fitsTarget"),
            fitsMosaic: t("fov.mosaic2x2"),
            croppedTarget: t("fov.croppedTarget"),
            ctaFov: t("home.ctaFov"),
            ctaRig: t("home.ctaRig"),
            targetShortNames: {
              m31: "M31",
              m42: "M42",
              m45: "M45",
              ngc7000: "NGC 7000",
              "full-moon": t("fov.targetMoon"),
            },
          }}
        />
      </section>

      {/* Blocks 2–5: Four 5-Column Real-Photo Product Carousels (grinderwiki benchmark) */}
      <ProductCarousel
        title={t("nav.smartTelescopes")}
        href={localizePath(locale, "/smart-telescopes")}
        previousLabel={extra.previous}
        nextLabel={extra.next}
        slides={smartShelf.map((item, idx) => ({
          key: item.slug,
          node: (
            <ProductCard
              item={item}
              brandName={brandById.get(item.brandId)?.name ?? item.brandId}
              href={getGearPath(item, locale)}
              labels={cardLabels}
              priority={idx < 5}
            />
          ),
        }))}
      />

      <ProductCarousel
        title={extra.shelfOtas}
        href={localizePath(locale, "/telescopes")}
        previousLabel={extra.previous}
        nextLabel={extra.next}
        slides={otaShelf.map((item, idx) => ({
          key: item.slug,
          node: (
            <ProductCard
              item={item}
              brandName={brandById.get(item.brandId)?.name ?? item.brandId}
              href={getGearPath(item, locale)}
              labels={cardLabels}
              priority={idx < 5}
            />
          ),
        }))}
      />

      <ProductCarousel
        title={extra.shelfMounts}
        href={localizePath(locale, "/mounts")}
        previousLabel={extra.previous}
        nextLabel={extra.next}
        slides={mountShelf.map((item, idx) => ({
          key: item.slug,
          node: (
            <ProductCard
              item={item}
              brandName={brandById.get(item.brandId)?.name ?? item.brandId}
              href={getGearPath(item, locale)}
              labels={cardLabels}
              priority={idx < 5}
            />
          ),
        }))}
      />

      <ProductCarousel
        title={extra.shelfCameras}
        href={localizePath(locale, "/cameras")}
        previousLabel={extra.previous}
        nextLabel={extra.next}
        slides={cameraShelf.map((item, idx) => ({
          key: item.slug,
          node: (
            <ProductCard
              item={item}
              brandName={brandById.get(item.brandId)?.name ?? item.brandId}
              href={getGearPath(item, locale)}
              labels={cardLabels}
              priority={idx < 5}
            />
          ),
        }))}
      />

      {/* Block 6: Browse by Country of Origin (CountryCard + 3-up real ImageStrip) */}
      <section aria-labelledby="home-origins-heading" className="flex flex-col gap-4">
        <h2
          id="home-origins-heading"
          className="text-xl leading-7 font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
        >
          <Link href={localizePath(locale, "/countries")} className="group inline-flex items-center gap-1 rounded-md">
            <span>{t("home.originsHeading")}</span>
            <ChevronRightIcon
              className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </Link>
        </h2>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ORIGIN_COUNTRY_ORDER.map((code) => {
            const brands = getBrandsByCountry(code);
            const brandIds = new Set(brands.map((b) => b.id));
            const itemCount = allActiveItems.filter((item) => brandIds.has(item.brandId)).length;
            const showcase = pickCountryShowcase(code, allActiveItems);
            const brandList = brands
              .slice(0, 3)
              .map((b) => b.name)
              .join(", ");

            return (
              <CountryCard
                key={code}
                name={t(`country.${code}`)}
                href={getCountryPath(code, locale)}
                subtitle={`${t("summary.itemCount", { count: itemCount })} · ${brandList}`}
                showcase={showcase}
              />
            );
          })}
        </div>
      </section>

      {/* Block 7: Popular Head-to-Head Comparisons (3-column minimalist white cards) */}
      <section aria-labelledby="home-vs-heading" className="flex flex-col gap-4">
        <h2
          id="home-vs-heading"
          className="text-xl leading-7 font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
        >
          <Link href={localizePath(locale, "/compare")} className="group inline-flex items-center gap-1 rounded-md">
            <span>{t("home.curatedVsHeading")}</span>
            <ChevronRightIcon
              className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </Link>
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featuredVs.map((vs) => (
            <Link
              key={vs.slug}
              href={getVsPath(vs.slug, locale)}
              className="group flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/50"
            >
              <h3 className="line-clamp-2 text-[15px] leading-5 font-medium text-foreground group-hover:underline group-hover:underline-offset-2">
                {vs.title}
              </h3>
              <p className="line-clamp-2 text-sm leading-5 text-muted-foreground">{vs.verdict}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Block 8: Popular Backfocus Recipes (3-column minimalist white cards) */}
      <section aria-labelledby="home-backfocus-heading" className="flex flex-col gap-4">
        <h2
          id="home-backfocus-heading"
          className="text-xl leading-7 font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
        >
          <Link href={localizePath(locale, "/backfocus")} className="group inline-flex items-center gap-1 rounded-md">
            <span>{t("home.curatedBackfocusHeading")}</span>
            <ChevronRightIcon
              className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </Link>
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featuredBackfocus.map((bf) => (
            <Link
              key={bf.slug}
              href={getBackfocusPath(bf.slug, locale)}
              className="group flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/50"
            >
              <h3 className="line-clamp-2 text-[15px] leading-5 font-medium text-foreground group-hover:underline group-hover:underline-offset-2">
                {bf.title}
              </h3>
              <p className="line-clamp-2 text-sm leading-5 text-muted-foreground">{bf.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Block 9: 6-Column All Equipment SEO Index (wiki-tpl ProductDirectory + DirectoryTabs) */}
      <ProductDirectory
        title={extra.allGearTitle}
        showMoreLabel={extra.showMore}
        locale={locale}
        groups={directoryGroups}
        enumLabels={enumLabels}
      />
    </div>
  );
}
