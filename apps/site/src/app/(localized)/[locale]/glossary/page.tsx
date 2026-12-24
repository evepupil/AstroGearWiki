import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSupportedLocale } from "@/lib/i18n";
import { GlossaryView, buildGlossaryMetadata } from "@/views/GlossaryView";

interface PageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildGlossaryMetadata("en");
  }
  return buildGlossaryMetadata(locale);
}

export default async function LocalizedGlossaryPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <GlossaryView locale={locale} />;
}
