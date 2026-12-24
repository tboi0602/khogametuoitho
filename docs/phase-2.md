# Kiểm thử trước khi chia sẻ

Tất cả kết quả dưới đây là kiểm thử nội bộ trên một máy Windows. Giữ khóa phát hành theo [quy trình từng chế độ](release-modes.md) đến khi có biên bản chơi thật.

## 2A · Naruto online hai người

Mỗi máy mở WebSocket sau khi game của mình tải xong. Server đợi đủ hai bên trước khi bắt đầu. Hai bên gửi phím trực tiếp lên Worker. Máy chủ ghép phím và phát cùng chuỗi 30 bước mỗi giây. Game vẫn mô phỏng trên từng máy. WebRTC dùng cho sảnh. Sau khi bắt đầu, chọn nhân vật, chọn map và chuyển vòng đi qua WebSocket. P1 vẫn chọn map và phát sự kiện chuyển vòng. Chưa có mô phỏng toàn bộ trận trên server.

### Tự nối lại

Mỗi người có 20 giây cộng dồn cho một phiên trận, tính từ tín hiệu hợp lệ cuối. Mất socket hoặc im lặng 2,2 giây sẽ dừng phát bước mới. Giữ nguyên tab để giữ game và khóa ghế trong bộ nhớ. Máy chủ phát lại các sự kiện thiếu theo thứ tự và xác nhận các lệnh chọn nhân vật, chuyển vòng để tránh gửi trùng. Hết hạn một bên thì bên đó thua. Khi cả hai mất mạng đến hạn hoặc không đủ dữ liệu xác nhận bên còn lại, hủy trận. Kết quả chỉ áp dụng phiên hiện tại. Tải lại trang hoặc khởi động lại Worker không phục hồi được mô phỏng.

Chạy `node scripts/check-fight-timeout.mjs` với Worker local cổng 8796 để thử mất mạng hai lần, hết giờ theo từng ghế, hủy trận và từ chối khóa sai. Bản test sử dụng wrangler.naruto.jsonc và cloudflare/naruto-preview.ts, chỉ mở online-2 Naruto. Dùng NEXT_PUBLIC_MATCH_TRANSPORT=preview-fight khi build rồi triển khai đúng cấu hình test. Binding HUB chuyển yêu cầu TURN tới dịch vụ chính. Không dùng cấu hình test để phát hành trang chính.

Game nhận tối đa 12 bước chờ. Với client mới còn gửi tín hiệu, JavaScript giữ thêm tối đa 10 bước theo đúng thứ tự. Khi ngừng nhận phím trong 200 ms, server dùng lại giới hạn 12 bước. Mẫu trạng thái đến trễ quá 12 bước bị loại để tránh sửa trận theo dữ liệu cũ.

Chạy từ thư mục dự án với pnpm, Python Playwright và Edge. Dùng Worker local cổng 8796, bật NEXT_PUBLIC_MATCH_TRANSPORT=preview-fight lúc build và mở riêng online-2 cho bleach-vs-naruto trên máy thử. Chạy lần lượt và sao lưu .wrangler/duo.json trước lượt tiếp theo.

```powershell
python scripts/check-naruto.py
python scripts/check-naruto.py --p1
```

Hai iframe Ruffle trên Edge dùng hai WebSocket riêng. Bài thử bỏ qua sảnh, cộng 45 ms mỗi chiều và giữ gói gửi tới một iframe khoảng 500 ms ở bước 614. Bản kiểm thử nối lại còn ngắt riêng từng socket khoảng 3,3 giây và xác nhận trận tạm dừng rồi chạy tiếp. So sánh chuỗi phím và trạng thái cùng bước gồm vòng, thời gian, máu, năng lượng, tọa độ. Ảnh và số đo nằm trong .wrangler. Tín hiệu PAINT chỉ cho biết trình duyệt chạy callback hiển thị. Chưa chứng minh từng khung ảnh lên màn hình. Cần thử qua sảnh thật, đổi chủ phòng, hai thiết bị, hai nhà mạng, nhiều nhân vật, map và ván liên tiếp.

