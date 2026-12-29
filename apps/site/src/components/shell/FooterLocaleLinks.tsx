"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GlobeIcon } from "lucide-react";
import { LOCALE_META, SUPPORTED_LOCALES } from "@astrogear/catalog/runtime";
import { cn } from "@/components/ui";
import { localizePath, stripLocalePrefix, switchLocalePathname } from "@/lib/routes";
import type { Locale } from "@/lib/types";

export interface FooterLocaleLinksProps {
  readonly locale: Locale;
  readonly label: string;
}

const ERROR_ROUTE_PATTERN = /^\/(?:_not-found|404|global-not-found)(?:\/|$)/i;

function resolveSwitchBasePath(rawPathname: string | null, locale: Locale): string {
  if (!rawPathname) {
    return localizePath(locale, "/");
  }
  const stripped = stripLocalePrefix(rawPathname);
  if (ERROR_ROUTE_PATTERN.test(stripped)) {
    return localizePath(locale, "/");
  }
  return rawPathname;
}

export function FooterLocaleLinks({ locale, label }: FooterLocaleLinksProps) {
  const rawPathname = usePathname();
  const basePath = resolveSwitchBasePath(rawPathname, locale);

  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
      <GlobeIcon className="size-4 shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden="true" />
      <ul className="flex flex-wrap items-center gap-x-1 gap-y-1">
        {SUPPORTED_LOCALES.map((targetLocale) => {
          const active = targetLocale === locale;
          const meta = LOCALE_META[targetLocale];
          const href = switchLocalePathname(basePath, targetLocale);

          return (
            <li key={targetLocale}>
              <Link
                href={href}
                hrefLang={meta.hreflang}
                lang={meta.hreflang}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex items-center rounded-md px-2 py-0.5 text-sm whitespace-nowrap underline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  active
                    ? "bg-secondary font-semibold text-foreground"
                    : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground hover:underline",
                )}
              >
                {meta.nativeName}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
