import type { Metadata } from "next";
import { LOCALE_META, SUPPORTED_LOCALES, isLegacyOrClosed } from "@astrogear/catalog";
import { getOpenDataSummary, getSiteConfig } from "./data";
import { DEFAULT_LOCALE, localizePath } from "./i18n";
import type { Brand, CatalogItem, Locale } from "./types";

export interface PageMetadataInput {
  readonly locale: Locale;
  readonly pathname: string;
  readonly title: string;
  readonly description: string;
  readonly absoluteTitle?: boolean | undefined;
  readonly ogType?: "website" | "article" | undefined;
  readonly noIndex?: boolean | undefined;
}

function buildAbsoluteUrl(origin: string, path: string): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return `${cleanOrigin}${path}`;
}

export function buildHreflangMap(pathname: string): Record<string, string> {
  const site = getSiteConfig();
  const languages: Record<string, string> = {};

  for (const locale of SUPPORTED_LOCALES) {
    const hreflang = LOCALE_META[locale].hreflang;
    languages[hreflang] = buildAbsoluteUrl(site.siteOrigin, localizePath(locale, pathname));
  }
  languages["x-default"] = buildAbsoluteUrl(site.siteOrigin, localizePath(DEFAULT_LOCALE, pathname));
  return languages;
}

export function buildPageMetadata(input: PageMetadataInput): Metadata {
  const site = getSiteConfig();
  const canonicalPath = localizePath(input.locale, input.pathname);
  const canonicalUrl = buildAbsoluteUrl(site.siteOrigin, canonicalPath);
  const languages = buildHreflangMap(input.pathname);
  const localeMeta = LOCALE_META[input.locale];

  return {
    title: input.absoluteTitle === true ? { absolute: input.title } : input.title,
    description: input.description,
    alternates: {
      canonical: canonicalUrl,
      languages,
    },
    openGraph: {
      title: input.title,
      description: input.description,
      url: canonicalUrl,
      siteName: site.siteName,
      locale: localeMeta.hreflang,
      type: input.ogType ?? "website",
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
    },
    ...(input.noIndex === true ? { robots: { index: false, follow: false } } : {}),
  };
}

export interface BreadcrumbItem {
  readonly name: string;
  readonly pathname: string;
}

export function buildBreadcrumbJsonLd(items: readonly BreadcrumbItem[], locale: Locale): Record<string, unknown> {
  const site = getSiteConfig();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: buildAbsoluteUrl(site.siteOrigin, localizePath(locale, crumb.pathname)),
    })),
  };
}

export function buildProductJsonLd(input: {
  readonly item: CatalogItem;
  readonly brand?: Brand | undefined;
  readonly locale: Locale;
  readonly pathname: string;
  readonly description: string;
}): Record<string, unknown> {
  const site = getSiteConfig();
  const url = buildAbsoluteUrl(site.siteOrigin, localizePath(input.locale, input.pathname));
  const availability =
    input.item.lifecycleStatus === "active"
      ? "https://schema.org/InStock"
      : isLegacyOrClosed(input.item.lifecycleStatus) || input.item.lifecycleStatus === "discontinued"
        ? "https://schema.org/Discontinued"
        : "https://schema.org/OutOfStock";

  const product: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.item.name,
    description: input.description,
    url,
    sku: input.item.slug,
    category: input.item.category,
  };

  if (input.brand !== undefined) {
    product["brand"] = {
      "@type": "Brand",
      name: input.brand.name,
    };
  }

  if (input.item.weightKg !== undefined && input.item.weightKg !== null) {
    product["weight"] = {
      "@type": "QuantitativeValue",
      value: input.item.weightKg,
      unitCode: "KGM",
    };
  }

  if (input.item.priceUsd !== undefined && input.item.priceUsd !== null && input.item.lifecycleStatus === "active") {
    product["offers"] = {
      "@type": "Offer",
      priceCurrency: "USD",
      price: input.item.priceUsd,
      availability,
      url,
    };
  }

  return product;
}

export function buildWebApplicationJsonLd(input: {
  readonly name: string;
  readonly description: string;
  readonly locale: Locale;
  readonly pathname: string;
  readonly applicationCategory?: string | undefined;
}): Record<string, unknown> {
  const site = getSiteConfig();
  const url = buildAbsoluteUrl(site.siteOrigin, localizePath(input.locale, input.pathname));

  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: input.name,
    description: input.description,
    url,
    applicationCategory: input.applicationCategory ?? "UtilitiesApplication",
    operatingSystem: "Any",
    inLanguage: LOCALE_META[input.locale].hreflang,
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
}

export function buildDatasetJsonLd(input: {
  readonly name: string;
  readonly description: string;
  readonly locale: Locale;
  readonly pathname: string;
}): Record<string, unknown> {
  const site = getSiteConfig();
  const openData = getOpenDataSummary();
  const url = buildAbsoluteUrl(site.siteOrigin, localizePath(input.locale, input.pathname));

  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: input.name,
    description: input.description,
    url,
    license: "https://creativecommons.org/licenses/by/4.0/",
    inLanguage: LOCALE_META[input.locale].hreflang,
    creator: {
      "@type": "Organization",
      name: site.siteName,
      url: site.siteOrigin,
    },
    distribution: openData.files.map((file) => ({
      "@type": "DataDownload",
      name: file.name,
      encodingFormat: file.format,
      contentUrl: buildAbsoluteUrl(site.siteOrigin, file.urlPath),
    })),
  };
}
