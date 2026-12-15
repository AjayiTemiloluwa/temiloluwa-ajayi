import type { NextConfig } from "next";

/**
 * Two hosts, one codebase:
 *   Cloudflare Pages  `npm run deploy:cf`  STATIC_EXPORT=1: every page written out as plain
 *                     files in out/ (temiloluwa-ajayi.pages.dev)
 *   Vercel            `npm run build`      auto-deploys from main (temiloluwa-ajayi.vercel.app)
 * Both serve the full site; each page's canonical tag (profile.siteUrl) names the one
 * address search engines should list, so ranking is not split between the two.
 */
const exporting = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = exporting ? { output: "export", images: { unoptimized: true } } : {};

export default nextConfig;
