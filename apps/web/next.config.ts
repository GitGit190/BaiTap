import type { NextConfig } from "next";

// The Atlassian editor publishes its translations as TypeScript files.
const editorTranslations = [
  "ai-mate-rovo-agent-components",
  "editor-editor-common",
  "editor-editor-core",
  "elements-emoji",
  "elements-mention",
  "elements-status",
  "elements-task-decision",
  "elements-user-picker",
  "jql-jql-editor",
  "linking-platform-link-datasource",
  "linking-platform-link-picker",
  "linking-platform-smart-card",
  "media-media-ui",
  "people-and-teams-profilecard",
  "people-and-teams-teams-public",
  "smart-experiences-smart-user-picker",
  "team-central-give-kudos",
].map((name) => `@atlaskit/afm-i18n-platform-${name}`);

const nextConfig: NextConfig = {
  distDir: process.env.COLEN_NEXT_DIST_DIR ?? ".next",
  transpilePackages: ["@colen/shared", ...editorTranslations],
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
      "*.css": [
        {
          condition: { path: /@atlaskit\/editor-core\/.*EditorContentContainer\.compiled\.css$/ },
          loaders: ["./loaders/atlaskit-css.cjs"],
          as: "*.css",
        },
        {
          condition: { not: { path: /node_modules\/@atlaskit\// } },
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      ],
    },
  },
};

export default nextConfig;
