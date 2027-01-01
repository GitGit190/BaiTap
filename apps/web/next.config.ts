import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.COLEN_NEXT_DIST_DIR ?? ".next",
  transpilePackages: ["@colen/shared"],
  async rewrites() {
    const api = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000";
    return [{ source: "/api/v1/:path*", destination: api + "/api/v1/:path*" }];
  },
  experimental: {
    agentFeedback: true,
  },
  turbopack: {
    rules: {
      "*.svg": { loaders: ["@svgr/webpack"], as: "*.js" },
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
