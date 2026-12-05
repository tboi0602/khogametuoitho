# Kho Game Tuổi Thơ

Game hub chạy trên Next.js App Router. Trang game được dựng tĩnh; API cấp cấu hình TURN chạy phía server để giữ kín API key. Tank Maze dùng PeerJS/WebRTC cho phòng online hai người.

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

`pnpm build` tạo bản Next.js trong `.next/`; chạy bằng `pnpm start` hoặc deploy bằng preset Next.js trên Vercel. Không dùng static export `out/` vì online cần API TURN. Xem [cấu hình TURN](docs/turn-setup.md) trước khi bật online.

## Luồng đã có

- Catalog game không tải engine ở trang chủ.
- Route tĩnh cho từng game và một route `/play/` dùng query string.
- Tank Maze local hai người với fixed-step 60 Hz, mê cung có seed, đạn nảy tường, giới hạn đạn, cooldown, timeout, điểm và kết quả.
- Tạo phòng, mã mời 8 ký tự, join, ready và bắt đầu trận qua PeerJS.
- Host giữ state chính; guest gửi input và nhận snapshot.
- Protocol có version và kiểm tra message ở ranh giới mạng.
- Cleanup RAF, listener, ResizeObserver, transport và Peer khi rời phiên.

## Giới hạn hiện tại

- Online cần cấu hình Metered TURN trên server; PeerJS Cloud vẫn xử lý signaling. Chưa xác nhận trên hai thiết bị khác mạng cho tới khi có credentials và kiểm tra relay thực tế.
- Host đóng tab sẽ kết thúc phiên; chưa có host migration.
- Resume token được cấp nhưng luồng reconnect 30 giây chưa hoàn thiện đầy đủ.
- Caro và Tiến Lên mới có trong catalog ở trạng thái đang phát triển.
- Chưa có điều khiển cảm ứng cho gameplay.

Chi tiết xem trong [kiến trúc](docs/architecture.md), [protocol](docs/protocol.md) và [luật Tank Maze](docs/games/tank-maze.md).
