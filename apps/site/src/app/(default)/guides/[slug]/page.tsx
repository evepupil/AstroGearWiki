import type { Metadata } from "next";
import { getEditorial } from "@/lib/data";
import { GuideDetailView, buildGuideDetailMetadata } from "@/views/GuideDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return getEditorial("en").guides.map((guide) => ({ slug: guide.slug }));
}

interface PageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildGuideDetailMetadata("en", slug);
}

export default async function GuideDetailPage({ params }: PageProps) {
  const { slug } = await params;
  return <GuideDetailView locale="en" guideSlug={slug} />;
}
