# Hiệu suất

## Mục tiêu

- Static HTML cho catalog và trang game.
- Trang chủ không import PeerJS hoặc engine Tank Maze.
- Engine chỉ tải ở route `/play/`.
- Simulation 60 Hz, snapshot online 20 Hz.
- DPR Canvas tối đa 2.
- Không giữ snapshot cũ ở tầng ứng dụng.

## Cách đo trước khi phát hành

1. Chạy `pnpm build` và ghi kích thước route/chunk.
2. Đo cold load trang chủ và lần đầu vào `/play/` bằng Lighthouse trên production.
3. Chơi tối thiểu 15 phút, bắn nhiều đạn và theo dõi frame time, heap.
4. Vào/ra/rematch 20 lần, kiểm tra listener, RAF và connection còn giữ.
5. Thử hai mạng riêng và ghi join time, RTT, kết nối trực tiếp hoặc relay nếu lấy được stats.

Key art nguồn được giữ ở PNG. Trước production công khai nên phát sinh bản WebP/AVIF phù hợp CDN và xác nhận LCP dưới 2,5 giây.
