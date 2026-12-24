export * from "./types.js";
export * from "./seo/routes.js";
export * from "./seo/curated-validator.js";
export * from "./seo/sitemap-builder.js";
export * from "./exporter/image-pipeline.js";
export * from "./exporter/open-data-export.js";
export * from "./exporter/llms-export.js";
export * from "./exporter/catalog-export.js";
export * from "./gate/verify-clean-tools.js";
export * from "./gate/verify-output.js";
export * from "./deploy/workers-deploy.js";
export * from "./deploy/indexnow.js";

/**
 * Legacy helper retained for workspace build script compatibility.
 */
export interface ExportPlaceholderSummary {
  readonly status: "ready";
  readonly message: string;
}

export function getBuildPlaceholderSummary(): ExportPlaceholderSummary {
  return {
    status: "ready",
    message: "L4 static export, SEO/GEO pipeline, release gate, and deployment toolkit ready.",
  };
}
