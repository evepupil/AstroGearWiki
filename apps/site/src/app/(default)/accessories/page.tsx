import type { Metadata } from "next";
import { DirectoryView, buildDirectoryMetadata } from "@/views/DirectoryView";

export function generateMetadata(): Metadata {
  return buildDirectoryMetadata("accessories", "en");
}

export default function AccessoriesDirectoryPage() {
  return <DirectoryView segment="accessories" locale="en" />;
}
