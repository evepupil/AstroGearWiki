import type { Metadata } from "next";
import { GuidesIndexView, buildGuidesIndexMetadata } from "@/views/GuidesIndexView";

export function generateMetadata(): Metadata {
  return buildGuidesIndexMetadata("en");
}

export default function GuidesIndexPage() {
  return <GuidesIndexView locale="en" />;
}
