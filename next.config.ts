import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";
const turnWorkerOrigin = process.env.TURN_WORKER_ORIGIN ?? "https://khogametuoitho.qvinh.workers.dev";
// Set this only when deliberately using a separately running Worker. By default
// `next dev` uses the local `/api/dub/[...path]` handler and local file bucket.
const dubWorkerOrigin = process.env.DUB_WORKER_ORIGIN;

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
            ...(dubWorkerOrigin ? [{ source: "/api/dub/:path*", destination: `${dubWorkerOrigin}/api/dub/:path*` }] : []),
          ];
        },
      }
    : { output: "export" as const }),
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
