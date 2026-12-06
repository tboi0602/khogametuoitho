<p align="center">
  <img src="docs/images/home.png" alt="Trang chủ Kho Game Tuổi Thơ: tiêu đề kiểu biển hiệu tiệm điện tử, màn hình CRT và dải chữ chạy" width="900">
</p>

<h1 align="center">Kho Game Tuổi Thơ</h1>

<p align="center">
  <b>Mở game, gọi bạn, vào trận.</b><br>
  Những trò chơi tuổi thơ chơi ngay trên trình duyệt, chung một bàn phím hoặc online qua link mời.
</p>

<p align="center">
  <a href="https://khogametuoitho.vinh-vo28022005.workers.dev"><b>▶ Chơi ngay</b></a>
  ·
  <a href="#chạy-ở-máy">Chạy ở máy</a>
  ·
  <a href="docs/add-game.md">Thêm game mới</a>
</p>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white">
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white">
  <img alt="WebRTC" src="https://img.shields.io/badge/WebRTC-PeerJS-333?logo=webrtc">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white">
</p>

---

## Chọn game, vào chơi ngay

Không cần tài khoản, không cần cài đặt. Trang chủ chỉ tải danh mục; engine của game chỉ được tải khi bạn bấm vào chơi.

<p align="center"><img src="docs/images/home-catalog.png" alt="Kho game dạng thẻ sticker: Tank Maze chơi ngay, Caro và Tiến Lên sắp ra mắt" width="900"></p>

| Game | Số người | Thể loại | Trạng thái |
|---|---|---|---|
| **Tank Maze** | 2–10 | Đối kháng realtime | Chơi được |
| Caro | 2 | Theo lượt | Đang phát triển |
| Tiến Lên | 4 | Game bài | Đang phát triển |

## Tank Maze: đạn nảy tường, bạn nảy số

Lái xe tăng qua mê cung ngẫu nhiên, tính góc phản xạ để bắn trúng đối thủ sau góc tường. Xe sống sót cuối cùng ăn điểm, rồi mê cung đổi bố cục cho vòng sau.

<p align="center"><img src="docs/images/tank-maze-detail.jpg" alt="Trang giới thiệu Tank Maze" width="900"></p>

<table>
  <tr>
    <td width="48%"><img src="docs/images/gameplay.png" alt="Ba xe tăng giữa trận, đạn đang nảy trong mê cung"></td>
    <td>
      <h3>Trong trận</h3>
      <ul>
        <li>Mê cung sinh từ seed, mọi phòng đều có đường thông; mỗi xe xuất hiện ở một phòng riêng.</li>
        <li>Đạn nảy tường, sống 7 giây và <b>có thể hạ chính bạn</b>.</li>
        <li>Hộp vật phẩm rơi liên tục: nhặt để đổi sang vũ khí đặc biệt.</li>
        <li>Thân và cả nòng xe đều va chạm với tường, không bắn xuyên vách mỏng.</li>
        <li>Nhạc nền, hiệu ứng nổ và âm thanh riêng cho từng vũ khí.</li>
      </ul>
    </td>
  </tr>
</table>

### 7 vũ khí đặc biệt

<p align="center"><img src="docs/images/weapons.png" alt="Laser, shotgun, bom mảnh và súng liên thanh trong phòng tập" width="900"></p>

| Vũ khí | Cách dùng |
|---|---|
| Laser | Tia tức thời theo nét ngắm, nảy tường · 2 phát |
| Shotgun | 20 viên tỏa rộng, tầm ngắn · 3 phát |
| Liên thanh | Giữ phím 1 giây cho nòng quay rồi xả đạn · 24 viên |
| Tên lửa | Bay 1,5 giây rồi đuổi xe gần nhất, kể cả bạn · 2 quả |
| Bom mảnh | Bấm để bắn, bấm lại để nổ thành mảnh · 1 quả |
| Mìn | Đặt sau xe, tự ẩn, nổ khi có xe giẫm rồi đi tiếp · 3 quả |
| Tia xuyên tường | Nạp 2 giây, xe đứng yên, tia xuyên mọi vách trong map · 1 phát |

## Chơi chung một máy

Tối đa 3 người trên một máy. Mỗi người chọn một kiểu điều khiển; chọn trùng kiểu của người khác thì hai người tự đổi cho nhau.

<p align="center"><img src="docs/images/lobby-local.png" alt="Sảnh chơi local, mỗi người chọn kiểu điều khiển" width="900"></p>

| Kiểu | Di chuyển | Bắn |
|---|---|---|
| WASD | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | <kbd>Space</kbd> |
| Mũi tên | <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> | <kbd>Enter</kbd> hoặc <kbd>M</kbd> |
| Chuột | Xe chạy theo con trỏ | Click |

