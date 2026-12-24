import type { Metadata } from "next";
import { HomeView, buildHomeMetadata } from "@/views/HomeView";

export function generateMetadata(): Metadata {
  return buildHomeMetadata("en");
}

export default function DefaultHomePage() {
  return <HomeView locale="en" />;
}
