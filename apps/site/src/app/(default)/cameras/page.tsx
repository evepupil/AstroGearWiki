import type { Metadata } from "next";
import { DirectoryView, buildDirectoryMetadata } from "@/views/DirectoryView";

export function generateMetadata(): Metadata {
  return buildDirectoryMetadata("cameras", "en");
}

export default function CamerasDirectoryPage() {
  return <DirectoryView segment="cameras" locale="en" />;
}
