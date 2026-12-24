import type { Metadata } from "next";
import { ComplianceView, buildComplianceMetadata } from "@/views/ComplianceView";

export function generateMetadata(): Metadata {
  return buildComplianceMetadata("en", "disclosure");
}

export default function DisclosurePage() {
  return <ComplianceView locale="en" kind="disclosure" />;
}
