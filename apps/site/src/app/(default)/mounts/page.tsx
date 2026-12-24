import type { Metadata } from "next";
import { DirectoryView, buildDirectoryMetadata } from "@/views/DirectoryView";

export function generateMetadata(): Metadata {
  return buildDirectoryMetadata("mounts", "en");
}

export default function MountsDirectoryPage() {
  return <DirectoryView segment="mounts" locale="en" />;
}