<kbd>Esc</kbd> để tạm dừng.

## Online tới 10 người

Tạo phòng, gửi mã 4 chữ số hoặc link mời, chờ mọi người bấm sẵn sàng rồi vào trận. Máy chủ phòng chạy luật 60 lần/giây, khách gửi thao tác và nhận trạng thái trận 20 lần/giây. Kết nối giữa các trình duyệt dùng WebRTC; khi mạng chặn kết nối trực tiếp thì đi qua Cloudflare TURN.

<p align="center"><img src="docs/images/online-room.png" alt="Phòng chờ online với mã phòng và danh sách người chơi" width="900"></p>

## Giao diện: hiện đại mà vẫn hoài niệm

| Chất liệu | Gợi nhớ |
|---|---|
| Nền giấy kem kẻ ô | Trang vở ô li |
| Tiêu đề **Bungee** | Biển hiệu tiệm điện tử, tiệm net |
| Nhãn, mã phòng, điểm số **VT323** trên nền xanh rêu | Màn LCD máy chơi game cầm tay |
| Viền mực đậm, bóng đổ cứng, thẻ nghiêng | Sticker dán hộp bút |
| Khung CRT có scanline, dải chữ chạy | Màn hình tivi đời cũ, bảng hiệu chạy chữ |

Nội dung dùng **Be Vietnam Pro** cho dễ đọc; cả ba font đều hỗ trợ đầy đủ dấu tiếng Việt. Có chế độ tối, bố cục co giãn tới màn hình 375px, và hiệu ứng chuyển động tắt theo `prefers-reduced-motion`.

## Chạy ở máy

Yêu cầu Node.js 22+ và pnpm 10+.

```bash
pnpm install
pnpm dev
```

Mở `http://localhost:3000`. `pnpm dev` chỉ chạy giao diện Next.js. Muốn thử online có API TURN thì chạy bản giống production bằng `pnpm preview:cloudflare`.

| Lệnh | Việc làm |
|---|---|
| `pnpm typecheck` | Kiểm tra kiểu TypeScript |
| `pnpm lint` | ESLint |
| `pnpm test` | Unit test bằng Vitest |
| `pnpm build` | Xuất web tĩnh ra `out/` |
| `pnpm preview:cloudflare` | Build rồi chạy web cùng API bằng Wrangler |
| `pnpm check:cloudflare` | Kiểm tra bundle Worker, không deploy |
| `pnpm deploy:cloudflare` | Build rồi deploy tay lên Cloudflare Workers |

Đây là bản static export, không dùng `pnpm start`. Cấu hình TURN và secrets xem [docs/turn-setup.md](docs/turn-setup.md).

## Deploy

Push hoặc merge vào `main` là GitHub Actions tự kiểm tra (typecheck, lint, test, build) rồi deploy lên Cloudflare Workers. Mỗi PR cũng chạy các bước kiểm tra đó. Repo cần variable `CLOUDFLARE_ACCOUNT_ID` và secret `CLOUDFLARE_API_TOKEN`; chi tiết trong [docs/turn-setup.md](docs/turn-setup.md#deploy-tự-động).

## Cấu trúc dự án

```
src/
  app/                  chỉ chứa route: trang chủ, /games/[id], sảnh /play dùng chung
  core/                 dùng chung cho mọi game
    game/               hợp đồng luật chơi và module client
    room/ network/ protocol/   phòng, WebRTC transport, message có version
  games/
    catalog.ts          danh mục game (nhẹ, không tải engine)
    loaders.client.ts   tải động từng game
    details.ts          trang giới thiệu từng game
    tank-maze/
      logic/            luật thuần TypeScript và test
      client/           React view, renderer canvas, âm thanh, điều khiển
cloudflare/worker.ts    phục vụ web tĩnh và API /api/ice-servers
```

Mỗi game mới là một thư mục trong `src/games/`; sảnh, phòng và kết nối mạng dùng lại nguyên. Các bước xem [docs/add-game.md](docs/add-game.md).

## Giới hạn hiện tại

- Chủ phòng đóng tab thì phiên kết thúc; chưa có chuyển quyền chủ phòng.
- Resume token đã được cấp nhưng luồng kết nối lại chưa hoàn thiện.
- Phòng đông người phụ thuộc mạng của chủ phòng, vì chủ phòng gửi trạng thái cho mọi khách.
- Chưa có điều khiển cảm ứng.
- Caro và Tiến Lên mới có trong danh mục.

## Tài liệu

[Kiến trúc](docs/architecture.md) · [Protocol](docs/protocol.md) · [Luật Tank Maze](docs/games/tank-maze.md) · [Hiệu năng](docs/performance.md) · [Giới hạn đã biết](docs/known-limitations.md) · [Thêm game](docs/add-game.md)
