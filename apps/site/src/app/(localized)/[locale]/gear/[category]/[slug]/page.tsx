import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllItems, getGearCategorySegment, getItemBySlug, parseGearCategorySegment } from "@/lib/data";
import { PREFIXED_LOCALES, isSupportedLocale } from "@/lib/i18n";
import { GearDetailView, buildGearDetailMetadata } from "@/views/GearDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { locale: string; category: string; slug: string }[] {
  const items = getAllItems();
  return PREFIXED_LOCALES.flatMap((locale) =>
    items.map((item) => ({
      locale,
      category: getGearCategorySegment(item.category),
      slug: item.slug,
    })),
  );
}

interface LocalizedGearDetailPageProps {
  readonly params: Promise<{
    readonly locale: string;
    readonly category: string;
    readonly slug: string;
  }>;
}

export async function generateMetadata({ params }: LocalizedGearDetailPageProps): Promise<Metadata> {
  const { locale, category, slug } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return {};
  }
  const parsedCategory = parseGearCategorySegment(category);
  const item = getItemBySlug(slug);
  if (parsedCategory === undefined || item === undefined || item.category !== parsedCategory) {
    return {};
  }
  return buildGearDetailMetadata(item, locale);
}

export default async function LocalizedGearDetailPage({ params }: LocalizedGearDetailPageProps) {
  const { locale, category, slug } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  const parsedCategory = parseGearCategorySegment(category);
  const item = getItemBySlug(slug);
  if (parsedCategory === undefined || item === undefined || item.category !== parsedCategory) {
    notFound();
  }
  return <GearDetailView item={item} locale={locale} />;
}
