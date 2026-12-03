import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";
import { withEnter } from "./enter/next.mjs";

// Optional base path for a GitHub Pages project site
// (https://<user>.github.io/<repo>/). The deploy workflow writes this file
// before building; the default "" keeps Enter previews and root sites intact.
function pagesBasePath(): string {
  try {
    const raw = readFileSync(join(process.cwd(), "github-pages.config.json"), "utf8");
    const parsed = JSON.parse(raw) as { basePath?: unknown };
    const value = typeof parsed.basePath === "string" ? parsed.basePath.trim() : "";
    if (!value || value === "/") return "";
    return `/${value.replace(/^\/+|\/+$/g, "")}`;
  } catch {
    return "";
  }
}

// Project-level Next.js options go here. `withEnter` adds the platform
// contract (policy-selected static/server output, preview instrumentation,
// dev proxy support) and must stay the default export wrapper.
const nextConfig: NextConfig = {
  basePath: pagesBasePath(),
};

export default withEnter(nextConfig);
