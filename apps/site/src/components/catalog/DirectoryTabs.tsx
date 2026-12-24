"use client";

import { ChevronDownIcon } from "lucide-react";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/components/ui";

export interface DirectoryPanel {
  readonly id: string;
  readonly label: string;
  readonly items: ReactNode;
  readonly count: number;
}

const SHOWN = { base: 7, sm: 8, md: 11, lg: 17 } as const;

const LIST = cn(
  "group grid grid-cols-2 gap-x-3 gap-y-5 pt-7 text-sm leading-[18px] sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6",
  "[&>li]:min-w-0 [&_a]:block [&_a]:rounded-sm [&_span]:block [&_span]:truncate",
  "[&_a>span:first-child]:font-medium [&_a>span:first-child]:text-foreground [&_a>span:last-child]:mt-0.5 [&_a>span:last-child]:text-muted-foreground",
  "[&_a:hover>span:first-child]:underline [&_a:hover>span:first-child]:underline-offset-2",
  "data-[state=closed]:max-sm:[&>li:nth-child(n+8):not(:last-child)]:hidden",
  "data-[state=closed]:sm:max-md:[&>li:nth-child(n+9):not(:last-child)]:hidden",
  "data-[state=closed]:md:max-lg:[&>li:nth-child(n+12):not(:last-child)]:hidden",
  "data-[state=closed]:lg:[&>li:nth-child(n+18):not(:last-child)]:hidden",
);

function moreClass(count: number): string | null {
  if (count <= SHOWN.base) return null;
  if (count <= SHOWN.sm) return "sm:hidden";
  if (count <= SHOWN.md) return "md:hidden";
  if (count <= SHOWN.lg) return "lg:hidden";
  return "";
}

/**
 * 6-column SEO model directory tabs ported from wiki-tpl.
 * All links stay in the DOM (inactive tabs use `hidden`) so search engines reach every active model in one hop.
 */
export function DirectoryTabs({
  panels,
  showMore,
}: {
  readonly panels: readonly DirectoryPanel[];
  readonly showMore: string;
}) {
  const baseId = useId();
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const select = (index: number) => {
    setActive(index);
    setExpanded(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = (index + (event.key === "ArrowRight" ? 1 : -1) + panels.length) % panels.length;
    select(next);
    document.getElementById(`${baseId}-tab-${String(next)}`)?.focus();
  };

  const tabbed = panels.length > 1;

  return (
    <>
      {tabbed ? (
        <div
          role="tablist"
          className="no-scrollbar -mx-5 flex gap-7 overflow-x-auto border-b border-border px-5 md:mx-0 md:px-0"
        >
          {panels.map((panel, index) => (
            <button
              key={panel.id}
              id={`${baseId}-tab-${String(index)}`}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-controls={`${baseId}-panel-${String(index)}`}
              tabIndex={index === active ? 0 : -1}
              onClick={() => select(index)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "relative shrink-0 whitespace-nowrap py-[11px] text-sm leading-[18px] font-medium transition-colors duration-200",
                index === active
                  ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {panel.label}
            </button>
          ))}
        </div>
      ) : null}

      {panels.map((panel, index) => {
        const more = moreClass(panel.count);
        return (
          <ul
            key={panel.id}
            id={`${baseId}-panel-${String(index)}`}
            role={tabbed ? "tabpanel" : undefined}
            aria-labelledby={tabbed ? `${baseId}-tab-${String(index)}` : undefined}
            hidden={index !== active}
            data-state={expanded ? "open" : "closed"}
            className={LIST}
          >
            {panel.items}
            {more !== null && !expanded ? (
              <li className={more}>
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  className="inline-flex items-center gap-1 rounded-sm text-sm leading-[18px] font-medium text-foreground hover:underline hover:underline-offset-2"
                >
                  <span>{showMore}</span>
                  <ChevronDownIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
                </button>
              </li>
            ) : null}
          </ul>
        );
      })}
    </>
  );
}
