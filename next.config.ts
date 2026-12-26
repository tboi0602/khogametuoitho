import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";
const turnWorkerOrigin = process.env.TURN_WORKER_ORIGIN ?? "https://khogametuoitho.qvinh.workers.dev";

const nextConfig: NextConfig = {
  ...(isDevelopment
    ? {
        async rewrites() {
          return [
            {
              source: "/api/ice-servers/",
              destination: `${turnWorkerOrigin}/api/ice-servers/`,
            },
          ];
        },
      }
    : { output: "export" as const }),
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
