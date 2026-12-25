import type { Metadata } from "next";
import Link from "next/link";
import { CompassIcon, CrosshairIcon, HomeIcon, WrenchIcon } from "lucide-react";
import { RootDocument, buildRootMetadata } from "@/components/shell";
import { Button, Card, CardContent } from "@/components/ui";
import { getTranslator } from "@/lib/data";
import { localizePath } from "@/lib/i18n";

export function generateMetadata(): Metadata {
  return {
    ...buildRootMetadata("en"),
    title: "404 — Page Not Found",
    robots: { index: false, follow: false },
  };
}

export default function GlobalNotFound() {
  const { t } = getTranslator("en");

  return (
    <RootDocument locale="en">
      <div className="container-wiki py-16">
        <Card variant="workbench" className="mx-auto max-w-xl">
          <CardContent className="flex flex-col items-center gap-5 py-10 text-center">
            <div className="inline-flex size-12 items-center justify-center rounded-full border border-border bg-secondary text-brand">
              <CompassIcon className="size-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1.5">
              <p className="font-mono text-xs font-semibold tracking-wider text-brand uppercase">HTTP 404</p>
              <h1 className="text-2xl leading-tight font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-[34px]">
                Target Not Found
              </h1>
              <p className="max-w-md text-sm leading-6 text-muted-foreground">
                The requested equipment page or optical workbench URL does not exist. Jump back to the catalog or open a
                simulator directly.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <Button variant="brand" size="pill" asChild>
                <Link href={localizePath("en", "/")}>
                  <HomeIcon className="size-4" aria-hidden="true" />
                  <span>{t("nav.home")}</span>
                </Link>
              </Button>
              <Button variant="outline" size="pill" asChild>
                <Link href={localizePath("en", "/fov-simulator")}>
                  <CrosshairIcon className="size-4" aria-hidden="true" />
                  <span>{t("home.ctaFov")}</span>
                </Link>
              </Button>
              <Button variant="outline" size="pill" asChild>
                <Link href={localizePath("en", "/rig-builder")}>
                  <WrenchIcon className="size-4" aria-hidden="true" />
                  <span>{t("home.ctaRig")}</span>
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </RootDocument>
  );
}
