import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  transpilePackages: ["@astrogear/catalog", "@astrogear/astro-core"],
  experimental: {
    globalNotFound: true,
  },
};

export default nextConfig;
