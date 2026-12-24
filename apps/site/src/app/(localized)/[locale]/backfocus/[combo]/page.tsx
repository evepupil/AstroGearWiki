import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEditorial } from "@/lib/data";
import { isSupportedLocale } from "@/lib/i18n";
import { BackfocusDetailView, buildBackfocusDetailMetadata } from "@/views/BackfocusDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { combo: string }[] {
  return getEditorial("en").curatedBackfocus.map((entry) => ({ combo: entry.slug }));
}

interface PageProps {
  readonly params: Promise<{ readonly locale: string; readonly combo: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, combo } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildBackfocusDetailMetadata("en", combo);
  }
  return buildBackfocusDetailMetadata(locale, combo);
}

export default async function LocalizedBackfocusDetailPage({ params }: PageProps) {
  const { locale, combo } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <BackfocusDetailView locale={locale} comboSlug={combo} />;
}
