# Kiến trúc

Ứng dụng dùng Next.js App Router với `output: "export"` để tạo tài nguyên tĩnh trong `out/`. Cloudflare Worker phục vụ tài nguyên qua binding ASSETS; `/api/ice-servers/` gọi Cloudflare Realtime TURN để tạo credentials có thời hạn bằng Worker secrets. API trình duyệt chỉ khởi tạo trong Client Component của `/play/`.

## Ranh giới

- `src/core/game`: hợp đồng rules (`contracts.ts`) và hợp đồng module client mà sảnh `/play/` dùng (`client.ts`).
- `src/core/room`: mã phòng, member, ready và điều kiện start.
- `src/core/network`: transport contract, local adapter và PeerJS adapter.
- `cloudflare/worker.ts`: định tuyến API trước static assets, từ chối phương thức ghi vào API.
- `src/server/turn-credentials.ts`: gọi Cloudflare TURN; không trả TURN key hoặc lỗi gốc từ provider về client. Host và guest đều lấy ICE trước khi tạo Peer; query `relay=1` ép dùng relay để kiểm tra. Credentials có TTL 24 giờ; chưa có refresh trong phiên vượt TTL.
- `src/core/protocol`: message versioned và runtime parser.
- `src/games/catalog.ts`: metadata nhẹ (tên, số người, có chơi local không), không import renderer hoặc PeerJS.
- `src/games/loaders.client.ts`: dynamic import module client của từng game; `/play/?game=<id>` chỉ tải game được chọn.
- `src/games/details.ts`: trang giới thiệu của từng game cho `/games/<id>/`.
- `src/games/<id>/`: mỗi game một thư mục:
  - `index.ts`: default export `GameClientModule` (`Game`, `Options`, `defaultOptions`).
  - `logic/`: luật thuần TypeScript và test, không import React, DOM hay PeerJS.
  - `client/`: React view, renderer, âm thanh, điều khiển, tùy chọn trong sảnh, công cụ dev.
  - `Detail.tsx`: nội dung trang giới thiệu (server component).
- `src/app`: chỉ chứa route. `/play/` là sảnh chung (phòng, ready, kết nối); không chứa luật hay UI riêng của game.

## Authority

Ở local, một runtime điều khiển mọi người chơi trên máy. Ở online, host chạy rules 60 Hz, nhận input mọi guest (host gắn `senderId` theo kết nối) và gửi view 20 Hz cho tất cả. Guest không tự quyết định va chạm, điểm hoặc kết quả.

## Vòng đời

Mỗi phiên giữ Peer, Transport, subscription và game loop trong phạm vi component. Khi rời phiên, app hủy RAF, listener bàn phím, ResizeObserver, subscription, DataConnection và Peer. `close()` có thể gọi lặp mà không tạo phiên mới.
