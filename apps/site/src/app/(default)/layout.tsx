import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RootDocument, buildRootMetadata } from "@/components/shell";

export function generateMetadata(): Metadata {
  return buildRootMetadata("en");
}

export default function DefaultLocaleLayout({ children }: { readonly children: ReactNode }) {
  return <RootDocument locale="en">{children}</RootDocument>;
}