### Kết quả ngày 13/12/2026

| Bên bị giữ gói | Số bước giống nhau | Mẫu trạng thái khớp | Khoảng cách gói lớn nhất trong đoạn bước 600–650 | Lớn nhất toàn lượt |
| -------------- | -----------------: | ------------------: | -----------------------------------------------: | -----------------: |
| P2             |               2076 |             207/207 |                                            54 ms |             103 ms |
| P1             |               2084 |             208/208 |                                            53 ms |             127 ms |

Các khoảng trên đo tại trình xử lý WebSocket của trang cha, trước hàng đợi gửi vào game. Đây không phải độ trễ từ phím đến màn hình. Trước khi thêm bộ đệm, một lượt giữ gói P2 có khoảng cách lớn nhất 303 ms. Các lượt dùng bản đồ chọn ngẫu nhiên và tải máy khác nhau nên chưa thể suy ra tỷ lệ cải thiện chung.

### Bản test nối lại ngày 13/12/2026

Worker khogametuoitho-naruto-test, phiên bản 8846b12c-8b5d-4d37-8535-bc36b66fa6ea. Trang chính giữ nguyên. Đã kiểm tra cổng phát hành chỉ trả online-2 cho bleach-vs-naruto.

- Local với độ trễ mô phỏng, ngắt lần lượt hai socket. Qua 206 mẫu trạng thái và 2.069 bước. Khoảng tạm dừng để nối lại không dùng để đánh giá tốc độ hiển thị.
- Cloudflare, hai ngữ cảnh Edge trên một máy qua sảnh thật, ngắt mạng từng ngữ cảnh khoảng 5,2 giây. Khớp 44/44 mẫu. Lần chụp khi mất mạng chỉ thấy thông báo ở máy đang nối lại. Có lúc vẫn còn cảnh báo dịch vụ trạng thái sau khi nối lại.
- Thử lại cùng server với tệp game lớn đọc từ bản dựng local. Khớp 45/45 mẫu và có thông báo chờ ở cả hai màn hình.
- Kiểm tra kết quả hết giờ trên Cloudflare cho từng người và hủy khi mất cả hai. Lượt đầu một phiên chưa nhận được kết quả trong 1,8 giây, lượt lặp lại qua khi cho phép chờ kết quả tối đa 8 giây. Ngân sách nối lại vẫn là 20 giây.
- Chưa kiểm định hai mạng độc lập. Không đóng tab hoặc tải lại trong lúc mất kết nối. Kiểm tra xem các máy có giữ nguyên diễn biến, hiển thị đúng bên mất mạng và quay lại điều khiển được hay không.

### Đo tải và đồng bộ Naruto ngày 14/12/2026

- Chạy `python scripts/measure-naruto.py` với Worker local cổng 8796. Edge mô phỏng 32 Mbps và độ trễ 100 ms. Đổi riêng startup.js giữa hai lần chạy với hồ sơ mới. Từ tạo iframe đến READY giảm từ 23,32 xuống 21,30 giây khi chưa có cache và từ 5,27 xuống 5,18 giây khi mở lại. Dữ liệu ban đầu khoảng 64 MB ở cả hai bản. Đây là một cặp đo trên máy local.
- Ruffle biên dịch WASM trong lúc tải game. Tải sớm cấu hình và phông chữ, chỉ tải trước tài nguyên nhân vật, trợ thủ và bản đồ theo mã trong cấu hình khi đã chốt. Giải phóng dữ liệu chọn khi bắt đầu trận và khi quay lại chọn.
- Chạy `python scripts/check-naruto.py --jitter --p1` và `python scripts/check-naruto.py --jitter`. Mỗi lượt dùng hai iframe cùng máy và hai socket tới Worker. Mô phỏng 30–60 ms mỗi chiều, thỉnh thoảng tăng thêm 60 ms, giữ thứ tự gói. Giữ khung ở một máy 500 ms rồi phát tiếp, ngắt riêng từng ghế 3,3 giây. P1 bị giữ khung đạt 2.109 bước và 210 mẫu khớp. P2 bị giữ khung đạt 2.071 bước và 206 mẫu khớp. Lượt P2 có thêm kiểm tra không xác nhận trước các bước còn nằm trong hàng đợi JS.
- Kiểm tra này đối chiếu chuỗi phím và mẫu trạng thái mỗi 10 bước. Cần thử riêng qua sảnh trên hai mạng thực, nhất là khi chọn nhân vật trong lúc API trạng thái tạm thời không phản hồi.

