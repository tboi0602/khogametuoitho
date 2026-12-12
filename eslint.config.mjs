import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([
    "public/games/bleach-vs-naruto/player/ruffle/**",
    ".research-cache/**", "research-runs/**", "out/**", ".next/**", ".wrangler/**", ".cloudflare-build/**", "coverage/**", "next-env.d.ts",
    // Upstream PixelFX code uses its own conventions and keeps its upstream license.
    "src/games/chaos-world/client/rendering/effects/pixelfx/**",
  ]),
]);
