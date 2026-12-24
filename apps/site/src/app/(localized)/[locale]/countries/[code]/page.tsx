import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAvailableCountryCodes } from "@/lib/data";
import { isSupportedLocale } from "@/lib/i18n";
import { CountryDetailView, buildCountryDetailMetadata } from "@/views/CountryDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { code: string }[] {
  return getAvailableCountryCodes().map((code) => ({ code: code.toLowerCase() }));
}

interface PageProps {
  readonly params: Promise<{ readonly locale: string; readonly code: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, code } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildCountryDetailMetadata("en", code);
  }
  return buildCountryDetailMetadata(locale, code);
}

export default async function LocalizedCountryDetailPage({ params }: PageProps) {
  const { locale, code } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <CountryDetailView locale={locale} countryCode={code} />;
}
