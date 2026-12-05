# Kho Game Tuổi Thơ

Game hub dùng Next.js để dựng web tĩnh, Cloudflare Workers phục vụ website và cấp credentials Cloudflare TURN có thời hạn. Tank Maze giữ PeerJS Cloud cho signaling; dữ liệu game truyền trực tiếp hoặc qua Cloudflare TURN.

## Chạy dự án

Yêu cầu Node.js 22+ và pnpm 10+.

```bash
pnpm install
pnpm dev
```

Mở `http://localhost:3000`.

## Kiểm tra

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

`pnpm build` tạo web tĩnh trong `out/`. `pnpm preview:cloudflare` tự build và chạy website cùng API bằng Wrangler; `pnpm deploy:cloudflare` tự build rồi deploy Workers. `pnpm check:cloudflare` kiểm tra bundle mà không deploy. `pnpm dev` chỉ chạy UI Next.js; dùng preview để thử online có API TURN. Không dùng `pnpm start` cho bản static export. Xem [cấu hình Cloudflare](docs/turn-setup.md).

## Luồng đã có

- Catalog game không tải engine ở trang chủ.
- Route tĩnh cho từng game và một route `/play/` dùng query string.
- Tank Maze local hai người với fixed-step 60 Hz, mê cung có seed, đạn nảy tường, giới hạn đạn, cooldown, timeout, điểm và kết quả.
- Tạo phòng, mã mời 8 ký tự, join, ready và bắt đầu trận qua PeerJS.
- Host giữ state chính; guest gửi input và nhận snapshot.
- Protocol có version và kiểm tra message ở ranh giới mạng.
- Cleanup RAF, listener, ResizeObserver, transport và Peer khi rời phiên.

## Giới hạn hiện tại

- Online cần TURN key Cloudflare trong Worker secrets; PeerJS Cloud vẫn xử lý signaling. Chưa kiểm chứng Cloudflare relay thực tế hoặc hai thiết bị khác mạng cho tới khi hoàn tất thiết lập tài khoản và test.
- Host đóng tab sẽ kết thúc phiên; chưa có host migration.
- Resume token được cấp nhưng luồng reconnect 30 giây chưa hoàn thiện đầy đủ.
- Caro và Tiến Lên mới có trong catalog ở trạng thái đang phát triển.
- Chưa có điều khiển cảm ứng cho gameplay.

Chi tiết xem trong [kiến trúc](docs/architecture.md), [protocol](docs/protocol.md) và [luật Tank Maze](docs/games/tank-maze.md).