### Độ trễ thao tác và trận dài

Hai bên chuyển tín hiệu J/U/I/O trực tiếp qua phần tử iframe cùng nguồn ngay khi nhấn nếu vừa có mẫu hợp lệ trong 50 ms. Khi vừa đổi hướng hoặc dùng tổ hợp phím, ưu tiên lấy mẫu từ game. Mẫu cũ đến ngay sau khi bấm không được phép nhả phím đó cho tới khi game lấy mẫu có phím nhấn hoặc sau 67 ms. Không tăng số khung xác nhận, không gửi thao tác sớm trong lúc tạm dừng. Máy chủ vẫn ghép lệnh ở 30 Hz. Khi một phím bổ sung vào tổ hợp đang chờ, giữ hạn xử lý đầu tiên. Số đo jitter trong báo lỗi lấy từ độ thay đổi RTT qua các lần đo, xóa khi mất mạng.

- Chạy `python scripts/check-naruto.py --jitter --poll-only` để tắt gửi sớm trong bài đo. Bỏ `--poll-only` để chạy với gửi sớm. Đo từ sự kiện bàn phím đến gói đã xác nhận và đến mẫu game đầu tiên vượt bước mang lệnh. Không đo thời gian nhân vật bắt đầu hoạt ảnh hoặc gây sát thương.
- Chạy `python scripts/check-naruto.py --jitter --p1 --soak` để tăng máu lên 500%, lần lượt ngắt mạng hai ghế và thêm các đợt dồn gói 260 ms. Lượt thử trên Edge trước khi đổi cách gửi phím và tinh chỉnh hạn tổ hợp phím đạt 5.324 bước, 532 mẫu chung khớp. Mỗi ghế có 53 lần bấm J/U/I/O, số lần phím bật trong lệnh đã chốt bằng số lần bấm theo từng phím. Trung vị đến mẫu game kế tiếp của P1 và P2 lần lượt 178 và 167 ms, cao nhất 296 và 364 ms.
- `long-match.test.ts` mô phỏng nhanh 216.000 bước giao thức, có dồn gói lệch hai phía và ba lần quay vòng bộ đếm. Kiểm tra riêng việc loại mẫu trạng thái lẻ từ chu kỳ trước. Không chạy Flash suốt hai giờ.

Sau khi sửa lỗi đếm trùng phím, hai lượt Edge mô phỏng mạng dao động có tổng cộng 60 lần bấm J/U/I/O, khớp 190 và 187 mẫu trạng thái. Lượt đo riêng có trung vị đến mẫu xử lý lệnh là 168 ms mỗi bên, đối chứng P1 157 ms và P2 183 ms. Mỗi lượt chỉ có 15 lần bấm mỗi ghế và bản đồ ngẫu nhiên. Chưa đủ bằng chứng kết luận giảm độ trễ cho cả hai.

### 2A.4 · Điều khiển và đồng bộ

