import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllItems, getGearCategorySegment, getItemBySlug, parseGearCategorySegment } from "@/lib/data";
import { GearDetailView, buildGearDetailMetadata } from "@/views/GearDetailView";

export const dynamicParams = false;

export function generateStaticParams(): { category: string; slug: string }[] {
  return getAllItems().map((item) => ({
    category: getGearCategorySegment(item.category),
    slug: item.slug,
  }));
}

interface GearDetailPageProps {
  readonly params: Promise<{
    readonly category: string;
    readonly slug: string;
  }>;
}

export async function generateMetadata({ params }: GearDetailPageProps): Promise<Metadata> {
  const { category, slug } = await params;
  const parsedCategory = parseGearCategorySegment(category);
  const item = getItemBySlug(slug);
  if (parsedCategory === undefined || item === undefined || item.category !== parsedCategory) {
    return {};
  }
  return buildGearDetailMetadata(item, "en");
}

export default async function GearDetailPage({ params }: GearDetailPageProps) {
  const { category, slug } = await params;
  const parsedCategory = parseGearCategorySegment(category);
  const item = getItemBySlug(slug);
  if (parsedCategory === undefined || item === undefined || item.category !== parsedCategory) {
    notFound();
  }
  return <GearDetailView item={item} locale="en" />;
}
