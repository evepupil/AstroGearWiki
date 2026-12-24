import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEditorial } from "@/lib/data";
import { isSupportedLocale } from "@/lib/i18n";
import { VsDetailView, buildVsDetailMetadata } from "@/views/VsDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { pair: string }[] {
  return getEditorial("en").curatedVs.map((entry) => ({ pair: entry.slug }));
}

interface PageProps {
  readonly params: Promise<{ readonly locale: string; readonly pair: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, pair } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildVsDetailMetadata("en", pair);
  }
  return buildVsDetailMetadata(locale, pair);
}

export default async function LocalizedVsDetailPage({ params }: PageProps) {
  const { locale, pair } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <VsDetailView locale={locale} pairSlug={pair} />;
}