- Gửi sớm A/D, K/L và J/U/I/O. Hướng ngược với hướng đang giữ sẽ chờ game lấy mẫu. Khi có thể, chuyển cặp lệnh đã chốt và gói sửa trạng thái trực tiếp vào iframe cùng nguồn. Bản player cũ dùng postMessage. Giữ nguyên server quyết định thứ tự, không dự đoán kết quả va chạm.
- Khi đã có số đo, số bước đi trước tối đa bằng 12 cộng thời gian RTT và hai lần độ dao động quy đổi ra bước game, trần 22. Bên ngừng gửi mẫu từ 200 ms trở lên vẫn giới hạn 12. Điều này chỉ giới hạn lượng lệnh tồn khi một bên chậm, không chờ đầy bộ đệm.
- `python scripts/check-naruto.py --jitter --combo --duel` kiểm tra phím thật qua Edge, rồi thay mẫu điều khiển bằng chuỗi lệnh đồng thời trong 900 bước. Đếm bước game riêng với tần suất requestAnimationFrame của trình duyệt. Bộ nhớ đo qua Runtime.getHeapUsage của CDP không bao gồm toàn bộ RAM trình duyệt, GPU hoặc mọi vùng nhớ WASM.

### 2A.5 · Tải và sử dụng bộ nhớ

- `scripts/naruto/image-order.txt` ghi thứ tự 722 ảnh ở lần khởi động nguội và ấm. Đây chỉ là gợi ý khi đóng gói. Khi đổi bản game, chạy `python scripts/measure-naruto.py profile --profile` rồi đối chiếu .wrangler/reads-cold.json với .wrangler/reads-warm.json. Ảnh mới vẫn được đóng gói. Ảnh trùng SHA-256 dùng chung vùng dữ liệu. Đã so sánh SHA-256 từng ảnh trước và sau đóng gói.
- Ở sảnh online tải trước tối đa bốn phần của launch, không tải trước khi trình duyệt báo tiết kiệm dữ liệu. Cache chỉ nhận tệp khớp kích thước và SHA-256. Khi rời phòng hủy yêu cầu còn lại. Trình chạy giải phóng gói sau khi cấp đủ ảnh và bỏ tham chiếu giữ tệp khởi động, hiệu ứng sau lần dùng đầu.
- `python scripts/measure-naruto.py lobby --lobby` mô phỏng 8 giây trong sảnh trước khi tạo iframe, 32 Mbps và độ trễ 100 ms. Lượt thử tải trước 25,27 MB và còn 38,31 MB sau khi bắt đầu. Mất 14,54 giây từ khi bắt đầu đến READY, tổng khoảng 22,54 giây nếu tính cả thời gian trong sảnh. Mở lại mất 5,67 giây. Chưa đo trên hai mạng độc lập.

Kết quả trên bản build có NEXT_PUBLIC_FIGHT_SERVER=1 với Worker local, hai iframe và hai socket. Bài combo và đấu đồng thời khớp 288/288 mẫu trong 2.883 bước, có 155 bước cả hai cùng gửi phím tấn công, hai máy chạy 30 bước/giây trong đoạn thử. Trung vị xử lý P1 168 ms, P2 150 ms, chưa đạt 140 ms. Chạy `python scripts/check-naruto.py --cycles` để vào ba trận ngắn liên tiếp trên cùng trình duyệt. Sau mỗi lượt điều hướng ra khỏi trang thử và yêu cầu thu gom rác, JS heap đã dùng về 1,1 MB. Chưa kiểm chứng đấu lại trong cùng iframe hay hai máy độc lập.

### Kiểm tra độ trễ qua nhiều mức ping

Chạy `python scripts/check-naruto.py --matrix --combo --p1` với Worker ở cổng 8796. Mỗi ghế bấm 12 lần J/U/I/O ở từng mức trễ giả lập trong cùng phòng. Đo từ sự kiện bàn phím đến mẫu đầu tiên của game đã vượt qua bước chứa phím đó. Không đo lúc chiêu gây sát thương. Độ trễ thêm ở hai chiều được mô phỏng bằng hàng đợi trên trình duyệt, còn có chi phí WebSocket local và lịch chạy của Edge.

| RTT mô phỏng | Trung vị P1 | Trung vị P2 |
| ------------ | ----------- | ----------- |
| 60 ms        | 104,5 ms    | 111 ms      |
| 80 ms        | 122 ms      | 124 ms      |
| 90 ms        | 131,5 ms    | 143 ms      |
| 100 ms       | 145 ms      | 153 ms      |
| 120 ms       | 172,5 ms    | 171 ms      |

