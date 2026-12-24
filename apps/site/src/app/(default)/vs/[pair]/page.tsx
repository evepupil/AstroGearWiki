import type { Metadata } from "next";
import { getEditorial } from "@/lib/data";
import { VsDetailView, buildVsDetailMetadata } from "@/views/VsDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { pair: string }[] {
  return getEditorial("en").curatedVs.map((entry) => ({ pair: entry.slug }));
}

interface PageProps {
  readonly params: Promise<{ readonly pair: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { pair } = await params;
  return buildVsDetailMetadata("en", pair);
}

export default async function VsDetailPage({ params }: PageProps) {
  const { pair } = await params;
  return <VsDetailView locale="en" pairSlug={pair} />;
}
