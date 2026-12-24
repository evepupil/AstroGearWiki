import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllBrands } from "@/lib/data";
import { isSupportedLocale } from "@/lib/i18n";
import { BrandDetailView, buildBrandDetailMetadata } from "@/views/BrandDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return getAllBrands().map((brand) => ({ slug: brand.slug }));
}

interface PageProps {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildBrandDetailMetadata("en", slug);
  }
  return buildBrandDetailMetadata(locale, slug);
}

export default async function LocalizedBrandDetailPage({ params }: PageProps) {
  const { locale, slug } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <BrandDetailView locale={locale} brandSlug={slug} />;
}
