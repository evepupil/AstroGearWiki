import type { EquipmentCategory } from "@/lib/types";
import { cn } from "@/components/ui";

export interface GearIllustrationProps {
  readonly category: EquipmentCategory;
  readonly subType?: string | undefined;
  readonly label: string;
  readonly badgeText?: string | undefined;
  readonly size?: "sm" | "md" | "lg" | undefined;
  readonly className?: string | undefined;
  readonly interactive?: boolean | undefined;
}

function BlueprintGrid() {
  return (
    <g stroke="currentColor" strokeOpacity="0.1" strokeWidth="0.75">
      <line x1="0" y1="30" x2="240" y2="30" />
      <line x1="0" y1="60" x2="240" y2="60" />
      <line x1="0" y1="90" x2="240" y2="90" />
      <line x1="0" y1="120" x2="240" y2="120" />
      <line x1="40" y1="0" x2="40" y2="150" />
      <line x1="80" y1="0" x2="80" y2="150" />
      <line x1="120" y1="0" x2="120" y2="150" />
      <line x1="160" y1="0" x2="160" y2="150" />
      <line x1="200" y1="0" x2="200" y2="150" />
      <line x1="14" y1="75" x2="226" y2="75" strokeDasharray="4 4" strokeOpacity="0.22" />
    </g>
  );
}

