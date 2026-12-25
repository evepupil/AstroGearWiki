/**
 * Affiliate-free core optical, mount, backfocus, and share exports for clean
 * community tool pages (/fov-simulator, /rig-builder, etc.).
 */
export const ASTRO_CORE_VERSION = "0.1.0";

export * from "./fov/targets";
export * from "./fov/smart-compare";
export * from "./fov/optical-math";
export * from "./mount/payload-engine";
export * from "./backfocus/target-resolver";
export * from "./backfocus/thread-checker";
export * from "./backfocus/spacer-solver";
export * from "./share/url-codec";
export * from "./share/markdown-export";
