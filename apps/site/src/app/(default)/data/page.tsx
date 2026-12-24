import type { Metadata } from "next";
import { OpenDataView, buildOpenDataMetadata } from "@/views/OpenDataView";

export function generateMetadata(): Metadata {
  return buildOpenDataMetadata("en");
}

export default function OpenDataPage() {
  return <OpenDataView locale="en" />;
}
