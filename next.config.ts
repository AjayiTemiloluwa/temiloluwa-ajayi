import type { NextConfig } from "next";

/**
 * Two hosts, one codebase:
 *   Cloudflare Pages  `npm run deploy:cf`  STATIC_EXPORT=1: every page written out as plain
 *                     files in out/ — this is the main address (temiloluwa-ajayi.pages.dev)
 *   Vercel            `npm run build`      auto-deploys from main; visitors who reach
 *                     temiloluwa-ajayi.vercel.app are sent on to the Cloudflare copy, because
 *                     some Nigerian networks cannot reach Vercel's *.vercel.app addresses.
 */
const CLOUDFLARE_URL = "https://temiloluwa-ajayi.pages.dev";
const exporting = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = exporting
  ? { output: "export", images: { unoptimized: true } }
  : {
      async redirects() {
        return [
          {
            // only the public vercel.app address; preview deploys stay viewable
            source: "/:path*",
            has: [{ type: "host", value: "temiloluwa-ajayi.vercel.app" }],
            destination: `${CLOUDFLARE_URL}/:path*`,
            // temporary (307), so browsers don't remember it and a future custom domain is easy
            permanent: false,
          },
        ];
      },
    };

export default nextConfig;
