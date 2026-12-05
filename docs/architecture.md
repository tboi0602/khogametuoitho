# Kiến trúc

Ứng dụng dùng Next.js App Router với `output: "export"` để tạo tài nguyên tĩnh trong `out/`. Cloudflare Worker phục vụ tài nguyên qua binding ASSETS; `/api/ice-servers/` gọi Cloudflare Realtime TURN để tạo credentials có thời hạn bằng Worker secrets. API trình duyệt chỉ khởi tạo trong Client Component của `/play/`.

## Ranh giới

- `src/catalog`: metadata nhẹ, không import renderer hoặc PeerJS.
- `src/core/game`: hợp đồng rules, action, player view và kết quả.
- `src/core/room`: mã phòng, member, ready và điều kiện start.
- `src/core/network`: transport contract, local adapter và PeerJS adapter.
- `cloudflare/worker.ts`: định tuyến API trước static assets, từ chối phương thức ghi vào API.
- `src/server/turn-credentials.ts`: gọi Cloudflare TURN; không trả TURN key hoặc lỗi gốc từ provider về client. Host và guest đều lấy ICE trước khi tạo Peer; query `relay=1` ép dùng relay để kiểm tra. Credentials có TTL 24 giờ; chưa có refresh trong phiên vượt TTL.
- `src/core/protocol`: message versioned và runtime parser.
- `src/games/tank-maze`: maze, rules, physics, renderer và client runtime.

## Authority

Ở local, một runtime điều khiển cả hai người. Ở online, host chạy rules 60 Hz, nhận input guest và gửi view 20 Hz. Guest không tự quyết định va chạm, điểm hoặc kết quả.

## Vòng đời

Mỗi phiên giữ Peer, Transport, subscription và game loop trong phạm vi component. Khi rời phiên, app hủy RAF, listener bàn phím, ResizeObserver, subscription, DataConnection và Peer. `close()` có thể gọi lặp mà không tạo phiên mới.