function CategorySchematic({
  category,
  subType,
}: {
  readonly category: EquipmentCategory;
  readonly subType?: string | undefined;
}) {
  switch (category) {
    case "smart_telescope":
      return (
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {/* Tripod legs */}
          <path d="M96 116 L76 140 M120 118 L120 142 M144 116 L164 140" strokeWidth="2.2" strokeOpacity="0.75" />
          {/* Base hub */}
          <rect x="86" y="106" width="68" height="12" rx="4" strokeWidth="2" fill="currentColor" fillOpacity="0.06" />
          {/* Side fork arm */}
          <path
            d="M94 106 L94 48 C94 42 98 38 104 38 L112 38"
            strokeWidth="2.2"
            fill="currentColor"
            fillOpacity="0.05"
          />
          <rect x="92" y="54" width="16" height="52" rx="3" strokeWidth="1.8" fill="currentColor" fillOpacity="0.08" />
          {/* Articulated optical tube */}
          <g transform="rotate(-24 128 66)">
            <rect
              x="102"
              y="48"
              width="58"
              height="36"
              rx="6"
              strokeWidth="2.2"
              fill="currentColor"
              fillOpacity="0.07"
            />
            <rect x="156" y="51" width="10" height="30" rx="2" strokeWidth="1.8" />
            {/* Objective lens accent */}
            <ellipse
              cx="166"
              cy="66"
              rx="4"
              ry="13"
              className="text-brand dark:text-status-adapter-bg red-night:text-ring"
              stroke="currentColor"
              strokeWidth="2"
              fill="currentColor"
              fillOpacity="0.2"
            />
            <line
              x1="112"
              y1="66"
              x2="152"
              y2="66"
              className="text-brand dark:text-status-adapter-bg red-night:text-ring"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
          </g>
          {/* Pivot bearing */}
          <circle cx="100" cy="70" r="5" strokeWidth="1.8" fill="currentColor" fillOpacity="0.14" />
          {/* Dimension ticks */}
          <path d="M56 38 L56 118 M52 38 L60 38 M52 118 L60 118" strokeWidth="1" strokeOpacity="0.4" />
        </g>
      );

    case "ota": {
      const isCatadioptric = subType === "sct" || subType === "edgehd" || subType === "rasa" || subType === "mak";
      const isNewtonian = subType === "newtonian" || subType === "rc";
      if (isCatadioptric) {
        return (
          <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            {/* Optical axis */}
            <line
              x1="28"
              y1="75"
              x2="212"
              y2="75"
              className="text-brand dark:text-status-adapter-bg red-night:text-ring"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeDasharray="5 3"
            />
            {/* Short fat SCT/EdgeHD tube */}
            <rect
              x="66"
              y="40"
              width="104"
              height="70"
              rx="6"
              strokeWidth="2.2"
              fill="currentColor"
              fillOpacity="0.06"
            />
            {/* Corrector plate & secondary obstruction */}
            <line
              x1="164"
              y1="43"
              x2="164"
              y2="107"
              className="text-brand dark:text-status-adapter-bg red-night:text-ring"
              stroke="currentColor"
              strokeWidth="2"
            />
            <rect
              x="157"
              y="64"
              width="12"
              height="22"
              rx="3"
              strokeWidth="1.8"
              fill="currentColor"
              fillOpacity="0.16"
            />
            {/* Rear cell & visual back */}
            <rect x="52" y="54" width="14" height="42" rx="2" strokeWidth="2" fill="currentColor" fillOpacity="0.08" />
            <rect x="38" y="62" width="14" height="26" rx="2" strokeWidth="1.8" />
            {/* Dovetail rail */}
            <rect
              x="76"
              y="110"
              width="84"
              height="8"
              rx="1.5"
              strokeWidth="1.8"
              fill="currentColor"
              fillOpacity="0.12"
            />
            {/* Baffle ray lines */}
            <path d="M164 46 L72 60 L157 70 M164 104 L72 90 L157 80" strokeWidth="1" strokeOpacity="0.35" />
          </g>
        );
      }

      if (isNewtonian) {
        return (
          <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            {/* Long Newtonian tube */}
            <rect
              x="44"
              y="46"
              width="148"
              height="58"
              rx="4"
              strokeWidth="2.2"
              fill="currentColor"
              fillOpacity="0.06"
            />
            {/* Primary mirror curve */}
            <path
              d="M54 50 Q62 75 54 100"
              className="text-brand dark:text-status-adapter-bg red-night:text-ring"
              stroke="currentColor"
              strokeWidth="2.4"
            />
            {/* Secondary diagonal mirror */}
            <line
              x1="158"
              y1="68"
              x2="170"
              y2="82"
              className="text-brand dark:text-status-adapter-bg red-night:text-ring"
              stroke="currentColor"
              strokeWidth="2.4"
            />
            {/* Side focuser */}
            <rect
              x="154"
              y="26"
              width="20"
              height="20"
              rx="2"
              strokeWidth="1.8"
              fill="currentColor"
              fillOpacity="0.08"
            />
            <rect x="158" y="18" width="12" height="8" rx="1.5" strokeWidth="1.6" />
            {/* Tube rings & dovetail */}
            <rect x="82" y="42" width="8" height="66" rx="2" strokeWidth="1.8" fill="currentColor" fillOpacity="0.12" />
            <rect
              x="134"
              y="42"
              width="8"
              height="66"
              rx="2"
              strokeWidth="1.8"
              fill="currentColor"
              fillOpacity="0.12"
            />
            <rect
              x="72"
              y="108"
              width="82"
              height="7"
              rx="1.5"
              strokeWidth="1.8"
              fill="currentColor"
              fillOpacity="0.1"
            />
          </g>
        );
      }

      // Default Refractor / Petzval APO
      return (
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {/* Optical axis */}
          <line
            x1="22"
            y1="75"
            x2="218"
            y2="75"
            className="text-brand dark:text-status-adapter-bg red-night:text-ring"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="5 3"
          />
          {/* Dew shield */}
          <rect x="148" y="47" width="52" height="56" rx="4" strokeWidth="2.2" fill="currentColor" fillOpacity="0.07" />
          {/* Main optical tube */}
          <rect x="80" y="53" width="68" height="44" rx="2" strokeWidth="2.2" fill="currentColor" fillOpacity="0.05" />
          {/* Objective triplet elements */}
          <path
            d="M154 51 Q160 75 154 99 M160 51 Q156 75 160 99"
            className="text-brand dark:text-status-adapter-bg red-night:text-ring"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          {/* Focuser + drawtube + rear M48 port */}
          <rect x="52" y="58" width="28" height="34" rx="3" strokeWidth="2" fill="currentColor" fillOpacity="0.08" />
          <rect x="34" y="64" width="18" height="22" rx="1.5" strokeWidth="1.8" />
          <circle cx="66" cy="98" r="6" strokeWidth="1.6" fill="currentColor" fillOpacity="0.1" />
          {/* Dual mounting rings & dovetail */}
          <rect x="94" y="48" width="9" height="54" rx="2" strokeWidth="1.8" fill="currentColor" fillOpacity="0.12" />
          <rect x="128" y="48" width="9" height="54" rx="2" strokeWidth="1.8" fill="currentColor" fillOpacity="0.12" />
          <rect x="86" y="102" width="60" height="8" rx="1.5" strokeWidth="1.8" fill="currentColor" fillOpacity="0.1" />
          {/* Top handle */}
          <path d="M98 48 L98 38 L133 38 L133 48" strokeWidth="1.8" />
        </g>
      );
    }

    case "mount": {
      const isHarmonic = subType === "harmonic";
      return (
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {/* Base flange & tripod stub */}
          <rect x="92" y="114" width="56" height="12" rx="3" strokeWidth="2" fill="currentColor" fillOpacity="0.08" />
          <path d="M98 126 L80 142 M142 126 L160 142" strokeWidth="2" strokeOpacity="0.7" />
          {/* Latitude wedge */}
          <path d="M100 114 L106 84 L134 84 L140 114 Z" strokeWidth="2" fill="currentColor" fillOpacity="0.06" />
          {/* RA housing tilted */}
          <g transform="rotate(-35 120 74)">
            <rect
              x="92"
              y="56"
              width="58"
              height="28"
              rx="8"
              strokeWidth="2.2"
              fill="currentColor"
              fillOpacity="0.08"
            />
            {/* DEC block & saddle */}
            <rect x="122" y="32" width="34" height="24" rx="4" strokeWidth="2" fill="currentColor" fillOpacity="0.06" />
            <rect
              x="112"
              y="22"
              width="54"
              height="10"
              rx="2"
              className="text-brand dark:text-status-adapter-bg red-night:text-ring"
              stroke="currentColor"
              strokeWidth="2"
              fill="currentColor"
              fillOpacity="0.18"
            />
            {isHarmonic ? (
              /* Harmonic compact strain-wave ring callout */
              <circle
                cx="108"
                cy="70"
                r="8"
                className="text-brand dark:text-status-adapter-bg red-night:text-ring"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeDasharray="3 2"
              />
            ) : (
              /* Traditional counterweight shaft & weights */
              <>
                <line x1="139" y1="84" x2="139" y2="128" strokeWidth="2.2" />
                <rect
                  x="126"
                  y="96"
                  width="26"
                  height="11"
                  rx="2"
                  strokeWidth="1.8"
                  fill="currentColor"
                  fillOpacity="0.14"
                />
                <rect
                  x="126"
                  y="110"
                  width="26"
                  height="11"
                  rx="2"
                  strokeWidth="1.8"
                  fill="currentColor"
                  fillOpacity="0.14"
                />
              </>
            )}
          </g>
        </g>
      );
    }

    case "camera": {
      const isDslrOrMirrorless = subType === "dslr" || subType === "mirrorless";
      if (isDslrOrMirrorless) {
        return (
          <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            {/* Body */}
            <path
              d="M64 48 L92 48 L100 34 L140 34 L148 48 L176 48 C182 48 186 52 186 58 L186 110 C186 116 182 120 176 120 L64 120 C58 120 54 116 54 110 L54 58 C54 52 58 48 64 48 Z"
              strokeWidth="2.2"
              fill="currentColor"
              fillOpacity="0.06"
            />
            {/* Bayonet mount ring */}
            <circle cx="120" cy="84" r="28" strokeWidth="2.2" fill="currentColor" fillOpacity="0.05" />
            <circle cx="120" cy="84" r="21" strokeWidth="1.5" strokeDasharray="4 3" />
            {/* Sensor rectangle */}
            <rect
              x="104"
              y="73"
              width="32"
              height="22"
              rx="2"
              className="text-brand dark:text-status-adapter-bg red-night:text-ring"
              stroke="currentColor"
              strokeWidth="2"
              fill="currentColor"
              fillOpacity="0.2"
            />
          </g>
        );
      }

      // Dedicated cylindrical cooled CMOS astro camera
      return (
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {/* Main cylindrical housing */}
          <rect x="64" y="44" width="92" height="62" rx="10" strokeWidth="2.2" fill="currentColor" fillOpacity="0.07" />
          {/* Cooling fins */}
          <line x1="80" y1="44" x2="80" y2="106" strokeWidth="1.5" strokeOpacity="0.5" />
          <line x1="90" y1="44" x2="90" y2="106" strokeWidth="1.5" strokeOpacity="0.5" />
          <line x1="100" y1="44" x2="100" y2="106" strokeWidth="1.5" strokeOpacity="0.5" />
          {/* Front tilt plate & M42/M48 thread flange */}
          <rect x="156" y="50" width="12" height="50" rx="2" strokeWidth="2" fill="currentColor" fillOpacity="0.12" />
          <rect x="168" y="58" width="14" height="34" rx="1.5" strokeWidth="1.8" />
          {/* Sensor plane indicator */}
          <line
            x1="142"
            y1="52"
            x2="142"
            y2="98"
            className="text-brand dark:text-status-adapter-bg red-night:text-ring"
            stroke="currentColor"
            strokeWidth="2.4"
          />
          {/* Flange distance dimension arrow */}
          <path
            d="M142 32 L182 32 M142 28 L142 36 M182 28 L182 36"
            className="text-brand dark:text-status-adapter-bg red-night:text-ring"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          {/* Rear USB/12V ports */}
          <rect x="56" y="64" width="8" height="8" rx="1" strokeWidth="1.5" />
          <circle cx="60" cy="86" r="4" strokeWidth="1.5" />
        </g>
      );
    }

    case "optical_accessory":
      return (
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {/* Modular optical train block */}
          <line
            x1="24"
            y1="75"
            x2="216"
            y2="75"
            className="text-brand dark:text-status-adapter-bg red-night:text-ring"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          {/* Left female thread */}
          <rect x="52" y="54" width="18" height="42" rx="2" strokeWidth="2" fill="currentColor" fillOpacity="0.08" />
          {/* Center optical body / lens cell */}
          <rect x="70" y="44" width="100" height="62" rx="4" strokeWidth="2.2" fill="currentColor" fillOpacity="0.06" />
          {/* Internal optical element */}
          <path
            d="M110 49 Q118 75 110 101 M130 49 Q122 75 130 101"
            className="text-brand dark:text-status-adapter-bg red-night:text-ring"
            stroke="currentColor"
            strokeWidth="2"
          />
          {/* Right male thread */}
          <rect x="170" y="57" width="18" height="36" rx="2" strokeWidth="2" fill="currentColor" fillOpacity="0.12" />
          {/* Thread pitch hatching */}
          <line x1="176" y1="57" x2="176" y2="93" strokeWidth="1.2" strokeOpacity="0.45" />
          <line x1="182" y1="57" x2="182" y2="93" strokeWidth="1.2" strokeOpacity="0.45" />
          {/* Optical length callout */}
          <path d="M70 120 L170 120 M70 115 L70 125 M170 115 L170 125" strokeWidth="1.3" strokeOpacity="0.55" />
        </g>
      );

    case "filter":
      return (
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          {/* Outer threaded aluminum cell */}
          <circle cx="120" cy="75" r="46" strokeWidth="2.4" fill="currentColor" fillOpacity="0.06" />
          <circle cx="120" cy="75" r="39" strokeWidth="1.5" strokeDasharray="4 3" strokeOpacity="0.6" />
          {/* Coated glass substrate */}
          <circle
            cx="120"
            cy="75"
            r="34"
            className="text-brand dark:text-status-adapter-bg red-night:text-ring"
            stroke="currentColor"
            strokeWidth="2"
            fill="currentColor"
            fillOpacity="0.16"
          />
          {/* Spectral transmission wave */}
          <path
            d="M94 84 L104 84 L110 58 L116 84 L126 84 L132 62 L138 84 L146 84"
            className="text-brand dark:text-status-adapter-bg red-night:text-ring"
            stroke="currentColor"
            strokeWidth="2"
          />
          {/* Thickness callout side profile */}
          <rect
            x="184"
            y="45"
            width="8"
            height="60"
            rx="1.5"
            strokeWidth="1.8"
            fill="currentColor"
            fillOpacity="0.12"
          />
          <path d="M180 37 L196 37" strokeWidth="1.2" strokeOpacity="0.5" />
        </g>
      );
  }
}

