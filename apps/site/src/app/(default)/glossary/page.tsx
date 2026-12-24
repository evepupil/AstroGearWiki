import type { Metadata } from "next";
import { GlossaryView, buildGlossaryMetadata } from "@/views/GlossaryView";

export function generateMetadata(): Metadata {
  return buildGlossaryMetadata("en");
}

export default function GlossaryPage() {
  return <GlossaryView locale="en" />;
}
