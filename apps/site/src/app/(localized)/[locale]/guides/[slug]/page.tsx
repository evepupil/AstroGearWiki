import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEditorial } from "@/lib/data";
import { isSupportedLocale } from "@/lib/i18n";
import { GuideDetailView, buildGuideDetailMetadata } from "@/views/GuideDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return getEditorial("en").guides.map((guide) => ({ slug: guide.slug }));
}

interface PageProps {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildGuideDetailMetadata("en", slug);
  }
  return buildGuideDetailMetadata(locale, slug);
}

export default async function LocalizedGuideDetailPage({ params }: PageProps) {
  const { locale, slug } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <GuideDetailView locale={locale} guideSlug={slug} />;
}
