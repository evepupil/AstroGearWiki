import type { Metadata } from "next";
import { RigBuilderView, buildRigBuilderMetadata } from "@/views/RigBuilderView";

export function generateMetadata(): Metadata {
  return buildRigBuilderMetadata("en");
}

export default function RigBuilderPage() {
  return <RigBuilderView locale="en" />;
}
