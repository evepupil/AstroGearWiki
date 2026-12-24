import type { Metadata } from "next";
import { DirectoryView, buildDirectoryMetadata } from "@/views/DirectoryView";

export function generateMetadata(): Metadata {
  return buildDirectoryMetadata("smart-telescopes", "en");
}

export default function SmartTelescopesDirectoryPage() {
  return <DirectoryView segment="smart-telescopes" locale="en" />;
}
