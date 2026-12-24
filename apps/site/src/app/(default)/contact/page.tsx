import type { Metadata } from "next";
import { ComplianceView, buildComplianceMetadata } from "@/views/ComplianceView";

export function generateMetadata(): Metadata {
  return buildComplianceMetadata("en", "contact");
}

export default function ContactPage() {
  return <ComplianceView locale="en" kind="contact" />;
}
