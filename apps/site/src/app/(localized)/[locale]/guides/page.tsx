import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSupportedLocale } from "@/lib/i18n";
import { GuidesIndexView, buildGuidesIndexMetadata } from "@/views/GuidesIndexView";

interface PageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildGuidesIndexMetadata("en");
  }
  return buildGuidesIndexMetadata(locale);
}

export default async function LocalizedGuidesIndexPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <GuidesIndexView locale={locale} />;
}
