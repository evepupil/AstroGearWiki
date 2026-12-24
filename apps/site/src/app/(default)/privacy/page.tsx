import type { Metadata } from "next";
import { ComplianceView, buildComplianceMetadata } from "@/views/ComplianceView";

export function generateMetadata(): Metadata {
  return buildComplianceMetadata("en", "privacy");
}

export default function PrivacyPage() {
  return <ComplianceView locale="en" kind="privacy" />;
}
