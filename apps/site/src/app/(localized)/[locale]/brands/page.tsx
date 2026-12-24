import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSupportedLocale } from "@/lib/i18n";
import { BrandsIndexView, buildBrandsIndexMetadata } from "@/views/BrandsIndexView";

interface PageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildBrandsIndexMetadata("en");
  }
  return buildBrandsIndexMetadata(locale);
}

export default async function LocalizedBrandsIndexPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <BrandsIndexView locale={locale} />;
}
