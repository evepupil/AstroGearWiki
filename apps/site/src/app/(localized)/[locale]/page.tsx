import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PREFIXED_LOCALES, isSupportedLocale } from "@/lib/i18n";
import { HomeView, buildHomeMetadata } from "@/views/HomeView";

export const dynamicParams = false;

export function generateStaticParams(): { locale: string }[] {
  return PREFIXED_LOCALES.map((locale) => ({ locale }));
}

interface LocalizedHomePageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: LocalizedHomePageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildHomeMetadata("en");
  }
  return buildHomeMetadata(locale);
}

export default async function LocalizedHomePage({ params }: LocalizedHomePageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <HomeView locale={locale} />;
}
