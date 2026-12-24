import type { Metadata } from "next";
import { DirectoryView, buildDirectoryMetadata } from "@/views/DirectoryView";

export function generateMetadata(): Metadata {
  return buildDirectoryMetadata("telescopes", "en");
}

export default function TelescopesDirectoryPage() {
  return <DirectoryView segment="telescopes" locale="en" />;
}
