import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSupportedLocale } from "@/lib/i18n";
import { BackfocusIndexView, buildBackfocusIndexMetadata } from "@/views/BackfocusIndexView";

interface PageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildBackfocusIndexMetadata("en");
  }
  return buildBackfocusIndexMetadata(locale);
}

export default async function LocalizedBackfocusIndexPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <BackfocusIndexView locale={locale} />;
}
