# Kiến trúc

Ứng dụng dùng Next.js App Router với `output: "export"`. Trang chủ và trang thông tin game được dựng tĩnh. Mọi API phụ thuộc trình duyệt chỉ khởi tạo bên trong Client Component của `/play/`.

## Ranh giới

- `src/catalog`: metadata nhẹ, không import renderer hoặc PeerJS.
- `src/core/game`: hợp đồng rules, action, player view và kết quả.
- `src/core/room`: mã phòng, member, ready và điều kiện start.
- `src/core/network`: transport contract, local adapter và PeerJS adapter.
- `src/core/protocol`: message versioned và runtime parser.
- `src/games/tank-maze`: maze, rules, physics, renderer và client runtime.

## Authority

Ở local, một runtime điều khiển cả hai người. Ở online, host chạy rules 60 Hz, nhận input guest và gửi view 20 Hz. Guest không tự quyết định va chạm, điểm hoặc kết quả.

## Vòng đời

Mỗi phiên giữ Peer, Transport, subscription và game loop trong phạm vi component. Khi rời phiên, app hủy RAF, listener bàn phím, ResizeObserver, subscription, DataConnection và Peer. `close()` có thể gọi lặp mà không tạo phiên mới.
