import type { NextConfig } from "next";

// Static export to out/ for GitHub Pages, served at https://mdourmouch.github.io/plasma-foil/.
// Prefix only production builds so `npm run dev` stays at localhost:3000/.
const basePath = process.env.NODE_ENV === "production" ? "/plasma-foil" : "";

const config: NextConfig = {
  output: "export",
  basePath,
  env: { BASE_PATH: basePath }, // for plain <img>/mask URLs, which basePath doesn't rewrite
};

export default config;
