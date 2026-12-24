"use client";

import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export interface ProductCarouselSlide {
  readonly key: string;
  readonly node: ReactNode;
}

export interface ProductCarouselProps {
  readonly title: string;
  readonly href?: string | undefined;
  readonly slides: readonly ProductCarouselSlide[];
  readonly previousLabel?: string | undefined;
  readonly nextLabel?: string | undefined;
}

/**
 * Horizontal 5-card scrollable shelf faithfully ported from wiki-tpl.
 * Title on the left (clickable with subtle shifting chevron when href is provided), circular prev/next buttons on the right.
 */
export function ProductCarousel({
  title,
  href,
  slides,
  previousLabel = "Previous",
  nextLabel = "Next",
}: ProductCarouselProps) {
  const headingId = useId();
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: false });

  useEffect(() => {
    const track = trackRef.current;
    if (track === null) return;
    const update = () => {
      setEdges({
        atStart: track.scrollLeft <= 4,
        atEnd: track.scrollLeft + track.clientWidth >= track.scrollWidth - 4,
      });
    };
    const observer = new ResizeObserver(update);
    observer.observe(track);
    track.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      track.removeEventListener("scroll", update);
    };
  }, []);

  function page(direction: 1 | -1) {
    const track = trackRef.current;
    if (track === null) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: direction * track.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
  }

  return (
    <section aria-labelledby={headingId} className="w-full">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2
          id={headingId}
          className="text-xl leading-7 font-semibold tracking-[-0.01em] text-foreground md:text-[22px]"
        >
          {href ? (
            <Link href={href} className="group inline-flex items-center gap-1 rounded-md">
              <span>{title}</span>
              <ChevronRightIcon
                className="size-5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </Link>
          ) : (
            title
          )}
        </h2>
        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            aria-label={`${previousLabel}: ${title}`}
            disabled={edges.atStart}
            onClick={() => page(-1)}
            className="grid size-8 place-items-center rounded-full border border-input bg-card text-foreground transition-shadow hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            <ChevronLeftIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={`${nextLabel}: ${title}`}
            disabled={edges.atEnd}
            onClick={() => page(1)}
            className="grid size-8 place-items-center rounded-full border border-input bg-card text-foreground transition-shadow hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            <ChevronRightIcon className="size-4" strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-1 md:mx-0 md:scroll-px-0 md:gap-5 md:px-0"
      >
        {slides.map((slide) => (
          <div
            key={slide.key}
            className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[calc((100%-3*1.25rem)/4)] xl:w-[calc((100%-4*1.25rem)/5)]"
          >
            {slide.node}
          </div>
        ))}
      </div>
    </section>
  );
}
