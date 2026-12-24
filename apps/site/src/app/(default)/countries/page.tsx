import type { Metadata } from "next";
import { CountriesIndexView, buildCountriesIndexMetadata } from "@/views/CountriesIndexView";

export function generateMetadata(): Metadata {
  return buildCountriesIndexMetadata("en");
}

export default function CountriesIndexPage() {
  return <CountriesIndexView locale="en" />;
}
