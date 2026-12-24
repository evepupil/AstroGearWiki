import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isSupportedLocale } from "@/lib/i18n";
import { ComplianceView, buildComplianceMetadata } from "@/views/ComplianceView";

interface PageProps {
  readonly params: Promise<{ readonly locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    return buildComplianceMetadata("en", "disclaimer");
  }
  return buildComplianceMetadata(locale, "disclaimer");
}

export default async function LocalizedDisclaimerPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isSupportedLocale(locale) || locale === "en") {
    notFound();
  }
  return <ComplianceView locale={locale} kind="disclaimer" />;
}
