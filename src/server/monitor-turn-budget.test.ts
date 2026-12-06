import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

function runMonitor(bytes: number, existing = false) {
  const mock = `
    globalThis.fetch = async (url, options) => {
      if (String(url).endsWith('/graphql')) return Response.json({data:{viewer:{accounts:[{callsTurnUsageAdaptiveGroups:[{sum:{egressBytes:${bytes}}}]}]}}});
      if (options.method === 'POST') {
        const issue = JSON.parse(options.body);
        console.log('CREATED_ALERT:' + issue.title);
        return Response.json({html_url:'https://github.com/test/game/issues/1'});
      }
      return Response.json(${existing ? "[{body:'<!-- turn-budget:' + new Date().toISOString().slice(0,7) + ':800 GB: gần hết hạn mức miễn phí -->'}]" : "[]"});
    };
  `;
  return execFileSync(process.execPath, ["--experimental-strip-types", "--import", `data:text/javascript,${encodeURIComponent(mock)}`, "scripts/monitor-turn-budget.mjs"], {
    encoding: "utf8",
    env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: "a".repeat(32), TURN_ANALYTICS_API_TOKEN: "fake", GITHUB_REPOSITORY: "test/game", GH_TOKEN: "fake", GITHUB_STEP_SUMMARY: "" },
  });
}
describe("TURN scheduled alerts (mock network only)", () => {
  it("does not notify below 800 GB", () => {
    expect(runMonitor(799_999_999_999)).not.toContain("CREATED_ALERT");
  });
  it("creates a warning exactly at 800 GB", () => {
    expect(runMonitor(800_000_000_000)).toContain("CREATED_ALERT:");
  });
  it("does not recreate an already delivered monthly warning", () => {
    expect(runMonitor(800_000_000_000, true)).not.toContain("CREATED_ALERT");
  });
  it("escalates an earlier warning when the cutoff is reached", () => {
    expect(runMonitor(900_000_000_000, true)).toContain("900 GB: cấp TURN đã bị chặn");
  });
});
