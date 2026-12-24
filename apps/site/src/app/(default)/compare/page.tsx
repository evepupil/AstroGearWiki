import type { Metadata } from "next";
import { CompareView, buildCompareMetadata } from "@/views/CompareView";

export function generateMetadata(): Metadata {
  return buildCompareMetadata("en");
}

export default function ComparePage() {
  return <CompareView locale="en" />;
}
