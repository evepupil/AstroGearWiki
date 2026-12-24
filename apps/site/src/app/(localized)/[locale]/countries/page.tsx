import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSupportedLocale } from "@/lib/i18n";
import { CountriesIndexView, buildCountriesIndexMetadata } from "@/views/CountriesIndexView";

interface PageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildCountriesIndexMetadata("en");
  }
  return buildCountriesIndexMetadata(locale);
}

export default async function LocalizedCountriesIndexPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <CountriesIndexView locale={locale} />;
}
