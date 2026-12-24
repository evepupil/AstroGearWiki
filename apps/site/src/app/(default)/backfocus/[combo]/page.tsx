import type { Metadata } from "next";
import { getEditorial } from "@/lib/data";
import { BackfocusDetailView, buildBackfocusDetailMetadata } from "@/views/BackfocusDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { combo: string }[] {
  return getEditorial("en").curatedBackfocus.map((entry) => ({ combo: entry.slug }));
}

interface PageProps {
  readonly params: Promise<{ readonly combo: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { combo } = await params;
  return buildBackfocusDetailMetadata("en", combo);
}

export default async function BackfocusDetailPage({ params }: PageProps) {
  const { combo } = await params;
  return <BackfocusDetailView locale="en" comboSlug={combo} />;
}
