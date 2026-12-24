import type { Metadata } from "next";
import { getAllBrands } from "@/lib/data";
import { BrandDetailView, buildBrandDetailMetadata } from "@/views/BrandDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return getAllBrands().map((brand) => ({ slug: brand.slug }));
}

interface PageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildBrandDetailMetadata("en", slug);
}

export default async function BrandDetailPage({ params }: PageProps) {
  const { slug } = await params;
  return <BrandDetailView locale="en" brandSlug={slug} />;
}
