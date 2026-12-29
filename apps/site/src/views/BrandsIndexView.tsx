import type { Metadata } from "next";
import Link from "next/link";
import { isLegacyOrClosed } from "@astrogear/catalog";
import { ArchiveIcon, ChevronRightIcon } from "lucide-react";
import { BrandAvatar, ImageStrip } from "@/components/catalog";
import { JsonLd } from "@/components/shell";
import { StatusPill } from "@/components/ui";
import {
  getAllBrands,
  getAllItems,
  getAvailableCountryCodes,
  getBrandPath,
  getCountryPath,
  getTranslator,
  localizePath,
} from "@/lib/data";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import type { Brand, CatalogItem, Locale } from "@/lib/types";

function buildBrandsIndexDescription(
  locale: Locale,
  brandCount: number,
  countryCount: number,
  itemCount: number,
): string {
  switch (locale) {
    case "de":
      return `Markenverzeichnis mit ${String(brandCount)} Astrofotografie- und Teleskop-Herstellern aus ${String(countryCount)} Ländern sowie ${String(itemCount)} verifizierten Optiken, Montierungen, Kameras, Filtern und Adaptern.`;
    case "fr":
      return `Répertoire de ${String(brandCount)} marques d'astrophotographie et de télescopes réparties dans ${String(countryCount)} pays : ${String(itemCount)} tubes optiques, montures, caméras, filtres et bagues vérifiés.`;
    case "es":
      return `Directorio con ${String(brandCount)} marcas de astrofotografía y telescopios de ${String(countryCount)} países, abarcando ${String(itemCount)} tubos ópticos, monturas, cámaras, filtros y adaptadores verificados.`;
    case "ja":
      return `${String(countryCount)}か国・${String(brandCount)}ブランドの天体望遠鏡・天体撮影メーカー一覧。鏡筒・赤道儀・カメラ・フィルター・接続リング計${String(itemCount)}製品の実測スペックと対応規格を網羅しています。`;
    case "zh":
      return `涵盖 ${String(countryCount)} 个国家与地区的 ${String(brandCount)} 个天文摄影与望远镜品牌目录，汇总 ${String(itemCount)} 款经核验的光学镜筒、赤道仪、相机、滤镜及转接配件参数。`;
    case "en":
    default:
      return `Browse ${String(brandCount)} astrophotography and telescope brands across ${String(countryCount)} countries, covering ${String(itemCount)} optical tubes, mounts, cameras, filters, and adapters with verified specs.`;
  }
}

export function buildBrandsIndexMetadata(locale: Locale): Metadata {
  const { t } = getTranslator(locale);
  const brandCount = getAllBrands().length;
  const countryCount = getAvailableCountryCodes().length;
  const itemCount = getAllItems().length;
  return buildPageMetadata({
    locale,
    pathname: "/brands",
    title: t("nav.brands"),
    description: buildBrandsIndexDescription(locale, brandCount, countryCount, itemCount),
  });
}

function formatHost(url?: string): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export interface BrandsIndexViewProps {
  readonly locale: Locale;
}