Hai máy khớp 418 mẫu trạng thái. Lượt riêng `--rtt 90 --combo --duel` đạt 144,5 và 139,5 ms, khớp 299 mẫu. Không suy ra cam kết dưới 140 ms cho mọi mạng từ kết quả trung vị. Server cho phép chốt sớm đến 22 ms khi có phím mới, vẫn giữ lịch 30 bước mỗi giây và chờ giới hạn chung của cả hai ghế. Khi chênh lệch RTT dưới 10 ms, bỏ bù trễ nhỏ. Số đo inputDelay trong chẩn đoán tính từ lúc client gửi phím đến khi game xác nhận xử lý thay vì thời gian phản hồi của gói dự đoán.

Trên Worker test Naruto phiên bản 85424967-53a0-4f65-a6c2-cd3137843e95, hai phiên Edge cùng máy, qua sảnh thật, mỗi bên bấm 12 lần J/U/I/O. Trung vị RTT 85/84 ms, từ keydown đến game xác nhận 134,5/132,5 ms, cao nhất 265/414 ms. Sau đo, ngắt riêng từng phiên 5,2 giây rồi nối lại. Có 92 mẫu chung đều khớp. Cuối lượt P1 còn cảnh báo chưa kết nối được dịch vụ trạng thái dù game đã tiếp tục. Cần kiểm chứng trên hai mạng độc lập.

## 2B · Solo và Local

Chạy Next dev cổng 3042 hoặc đặt GAME_HUB_URL, sau đó chạy `python scripts/check-local-games.py`.

- Caro hai người đã thử cuộn, đặt lại bàn, thắng năm quân, đấu lại và đầu hàng.
- Bắn xe tăng hai và ba người đã thử điều khiển đồng thời và tạm dừng. Cần chơi hết trận.
- Naruto Local đã thử Single VS People, chọn nhân vật, di chuyển và đánh trên Edge với Num Lock bật mô phỏng. Chạy `python scripts/check-naruto-local.py` và xem ảnh .wrangler/dl\*.png. Cần kiểm tra bàn phím vật lý và chơi hết trận. Tiến Lên chỉ có online.

## Báo lỗi

Nút Báo lỗi gửi mô tả tự nguyện và số đo. Tự động ghi nhận giật hình ở trang chơi, thêm dấu hiệu gián đoạn, đứng hình và sửa lệch diễn biến ở Naruto online. Máy chủ lưu chi tiết tối đa 14 ngày, giới hạn 30 báo cáo mỗi phút và 500 bản ghi. API GET /api/reports/admin yêu cầu Bearer RELEASE_ADMIN_TOKEN. Giữ kín cả token và dữ liệu phản hồi.

Kiểm tra gửi từ giao diện bằng `python scripts/check-report-inbox.py` với RELEASE_ADMIN_TOKEN thử nghiệm trong môi trường, Worker local cổng 8796, không gắn token GitHub. Chỉ chạy trên dữ liệu dùng thử vì bài kiểm tra sẽ mở rồi khóa Caro local-2.

Đặt secret REPORT_GITHUB_TOKEN trên Worker bằng `pnpm exec wrangler secret put REPORT_GITHUB_TOKEN`. Chỉ cấp quyền đọc metadata và đọc ghi Issues cho VQ-Vinh/khogametuoitho-issues. Không dùng token đăng nhập CLI cá nhân. Khi chưa cấu hình, báo cáo nằm trong hộp thư Worker và chờ thử lại. Kiểm thử tích hợp GitHub dùng API giả lập.

Worker kiểm tra kho riêng tư trước khi gửi tổng hợp theo phiên bản, game, chế độ và triệu chứng. Số lượng tích lũy nằm trong tiêu đề Issue. Mô tả người chơi và dữ liệu chẩn đoán không được chuyển lên GitHub. Quản trị viên quyết định khóa chế độ.
