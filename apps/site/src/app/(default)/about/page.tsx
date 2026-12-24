import type { Metadata } from "next";
import { ComplianceView, buildComplianceMetadata } from "@/views/ComplianceView";

export function generateMetadata(): Metadata {
  return buildComplianceMetadata("en", "about");
}

export default function AboutPage() {
  return <ComplianceView locale="en" kind="about" />;
}