export function BrandsIndexView({ locale }: BrandsIndexViewProps) {
  const { t } = getTranslator(locale);
  const allBrands = getAllBrands();
  const allItems = getAllItems();
  const countries = getAvailableCountryCodes();

  const itemsByBrand = new Map<string, CatalogItem[]>();
  for (const item of allItems) {
    const list = itemsByBrand.get(item.brandId);
    if (list) list.push(item);
    else itemsByBrand.set(item.brandId, [item]);
  }

  for (const list of itemsByBrand.values()) {
    list.sort((a, b) => {
      const imgDiff = (a.image ? 0 : 1) - (b.image ? 0 : 1);
      if (imgDiff !== 0) return imgDiff;
      return a.name.localeCompare(b.name);
    });
  }

  const activeBrands = allBrands.filter((b) => !isLegacyOrClosed(b.lifecycleStatus));
  const archivedBrands = allBrands
    .filter((b) => isLegacyOrClosed(b.lifecycleStatus))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  // Group active brands by country, sorted by total active item count descending (wiki-tpl standard)
  const countryGroups = countries
    .map((code) => {
      const brands = activeBrands
        .filter((b) => b.countryCode === code)
        .sort((a, b) => (itemsByBrand.get(b.id)?.length ?? 0) - (itemsByBrand.get(a.id)?.length ?? 0));
      const totalItems = brands.reduce((sum, b) => sum + (itemsByBrand.get(b.id)?.length ?? 0), 0);
      return { code, brands, totalItems };
    })
    .filter((g) => g.brands.length > 0)
    .sort((a, b) => b.totalItems - a.totalItems);

  const breadcrumbs = [
    { name: t("nav.home"), pathname: "/" },
    { name: t("nav.brands"), pathname: "/brands" },
  ];

  const renderBrandTile = (brand: Brand) => {
    const items = itemsByBrand.get(brand.id) ?? [];
    const host = formatHost(brand.websiteUrl);
    const isLegacy = isLegacyOrClosed(brand.lifecycleStatus);
    const subParts = [t("summary.itemCount", { count: items.length })];
    if (!isLegacy && host) subParts.push(host);

    return (
      <article key={brand.slug} className="group relative flex min-w-0 flex-col gap-3">
        <ImageStrip items={items.slice(0, 3)} />
        <div className="flex items-center gap-3">
          <BrandAvatar name={brand.name} icon={brand.icon} className="size-8" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-[15px] leading-5 font-medium text-foreground">
                <Link href={getBrandPath(brand.slug, locale)} className="after:absolute after:inset-0 after:rounded-xl">
                  {brand.name}
                </Link>
              </h3>
              {isLegacy ? (
                <StatusPill tone="legacy" size="sm">
                  {t("lifecycle.bankrupt_legacy")}
                </StatusPill>
              ) : null}
            </div>
            <p className="truncate text-sm leading-5 text-muted-foreground">{subParts.join(" · ")}</p>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="container-wiki py-6 md:py-8">
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs, locale)} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={localizePath(locale, "/")} className="hover:text-foreground">
          {t("nav.home")}
        </Link>
        <ChevronRightIcon className="size-3.5" aria-hidden="true" />
        <span className="font-medium text-foreground">{t("nav.brands")}</span>
      </nav>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-2">
        <h1 className="text-2xl leading-tight font-semibold tracking-[-0.015em] text-foreground sm:text-[28px]">
          {t("nav.brands")}
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">
          {buildBrandsIndexDescription(locale, allBrands.length, countries.length, allItems.length)}
        </p>
      </header>

      {/* Active Manufacturers Grouped by Country (wiki-tpl ImageStrip + BrandAvatar grid) */}
      <div className="flex flex-col gap-10">
        {countryGroups.map((group) => (
          <section key={group.code} aria-labelledby={`country-group-${group.code}`} className="flex flex-col gap-4">
            <h2
              id={`country-group-${group.code}`}
              className="text-xl leading-7 font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
            >
              <Link
                href={getCountryPath(group.code, locale)}
                className="group inline-flex items-center gap-1 rounded-md"
              >
                <span>{t(`country.${group.code}`)}</span>
                <ChevronRightIcon
                  className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              </Link>
            </h2>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {group.brands.map((brand) => renderBrandTile(brand))}
            </div>
          </section>
        ))}

        {/* Archived / Bankrupt Legacy Manufacturers */}
        {archivedBrands.length > 0 ? (
          <section
            aria-labelledby="archived-brands-heading"
            className="flex flex-col gap-4 border-t border-border pt-8"
          >
            <div className="flex flex-col gap-1">
              <h2
                id="archived-brands-heading"
                className="flex items-center gap-2 text-lg font-semibold text-foreground"
              >
                <ArchiveIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                <span>{t("detail.legacyBannerTitle")}</span>
              </h2>
              <p className="text-sm text-muted-foreground">{t("brand.legacyBrandNotice")}</p>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {archivedBrands.map((brand) => renderBrandTile(brand))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
