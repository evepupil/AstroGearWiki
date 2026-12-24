import type { Metadata } from "next";
import { FovSimulatorView, buildFovSimulatorMetadata } from "@/views/FovSimulatorView";

export function generateMetadata(): Metadata {
  return buildFovSimulatorMetadata("en");
}

export default function DefaultFovSimulatorPage() {
  return <FovSimulatorView locale="en" />;
}
