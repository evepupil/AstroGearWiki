import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PREFIXED_LOCALES, isSupportedLocale } from "@/lib/i18n";
import { DirectoryView, buildDirectoryMetadata } from "@/views/DirectoryView";

export const dynamicParams = false;

export function generateStaticParams(): { locale: string }[] {
  return PREFIXED_LOCALES.map((locale) => ({ locale }));
}

interface LocalizedDirectoryPageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: LocalizedDirectoryPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return {};
  }
  return buildDirectoryMetadata("smart-telescopes", locale);
}

export default async function LocalizedSmartTelescopesDirectoryPage({ params }: LocalizedDirectoryPageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <DirectoryView segment="smart-telescopes" locale={locale} />;
}
