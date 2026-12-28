import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";
const turnWorkerOrigin = process.env.TURN_WORKER_ORIGIN ?? "https://khogametuoitho.qvinh.workers.dev";
// `next dev` has no Worker: Lồng Tiếng's uploads go to `pnpm exec wrangler dev` on this origin.
const dubWorkerOrigin = process.env.DUB_WORKER_ORIGIN ?? "http://127.0.0.1:8787";

const nextConfig: NextConfig = {
  ...(isDevelopment
    ? {
        // The local Lồng Tiếng handler is a dev-only .mts route. The static
        // export has no API routes and uses the Cloudflare Worker instead.
        pageExtensions: ["tsx", "ts", "jsx", "js", "mts"],
        async rewrites() {
          return [
            {
              source: "/api/ice-servers/",
              destination: `${turnWorkerOrigin}/api/ice-servers/`,
            },
            { source: "/api/dub/:path*", destination: `${dubWorkerOrigin}/api/dub/:path*` },
          ];
        },
      }
    : { output: "export" as const }),
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
