# Cloudflare Workers và Cloudflare TURN

Website dùng Next.js static export trong out/. Cloudflare Worker phục vụ assets và xử lý /api/ice-servers/; PeerJS Cloud giữ vai trò signaling. Không còn gọi Metered. Đây là Worker nhỏ độc lập, không cần chạy Next.js server hoặc adapter OpenNext/vinext.

## Cấu hình

1. Đăng nhập đúng Cloudflare account sở hữu game.
2. Trong Realtime → TURN Server, kiểm tra điều kiện kích hoạt và tạo TURN key cho khogametuoitho. Không tự bật gói trả phí, nhập thẻ hoặc chấp nhận phát sinh phí. Hạn mức Realtime và Workers là hai sản phẩm riêng; free allowance không đồng nghĩa có hard cap tự dừng.
3. Giữ uid và secret của key. Local: copy .dev.vars.example thành .dev.vars, điền TURN_KEY_ID và TURN_KEY_API_TOKEN. Không dùng NEXT_PUBLIC_*; không commit key. .env.local cũ của Metered không còn được mã TURN sử dụng.
4. Chạy npm run check:cloudflare để build web và kiểm tra bundle Worker; npm run preview:cloudflare để chạy local trên Wrangler/workerd.
5. Deploy tự động khi push lên main (xem mục Deploy tự động); deploy tay vẫn dùng được bằng npm run deploy:cloudflare. Nếu đây là Worker mới chưa có secrets, API trả 503 cho tới khi đặt secrets. Chỉ chia sẻ URL chơi khi API và test relay đã qua.
6. Đặt hai secret bằng wrangler secret put TURN_KEY_ID và wrangler secret put TURN_KEY_API_TOKEN (nhập kín khi CLI hỏi), hoặc dashboard Worker → Settings → Variables and Secrets. Giá trị API token là secret của TURN key, không phải token quản trị toàn account.
7. API gọi POST https://rtc.live.cloudflare.com/v1/turn/keys/<uid>/credentials/generate-ice-servers với Bearer token phía server và TTL 1800 giây (30 phút). Browser chỉ nhận credentials có hạn. Phiên vượt TTL chưa có refresh tự động.
8. Vercel đã ngừng dùng: vercel.json tắt deploy theo Git. Chưa thay DNS/domain chính nếu chưa chốt.

## Deploy tự động

`.github/workflows/deploy.yml` chạy typecheck, lint, test và build cho mọi PR. Khi push hoặc merge vào main, nếu các bước đó qua thì chạy `wrangler deploy` lên Worker khogametuoitho. Có thể chạy lại tay ở tab Actions (workflow_dispatch).

Cần trong GitHub repo (Settings → Secrets and variables → Actions):

- Variable `CLOUDFLARE_ACCOUNT_ID`: ID account Cloudflare sở hữu Worker.
- Secret `CLOUDFLARE_API_TOKEN`: tạo ở Cloudflare dashboard → My Profile → API Tokens → Create Token → mẫu "Edit Cloudflare Workers", giới hạn vào đúng account này. Không commit token.

TURN_KEY_ID và TURN_KEY_API_TOKEN vẫn là Worker secrets trên Cloudflare; deploy không ghi đè chúng. Environment `production` trên GitHub có thể bật required reviewers nếu muốn duyệt trước mỗi lần deploy.

## Kiểm tra

- /, /play/?game=tank-maze và /games/tank-maze/ phải trả HTML; deep links và query mã phòng cần giữ nguyên.
- /api/ice-servers/ phải trả 200 với iceServers chứa turn/turns. 503: chưa đặt key; 502: provider lỗi hoặc credentials không hợp lệ. Không in response chứa credentials vào chat/log.
- Host mở /play/?game=tank-maze&mode=create&relay=1. Guest mở /play/?game=tank-maze&room=MA_PHONG&relay=1. Cả hai bắt buộc có relay=1; invite link mặc định không tự thêm.
- Xác nhận join, ready hai chiều, start và snapshot. relay=1 đặt iceTransportPolicy=relay, không cho direct fallback. Kiểm tra thêm analytics Cloudflare và đóng phiên test sau khi xong.
- Lặp lại hai thiết bị khác mạng và URL bình thường để kiểm tra tự chọn direct/relay.
- Test unit, HTTP 200 cấp credentials hoặc dry-run build không chứng minh data channel đã đi qua TURN.

## Tiến độ kiểm chứng

Đã kiểm tra dashboard account được người dùng chọn: đăng nhập thành công, nhưng Realtime → TURN Server → Get Started chuyển sang checkout yêu cầu thẻ/PayPal và chấp thuận thu phí phần vượt hạn mức. Người dùng yêu cầu không thêm thẻ hoặc bật trả phí, nên đã thoát checkout; chưa kích hoạt Realtime, chưa tạo TURN key, chưa deploy phương án Cloudflare TURN hoặc chuyển production. Hạn mức 1,000 GB miễn phí/tháng không loại bỏ yêu cầu billing của account này.

2026-12-05: unit test cho Cloudflare credentials, định tuyến API/assets và chặn method đã được bổ sung. Build static và dry-run Wrangler thành công; Worker khoảng 1.17 KiB gzip, 83 static assets tại thời điểm build. Chưa có TURN key Cloudflare, chưa test relay Cloudflare hoặc deploy account. Kết quả Metered 42.2 KB trước đây chỉ là lịch sử, không phải bằng chứng cho Cloudflare.

## Nguồn

- https://developers.cloudflare.com/realtime/turn/generate-credentials/
- https://developers.cloudflare.com/realtime/turn/faq/
- https://developers.cloudflare.com/workers/static-assets/
- https://developers.cloudflare.com/workers/platform/pricing/

## Production 2026-12-06

- URL: https://khogametuoitho.vinh-vo28022005.workers.dev
- Cloudflare Realtime đã được chủ tài khoản kích hoạt thủ công. TURN key lưu trong Worker secrets TURN_KEY_ID và TURN_KEY_API_TOKEN; không nằm trong Git hoặc assets.
- Worker version kiểm thử: 5a9d003e-ef80-44bc-98e7-6dcc3793f194. Workers hosting chưa nâng cấp sang Paid; Realtime có billing theo sử dụng vượt allowance do chủ tài khoản đã chấp nhận.
- Checkout triển khai riêng dùng UI ổn định từ Git; không bao gồm thay đổi gameplay chưa commit của chat UI. 25/25 unit test, lint, static build và dry-run đạt. Worker 1.27 KiB gzip sau bản sửa runtime.
- API production trả 200 với cấu hình STUN/TURN Cloudflare; trang chủ, /play/ và /games/tank-maze/ trả 200. Quét 43 assets dạng văn bản không thấy TURN secret.
- Test Brave production với cả host và guest có relay=1: tạo phòng, join, ready hai chiều và bắt đầu trận đạt. Hai HUD nhận cùng thời gian 89 giây. Mã phòng không tồn tại trả thông báo lỗi, cho phép thử lại.
- Chưa test hai thiết bị vật lý khác mạng. Analytics dashboard vẫn hiện No data tại thời điểm kiểm tra; không có số liệu GB đo được để suy ra quota thực tế.
- Sửa tương thích runtime: dùng redirect=manual và từ chối response không thành công; redirect=error chưa bật mặc định với compatibility_date hiện tại. Không tự chuyển bearer token sang origin khác.
- Dùng URL Workers để chơi. Domain Vercel cũ chưa được chuyển hướng.
- Từ 2026-12-06: GitHub Actions tự deploy Workers khi push main; Vercel ngừng deploy theo Git (vercel.json).