const SIZE_CLASSES: Record<NonNullable<GearIllustrationProps["size"]>, string> = {
  sm: "h-24",
  md: "h-36",
  lg: "h-52 sm:h-60",
};

export function GearIllustration({
  category,
  subType,
  label,
  badgeText,
  size = "md",
  className,
  interactive = false,
}: GearIllustrationProps) {
  return (
    <div
      data-slot="equipment-image"
      className={cn(
        "equipment-tile relative flex w-full items-center justify-center overflow-hidden rounded-lg border border-border/70 text-foreground dark:text-background red-night:text-foreground",
        SIZE_CLASSES[size],
        className,
      )}
    >
      <svg
        viewBox="0 0 240 150"
        role="img"
        aria-label={label}
        className={cn(
          "h-full w-full max-w-[260px] select-none",
          interactive && "transition-transform duration-200 group-hover:scale-[1.03]",
        )}
      >
        <BlueprintGrid />
        <CategorySchematic category={category} subType={subType} />
      </svg>

      {badgeText !== undefined && badgeText !== "" ? (
        <span className="pointer-events-none absolute right-2.5 bottom-2 rounded-full border border-current/20 bg-card/85 px-2 py-0.5 font-mono text-[var(--text-2xs)] leading-[var(--leading-2xs)] font-medium text-foreground tabular-nums">
          {badgeText}
        </span>
      ) : null}
    </div>
  );
}
