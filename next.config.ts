import type { NextConfig } from "next";

// Static export to out/ for GitHub Pages. Served from the custom domain root, so no basePath.
const config: NextConfig = { output: "export" };

export default config;
