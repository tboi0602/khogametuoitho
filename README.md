<p align="center">
  <img src="docs/images/logo.svg" alt="Kho game lỏ" width="540">
</p>

# Kho game lỏ

Chơi ngay trên trình duyệt với giao diện tiếng Việt. Bạn có thể tập một mình, chia bàn phím với bạn bên cạnh hoặc gửi mã phòng cho cả nhóm. Không cần cài game hay đăng ký tài khoản.

**Trang web chỉ phục vụ mục đích giải trí, không nhằm mục đích thương mại.**

[Chơi ngay](https://khogametuoitho.qvinh.workers.dev/) · [Nguồn game tham khảo](#nguồn-game-tham-khảo) · [Chạy trên máy](#chạy-trên-máy) · [Báo lỗi](https://github.com/tboi0602/khogametuoitho/issues)

![Trang chủ Kho game lỏ](docs/images/home.png)

## Chọn trò theo số người

| Trò chơi            | Cùng máy | Phòng online | Cách chơi                                                  |
| ------------------- | -------- | ------------ | ---------------------------------------------------------- |
| Giả nai             | 1        | 2–10         | Trà trộn vào đàn hươu, đổi vai khi trời tối trên 6 bản đồ. |
| Bắn xe tăng         | 2–3      | 2–10         | Đấu xe tăng trong mê cung ngẫu nhiên.                      |
| Caro                | 2        | 2            | Nối năm quân trên bàn cờ vô hạn.                           |
| Tiến Lên            | —        | 2–4          | Chơi bài theo luật miền Nam.                               |
| Lồng Tiếng          | —        | 2–8          | Chia vai ngẫu nhiên, lồng tiếng clip tự tải lên rồi ghép.  |
| Naruto vs One Piece | 2        | 2            | Chọn đấu sĩ và trợ thủ cho trận đối kháng.                 |

Để chơi online, một người chọn **Tạo phòng** rồi gửi liên kết mời hoặc mã phòng bốn chữ số. Những người còn lại chỉ cần vào phòng. Chủ phòng bắt đầu trận lúc nào cũng được khi đủ số người tối thiểu và giữ tab mở trong suốt ván chơi. Trong phòng, bấm nút mic ở giữa cạnh trái hoặc phím `` ` `` để nói chuyện với cả phòng.

## Nguồn game tham khảo

| Trò chơi            | Nguồn và luật chơi                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Giả nai             | Lấy cảm hứng từ [Oh Deer](https://store.steampowered.com/app/2708450/Oh_Deer/) của Cozy Cabin Studios.                          |
| Caro                | Luật cờ ca rô Việt Nam. Một hàng từ năm quân trở lên cần còn trống ít nhất một đầu.                                             |
| Tiến Lên            | [Luật miền Nam trong dự án](docs/games/tien-len.md) và [các biến thể trên Pagat](https://www.pagat.com/climbing/thirteen.html). |
| Lồng Tiếng          | [Luồng chơi và cấu hình Cloudflare](docs/games/long-tieng.md). Lấy cảm hứng từ Dub Together.                                    |
| Naruto vs One Piece | Bản mod Anime M.U.G.E.N của Kizuma Gaming và Makoto Itou.                                                                       |

Bắn xe tăng có lối chơi xe tăng mê cung tương tự [TankTrouble](https://tanktrouble.com/).

[Ghi công âm thanh Giả nai](public/games/mist-herd/audio/credits.txt) liệt kê tác giả, nguồn và giấy phép của từng mẫu.

## Chạy trên máy

Dùng Node.js 22 và pnpm 10.33.2 để khớp với cấu hình của dự án. Tại thư mục gốc, chạy lần lượt các lệnh sau.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Mở [localhost:3000](http://localhost:3000/) và chọn một trò hỗ trợ chơi trên cùng máy. Để thử kết nối online qua các mạng khác nhau, xem [hướng dẫn cấu hình Cloudflare TURN](docs/turn-setup.md).

## Kiểm tra và đóng góp

| Lệnh                      | Công dụng                                                   |
| ------------------------- | ----------------------------------------------------------- |
| `pnpm typecheck`          | Kiểm tra kiểu TypeScript.                                   |
| `pnpm lint`               | Kiểm tra mã nguồn bằng ESLint.                              |
| `pnpm test`               | Chạy bộ kiểm thử Vitest.                                    |
| `pnpm build`              | Xuất trang tĩnh vào `out/` và đóng gói tài nguyên trò chơi. |
| `pnpm preview:cloudflare` | Chạy thử bản đã build với Cloudflare Worker trên máy.       |

Website dùng Next.js, React và TypeScript. Phòng online dùng WebRTC qua PeerJS. Cloudflare Worker phục vụ trang tĩnh, cấp thông tin kết nối TURN khi cần và chạy trận online của Caro, Tiến Lên, Vẽ Đoán Từ.

Đọc [kiến trúc dự án](docs/architecture.md) và [hướng dẫn thêm game](docs/add-game.md) trước khi đóng góp. Khi thêm trò mới, cập nhật [danh mục](src/games/catalog.ts), [nguồn ở chân trang](src/components/SiteFooter.tsx) và bảng trong README.

Khi gặp lỗi, hãy dùng nút **Báo lỗi** trong trận và ghi các bước để gặp lại lỗi. [Gửi ý tưởng trên GitHub](https://github.com/tboi0602/khogametuoitho/issues).
