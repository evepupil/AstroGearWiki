import type { Metadata } from "next";
import { getAvailableCountryCodes } from "@/lib/data";
import { CountryDetailView, buildCountryDetailMetadata } from "@/views/CountryDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { code: string }[] {
  return getAvailableCountryCodes().map((code) => ({ code: code.toLowerCase() }));
}

interface PageProps {
  readonly params: Promise<{ readonly code: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code } = await params;
  return buildCountryDetailMetadata("en", code);
}

export default async function CountryDetailPage({ params }: PageProps) {
  const { code } = await params;
  return <CountryDetailView locale="en" countryCode={code} />;
}
