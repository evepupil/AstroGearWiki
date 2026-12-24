import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PREFIXED_LOCALES, isSupportedLocale } from "@/lib/i18n";
import { FovSimulatorView, buildFovSimulatorMetadata } from "@/views/FovSimulatorView";

export const dynamicParams = false;

export function generateStaticParams(): { locale: string }[] {
  return PREFIXED_LOCALES.map((locale) => ({ locale }));
}

interface LocalizedFovSimulatorPageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: LocalizedFovSimulatorPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildFovSimulatorMetadata("en");
  }
  return buildFovSimulatorMetadata(locale);
}

export default async function LocalizedFovSimulatorPage({ params }: LocalizedFovSimulatorPageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <FovSimulatorView locale={locale} />;
}
