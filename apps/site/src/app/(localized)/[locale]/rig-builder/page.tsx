import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PREFIXED_LOCALES, isSupportedLocale } from "@/lib/i18n";
import { RigBuilderView, buildRigBuilderMetadata } from "@/views/RigBuilderView";

export const dynamicParams = false;

export function generateStaticParams(): { locale: string }[] {
  return PREFIXED_LOCALES.map((locale) => ({ locale }));
}

interface LocalizedRigBuilderPageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: LocalizedRigBuilderPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildRigBuilderMetadata("en");
  }
  return buildRigBuilderMetadata(locale);
}

export default async function LocalizedRigBuilderPage({ params }: LocalizedRigBuilderPageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <RigBuilderView locale={locale} />;
}
