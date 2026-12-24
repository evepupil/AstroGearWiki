import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSupportedLocale } from "@/lib/i18n";
import { OpenDataView, buildOpenDataMetadata } from "@/views/OpenDataView";

interface PageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildOpenDataMetadata("en");
  }
  return buildOpenDataMetadata(locale);
}

export default async function LocalizedOpenDataPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <OpenDataView locale={locale} />;
}
