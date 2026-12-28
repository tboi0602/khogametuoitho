import { dubFiles } from "../../../../../cloudflare/dub-storage";
import { testPolicy } from "@/core/release/policy";
import { developmentDubBucket } from "@/server/dub-development";

// Only registered by next dev. Use the same release policy as the local lobby.
function handle(request: Request) {
  return dubFiles(request, { DUB_FILES: developmentDubBucket, policy: async () => testPolicy });
}

export { handle as GET, handle as HEAD, handle as POST };
