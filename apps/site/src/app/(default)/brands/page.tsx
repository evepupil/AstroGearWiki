import type { Metadata } from "next";
import { BrandsIndexView, buildBrandsIndexMetadata } from "@/views/BrandsIndexView";

export function generateMetadata(): Metadata {
  return buildBrandsIndexMetadata("en");
}

export default function BrandsIndexPage() {
  return <BrandsIndexView locale="en" />;
}
