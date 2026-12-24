import type { Metadata } from "next";
import { BackfocusIndexView, buildBackfocusIndexMetadata } from "@/views/BackfocusIndexView";

export function generateMetadata(): Metadata {
  return buildBackfocusIndexMetadata("en");
}

export default function BackfocusIndexPage() {
  return <BackfocusIndexView locale="en" />;
}
