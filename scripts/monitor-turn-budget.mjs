import { appendFileSync } from 'node:fs';
import { readTurnBudget } from '../src/server/turn-budget.ts';

const repository = process.env.GITHUB_REPOSITORY;
if (!repository || !/^[\w.-]+\/[\w.-]+$/.test(repository) || !process.env.GH_TOKEN) throw new Error('Missing GitHub configuration');

async function github(path, method = 'GET', body) {
  const response = await fetch(`https://api.github.com/repos/${repository}${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000), redirect: 'error',
  });
  if (!response.ok) throw new Error(`GitHub alert failed (${response.status})`);
  return response.json();
}

// Search all issues, including closed alerts, so a dismissed warning does not
// create a fresh notification every 15 minutes. A cutoff escalates it once.
async function alert(month, stage, description) {
  const title = `[TURN budget ${month}] ${stage}`;
  const marker = `<!-- turn-budget:${month}:${stage} -->`;
  for (let page = 1; ; page++) {
    const issues = await github(`/issues?state=all&per_page=100&page=${page}`);
    if (issues.some(issue => issue.body?.includes(marker))) return;
    if (issues.length < 100) break;
  }
  const issue = await github('/issues', 'POST', {
    title,
    ...(process.env.TURN_ALERT_GITHUB_USER ? { assignees: [process.env.TURN_ALERT_GITHUB_USER] } : {}),
    body: `${marker}\n${description}\n\nNgưỡng cảnh báo: 800 GB; ngừng cấp TURN mới: 900 GB (GB thập phân).\n\n[Kiểm tra Cloudflare TURN Analytics](https://dash.cloudflare.com/${process.env.CLOUDFLARE_ACCOUNT_ID}/realtime/turn/analytics).\n\nĐây là cơ chế bảo vệ của ứng dụng, không phải hard cap hóa đơn Cloudflare. Thống kê có độ trễ; các kết nối đã được cấp vẫn có thể truyền dữ liệu.`,
  });
  console.log(`Alert: ${issue.html_url}`);
}

try {
  const budget = await readTurnBudget(process.env);
  const gb = (budget.egressBytes / 1e9).toFixed(3);
  const summary = `TURN ${budget.month}: ${gb} GB egress; ${budget.blocked ? 'BLOCKED' : budget.warning ? 'WARNING' : 'OK'}.`;
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  if (process.env.TURN_BUDGET_TEST_ALERT === 'true') await alert(budget.month, `Kiểm tra cảnh báo${process.env.GITHUB_RUN_ID ? ` #${process.env.GITHUB_RUN_ID}` : ''}`, 'Đây là thông báo KIỂM THỬ theo yêu cầu cấu hình. Dung lượng thực chưa chạm ngưỡng; không thay đổi hoặc vô hiệu hóa bảo vệ production.');
  if (budget.warning) await alert(budget.month, budget.blocked ? '900 GB: cấp TURN đã bị chặn' : '800 GB: gần hết hạn mức miễn phí', `Đã ghi nhận **${gb} GB** egress của toàn bộ TURN keys trong account. API game kiểm tra số liệu trước khi cấp credentials (cache tối đa 60 giây), độc lập với lịch chạy monitor.`);
} catch {
  await alert(new Date().toISOString().slice(0, 7), 'Không đọc được dung lượng', 'Không kiểm tra được TURN Analytics hoặc gửi cảnh báo. API game từ chối cấp TURN mới khi không đọc được Analytics. Kiểm tra token Analytics (hết hạn 06/03/2027) và lần chạy Actions.');
  throw new Error('TURN budget monitoring failed; inspect Analytics credentials and API availability.');
}
