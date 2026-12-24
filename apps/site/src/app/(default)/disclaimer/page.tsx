import type { Metadata } from "next";
import { ComplianceView, buildComplianceMetadata } from "@/views/ComplianceView";

export function generateMetadata(): Metadata {
  return buildComplianceMetadata("en", "disclaimer");
}

export default function DisclaimerPage() {
  return <ComplianceView locale="en" kind="disclaimer" />;
}
