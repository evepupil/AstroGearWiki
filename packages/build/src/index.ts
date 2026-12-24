/**
 * Placeholder entry for L4 static export & release gate package (@astrogear/build).
 * Full export pipeline lands in M2/M5.
 */
export interface ExportPlaceholderSummary {
  readonly status: "placeholder";
  readonly message: string;
}

export function getBuildPlaceholderSummary(): ExportPlaceholderSummary {
  return {
    status: "placeholder",
    message: "M0 build gate verified; static site export pipeline will be wired in M2/M5.",
  };
}
