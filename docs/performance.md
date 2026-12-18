# Hiệu suất

## Mục tiêu

- Static HTML cho catalog và trang game.
- Trang chủ không import PeerJS hoặc engine Bắn xe tăng.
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

Ảnh bìa gốc được giữ ở PNG. Kiểm tra LCP dưới 2,5 giây trên CDN trước khi phát hành công khai.

## Cách đo

Chạy `npm run dev -- --hostname 127.0.0.1 --port 3012` và mở [Bắn xe tăng với bảng đo](http://127.0.0.1:3012/play/?game=tank-maze&mode=local&perf=1). Có thể thay mã game, hoặc dùng `mode=create` và `mode=join` trên hai trình duyệt. Bảng chỉ bật nếu URL ban đầu có `perf=1`. Dữ liệu nằm trong tab, không gửi đến máy chủ.

- FPS và P95/P99 lấy từ requestAnimationFrame của trang chính trong từng cửa sổ khoảng một giây. Với game nhúng, cần đo riêng nội dung iframe. Caro có thể ngừng vẽ trong khi nhịp trình duyệt vẫn đạt 60 FPS.
- Input→RAF tính từ sự kiện chuột hoặc bàn phím đến callback vẽ kế tiếp. Chỉ số này chưa bao gồm độ trễ màn hình, xử lý trong iframe hay thời gian chờ host xác nhận.
- Snapshot tính tổng kích thước trước và sau khi nén, kể cả bản cập nhật bị thay thế lúc nghẽn. RX tính byte nhị phân thực nhận tại adapter. Cả hai đều chưa tính overhead WebRTC.
- Queue là mức cao nhất của bufferedAmount khi gửi snapshot. Skipped đếm số bản cũ bị thay. ICE RTT là độ trễ cao nhất của các cặp ICE được chọn nếu trình duyệt hỗ trợ. Δ là chênh lệch tuyệt đối lớn nhất giữa hai lần lấy mẫu liên tiếp trên cùng kết nối.
- Long tasks là tổng thời lượng các tác vụ dài trình duyệt báo về. Heap chỉ có ở một số trình duyệt, không bao gồm toàn bộ bộ nhớ GPU.

Khi so sánh các bản, giữ nguyên máy, trình duyệt, cấu hình mạng và loại build. Đo lượt đầu bằng profile sạch và đo lượt quay lại trên cùng profile. Ghi riêng thời điểm mở trang, thời điểm sảnh dùng được và thời điểm bắt đầu điều khiển. Cộng encodedBodySize trong từng frame, kiểm tra số mục Resource Timing trước khi kết luận. Chế độ xuất tĩnh cần phục vụ qua HTTP.

## Giả nai

Mở [trận thử với bảng đo](http://127.0.0.1:3012/play/?game=mist-herd&mode=local&perf=1). Nhấn Ctrl, chọn **Chất lượng đồ họa**. Tự động ưu tiên mức Thấp cho thiết bị cảm ứng hoặc ít tài nguyên. Khi khung hình chậm kéo dài, game giảm độ phân giải trước khi hạ mức, rồi phục hồi chậm hơn. Chọn thủ công sẽ giữ nguyên mức. Bảng ghi mức đang dùng, hệ số phân giải, DPR thực, số đối tượng hình học, texture và chương trình shader. Mỗi nửa giây lấy đỉnh số lệnh vẽ và tam giác, gồm cả lượt bóng, cảnh chính, tay và hậu kỳ.

| Mức  | DPR tối đa |  Bóng | Cỏ tới | Cây chi tiết tới | Hiệu ứng                         |
| ---- | ---------: | ----: | -----: | ---------------: | -------------------------------- |
| Thấp |          1 | 1024² |   21 m |             18 m | Bóng đơn giản                    |
| Vừa  |       1,25 | 2048² |   30 m |             28 m | PCF và sương thấp                |
| Cao  |        1,5 | 2048² |   39 m |             35 m | Thêm tia sáng và một lượt hậu kỳ |

### Đo hình học và CPU

Chạy `node --expose-gc scripts/profile-mist-herd.mjs` với Node 24 từ thư mục gốc. Camera ở (0, 1.53, 10), FOV 65°, khung 16:9, xoay 16 hướng cách nhau 22,5°. Bảng dưới tính số tam giác cây, cỏ, đá và thảm thực vật trước lượt bóng. Cột cũ cộng hai mesh land và grass luôn được gửi toàn bộ. Cột mới lấy đỉnh sau lọc theo camera, gồm cả quả. Không gồm nhà, mặt đất, nhân vật hay hậu kỳ.

| Bản đồ  |      Cũ |   Thấp |     Vừa |     Cao | Số lượt vẽ thực vật tối đa |
| ------- | ------: | -----: | ------: | ------: | -------------------------: |
| Sồi     | 478.004 | 70.298 | 125.460 | 167.858 |                         21 |
| Tuyết   | 186.772 | 42.006 |  74.097 |  96.328 |                         15 |
| Anh đào | 481.220 | 77.339 | 132.531 | 176.064 |                         19 |
| Đom đóm | 349.912 | 72.436 | 128.933 | 176.472 |                         21 |

Địa hình, đường, cầu và nước giảm từ 116.823 còn 46.781 tam giác. Mô hình hươu giảm từ 6.560 còn 2.040 tam giác, giữ 12 phần chuyển động. Tệp JavaScript chứa trò chơi trong bản build tĩnh tăng từ 167.668 lên 176.898 byte gzip, đo bằng Node zlib với thiết lập mặc định. Không thêm ảnh hoặc texture tải qua mạng.

Trong lần chạy Node 24 trên Windows, 54.000 bước mô phỏng cập nhật cảnh Anh đào với 109 hươu, đổi mức mỗi 30 giây mô phỏng, cho P95/P99 CPU khoảng 0,71/1,19 ms. Phạm vi chỉ gồm cập nhật camera, thực vật, địa hình và tư thế hươu. Giữ 36 geometry và 36 material, heap sau thu gom 36,75–36,88 MiB. Khi dựng và giải phóng 20 cảnh lần lượt trên bốn bản đồ, heap sau mỗi bốn cảnh lần lượt 27,09 / 27,17 / 27,20 / 27,23 / 27,23 MiB.

### Phần cần đo trên thiết bị

Đoạn chạy Node không tạo WebGL, không tính mô phỏng luật, thời gian GPU, FPS hoặc bộ nhớ GPU. Chưa có số đo phần cứng cho điện thoại, iGPU và GPU rời. Với mỗi thiết bị, chụp cùng vị trí ban ngày và đêm ở bốn bản đồ, ghi FPS, P95/P99 và đỉnh lượt vẽ ở mỗi mức. Kiểm tra thay đổi DPR, xoay màn hình, tab nền, 15 phút chơi thật, 20 lần vào lại và phòng online hai người. Mục tiêu là 30 FPS mức Thấp và 60 FPS mức Vừa trên máy phù hợp.

## Tài nguyên

- Chạy `node scripts/encode-game-assets.mjs` khi thay PNG gốc của bìa hoặc Bắn xe tăng. Script dùng Sharp từ bộ phụ thuộc của Next và tạo bìa 640/1280 px, sprite tối đa 320 px, pickup tối đa 128 px. Giữ PNG gốc để tái tạo. Các thân xe và tháp cơ bản có sẵn khi vào trận, tháp khác tải theo nhu cầu.
- Chạy `node scripts/pack-portraits.mjs` khi ảnh trong thư mục face thay đổi. Script tạo PNG có bảng màu tối đa 256 màu, giữ kích thước, dùng bản gốc nếu nhỏ hơn. File portraits.json trỏ tới gói nhị phân có hash. Đưa cả manifest lẫn gói mới vào cùng bản phát hành. Ruffle nhận từng ảnh qua Blob.slice. Nếu tải gói thất bại, trình chơi quay về đường dẫn từng ảnh.
- Quy tắc cache cho Cloudflare nằm tại `public/_headers`. Chỉ các file có hash được cache dài hạn. HTTP server đơn giản trên máy không tự áp dụng quy tắc này.
- Sau khi Next xuất tĩnh, `scripts/flatten-route-segments.mjs` tạo các bản tên phẳng cho segment lồng thư mục trên Windows. Giữ nguyên file đã có. Kiểm tra cả điều hướng từ trang chủ đến sảnh bằng tab mới và lỗi 404 khi prefetch.

## Đồng bộ

Mặc định mỗi người nhận view riêng. Chỉ Bắn xe tăng bật publicView vì mọi người nhận cùng dữ liệu. Không dùng cờ này cho Tiến Lên. Host chỉ nén snapshot đủ lớn nếu phía kết nối quảng bá snapshotDeflate phiên bản 1. Mỗi gói giải mã độc lập. Adapter giữ tối đa một snapshot thay thế khi hàng đợi vượt 16 KiB hoặc PeerJS còn dữ liệu đệm. Thao tác, lượt bài, chọn nhân vật và gói FRAME của game đối kháng không đi qua cơ chế thay thế.

Guest của Bắn xe tăng nhận bản đồ đầy đủ khi đồng bộ, sau đó nhận seed và số điểm sinh nếu hai bên thống nhất phiên bản thuật toán. Khi thay cách tạo bản đồ, đổi mã trong maze-codec.ts và kiểm tra lại seed với nhiều số người. Client chỉ dự đoán di chuyển của xe mình tối đa 80 ms trên bản sao. Host quyết định kết quả.

Game gửi snapshot liên tục yêu cầu đồng bộ lại sau ba giây im lặng. Kênh đã đứt hoàn toàn vẫn cần kết nối lại. Trận theo lượt không gửi heartbeat bằng snapshot. Bắn xe tăng có thể giảm độ phân giải vẽ khi khung hình chậm kéo dài, giữ nguyên tọa độ và tốc độ mô phỏng.

## Kiểm thử

Chạy `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`. Test trong `src/games/snapshot-budget.test.ts` dùng dữ liệu phòng đủ chỗ để kiểm tra kích thước và nội dung sau giải nén. Cần kiểm tra riêng P2P trực tiếp, TURN qua hai mạng, mất kết nối, đổi vòng, màn hình cảm ứng và thiết bị yếu. Các test mô phỏng không xác nhận hiệu năng trên điện thoại thật.

## Kết quả đo cục bộ ngày 13/12/2026

Đo bằng Edge với phiên trình duyệt mới. So sánh cùng loại máy chủ trong từng hàng. Dung lượng tài nguyên không tương đương với thời gian chờ.

| Kịch bản                                            |     Trước |       Sau |
| --------------------------------------------------- | --------: | --------: |
| Trang chủ trên dev server                           |   8,52 MB |   1,23 MB |
| Vào trận Bắn xe tăng trên dev server                |  23,21 MB |   1,54 MB |
| Iframe Naruto vs One Piece trên máy chủ tĩnh cục bộ | 125,58 MB | 101,67 MB |
| Số yêu cầu tài nguyên trong iframe                  |       754 |        61 |

Để kiểm tra lại trên mạng thật, mở hai máy ở hai mạng khác nhau với `perf=1`, ghi RTT, hàng đợi và thời gian khung hình ở cả hai đầu mỗi 30 giây trong ít nhất 15 phút. Kiểm tra riêng đường truyền trực tiếp và đường truyền qua TURN.

Bảng trên đo trước khi tích hợp bản đóng gói Naruto từ commit d085199. Bản production dùng startup.json do scripts/naruto/pack.mjs tạo khi build. Gói portraits.json phục vụ luồng dự phòng khi chưa có startup.json, ví dụ trên dev server.

## Ping và nhịp trận đấu

Mỗi hai giây, máy khách đo RTT tới chủ phòng. Chủ phòng hiển thị kết nối có RTT cao nhất. Δ là trung bình trượt của chênh lệch tuyệt đối giữa hai lần đo RTT liên tiếp của cùng một người, với trọng số 25% cho chênh lệch mới. Chỉ hiển thị P2P hoặc TURN khi trình duyệt xác định được cặp ICE đang dùng. TURN ở một trong hai đầu là kết nối chuyển tiếp. Khi hàng đợi gửi vượt 16 KiB, bảng đo hiển thị dung lượng đang chờ. Đây là số liệu lấy mẫu, có thể bỏ sót đợt nghẽn ngắn.

Naruto chạy ở 30 Hz. Chủ phòng gửi từng cặp phím theo số khung. Hàm createFramePacer trong src/games/bleach-vs-naruto/logic/fight-relay.ts cho phép chủ phòng đi trước bốn khung khi chưa có mẫu RTT. Sau đó giới hạn bằng số khung cần cho một vòng truyền tin (làm tròn lên) cộng hai, tối đa 12. Giới hạn tăng ngay khi cần và chỉ giảm khi chênh ít nhất hai khung. Không bỏ gói FRAME hoặc SYNC.

### Dự đoán chuyển động của P2 trong Naruto

Trong gói FRAME 8 và FRAME 9, mười bit thấp của trường phím P2 chứa phím, sáu bit cao lưu số thứ tự mẫu theo modulo 64. Chủ phòng trả lại số của mẫu đã áp dụng, kể cả khi gộp nhiều phím thành tổ hợp. Mỗi máy chỉ đưa mười bit phím vào mô phỏng.

LockFrameClientLogic.as gọi public/games/bleach-vs-naruto/player/movement-rollback.mjs cuối khung hình. Máy khách lấy vị trí đã xác nhận làm mốc và phát lại tối đa sáu bước di chuyển chưa xác nhận. Độ lệch hiển thị giới hạn ở 36 đơn vị mỗi trục. Trước khi game kiểm tra va chạm ở khung sau, máy khách phục hồi tọa độ hiển thị gốc. Dữ liệu tạm được xóa khi đổi nhân vật hoặc kết thúc hiệp. Đòn đánh, đạn, tiến hóa, sát thương và kết quả hiệp vẫn chạy theo luồng phím đã xác nhận. Đây là dự đoán phần hiển thị, chưa có cơ chế lưu và phát lại toàn bộ trạng thái Flash.
