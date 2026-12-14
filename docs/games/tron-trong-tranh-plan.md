# Trốn Trong Tranh — nghiên cứu và kế hoạch game web 3D

14/12/2026 · Tên làm việc · Chưa triển khai

**Mục tiêu thử nghiệm** — Một người có thể đứng ngay trước bức tường, tự vẽ tiếp đường viền trên áo và khiến bạn đi ngang hai lần. Đến khi bật mí, cả hai hiểu vì sao màn ngụy trang thành công. Nếu trốn sau tủ luôn tốt hơn tự vẽ, cần sửa thiết kế trước khi làm thêm bản đồ.

## 1. MECCHA CHAMELEON vận hành thế nào?

### Luật và trải nghiệm đã xác minh

| Chặng | Người chơi làm gì | Căn cứ |
|---|---|---|
| Tạo phòng | Chơi với bạn hoặc mở phòng cho người lạ, có thể tổ chức cùng khán giả. Steam khuyến nghị 2–10 người tùy mạng chủ phòng. Đây là số khuyến nghị. | [Steam](https://store.steampowered.com/app/4704690/) |
| Chuẩn bị | Phe tìm chờ. Phe trốn chọn nền, chỉnh tư thế nhân vật trắng rồi tự vẽ màu và họa tiết lên người. | [Steam](https://store.steampowered.com/app/4704690/), [hướng dẫn cộng đồng](https://meccachameleon.com/wiki) |
| Tìm kiếm | Phe tìm kiểm tra nơi đáng ngờ bằng thao tác nhắm và bắn trong game. Tìm đủ người đúng hạn thì thắng. Còn một người trốn khi hết giờ thì phe trốn thắng. | [Nintendo Nhật Bản](https://www.nintendo.com/jp/topics/article/b6f630b9-ba46-45e6-a341-2610466e4cb4) |
| Đánh giá | Người trốn được thưởng khi xuất hiện trong tầm nhìn đối phương mà chưa bị phát hiện. Nấp gần người tìm có giá trị. Kết quả cá nhân và thắng thua đội là hai mục tiêu riêng. | [Nintendo](https://www.nintendo.com/jp/topics/article/b6f630b9-ba46-45e6-a341-2610466e4cb4), [bài chơi thử AKIBA](https://akiba-pc.watch.impress.co.jp/docs/column/sspcgame/2119675.html) |
| Quan sát và bật mí | Có pha lộ vị trí cuối vòng. Bản 4.3.0 bổ sung chế độ khán giả và thiết lập giảm say hình. Nhật ký còn ghi nhận đấu đội, bản đồ bổ sung và thay đổi hỗ trợ Workshop theo phiên bản. | [Thông báo của nhà phát triển](https://steamcommunity.com/app/4704690/allnews/) |

### Thao tác và biến thể theo tài liệu thứ cấp

- [SteamNavi](https://steam.itlibra.com/game/meccha-chameleon/guide/beginner) mô tả WASD di chuyển, chuột xoay nhìn, Space nhảy hoặc leo, R giữ dáng, F mở chế độ vẽ. Khi vẽ, giữ Space lấy mẫu màu từ cảnh 3D, rê chuột phải để đổi cỡ cọ, kéo nút giữa xoay camera và lăn để thu phóng. Hai [hướng dẫn phím](https://mecchachameleon.net/controls) bất đồng về chạy nhanh bằng Shift. Cần kiểm tra trên cùng phiên bản.
- **Kỹ năng trốn** — Chọn góc mà đối thủ thường tiếp cận. Ép đường viền vai vào cạnh vật thể, lấy nhiều sắc độ gần nhau, phủ mảng lớn rồi nối đường kẻ và vết bẩn. Kiểm tra cả bên hông. Một nét nối đúng khi nhìn thẳng có thể lệch khi nhìn xiên vì cơ thể nằm trước tường.
- **Kỹ năng tìm** — Quét từng vùng từ xa, nhìn chỗ đường kẻ đứt, mảng sáng bất thường hoặc dáng tròn lặp lại. Bước ngang để tách hình khỏi nền rồi mới xác nhận. [Hướng dẫn phe tìm](https://mecchachameleongame.wiki/seeker-guide/)
- **Áp lực cuối vòng** — Có tài liệu về huýt sáo chủ động và tự động. [Hướng dẫn tiếng sáo](https://mecchaguide.com/guides/whistle-guide/) và [mô tả buổi chơi có luật riêng](https://www.youtube.com/watch?v=elWryH8O5o0) chưa đủ xác nhận thời điểm mặc định hoặc luật chạy trốn chung.

Các mục sau dựa trên [DOR tổng hợp lịch sử cập nhật](https://clip.dor.gg/ja/blog/meccha-chameleon-game-modes-how-to-play). Cần kiểm tra lại theo phiên bản và cấu hình phòng trước khi dùng làm thông số.

| Tính năng | Cách vận hành được mô tả |
|---|---|
| Basic và Growing Demon | Đều có màn xem lại chỗ trốn. Cần xác minh chính xác thời điểm và điều kiện đổi phe trong Growing Demon. |
| Reverse Chicken Race | Suy đoán danh tính qua cách vẽ, phát hiện sớm được điểm, người trốn tích điểm khi chưa bị nhận ra. Xếp hạng theo điểm. |
| Bản sao | Tối đa hai bản sao cùng góp điểm. Một bản sao bị phát hiện có thể khiến chủ bị loại. |
| Tùy chọn phòng | Góc nhìn thứ ba cho người tìm, kích cỡ nhân vật, cho phép dạng nhỏ 0,5×. Giới hạn lượt thử tùy phòng. Trượt mất một lượt, trúng hồi một lượt, có ngoại lệ khi mục tiêu đang chạy. Cả đội hết lượt thì phe trốn thắng. |
| Kết vòng và cộng đồng | Phân màu người còn trốn và người đã bị tìm thấy, một lượt thích mỗi trận, bỏ qua lúc chuẩn bị hoặc bật mí khi tất cả đồng ý. Có quản lý người chơi trong phòng. |

**Giới hạn nghiên cứu** — Đã đối chiếu mô tả chính thức, bài chơi thử, hướng dẫn và phần mô tả video. Chưa trực tiếp chơi hoặc đo từng khung hình. Chưa xác minh công thức điểm, thời lượng chuẩn, quyền di chuyển và vẽ lại khi đang bị tìm, xử lý mất kết nối hay giao thức nội bộ. Hình người dùng gửi chỉ cho thấy một bối cảnh, chưa xác định được nguồn bản đồ.

## 2. Đề xuất riêng cho Kho Game Tuổi Thơ

Từ đây mọi con số là giả thuyết để chơi thử. Thiết kế nhân vật búp bê giấy gấp có tay chân dày, mặt có thể tô kín, bản đồ và âm thanh tự tạo. Chủ đề là những góc quen thuộc ở trường Việt Nam. Người tìm dùng khung ảnh để bắt quả tang. Giữ quyền tự vẽ, đánh lừa thị giác và khoảnh khắc khám phá.

### Một vòng mẫu

| Pha | Luật dự kiến | Thông tin trên màn hình |
|---|---|---|
| Sảnh | Phòng bạn bè 2–6 người, 1 người tìm. Chọn người có ít lượt tìm nhất, hòa thì bốc thăm. | Mã phòng, danh sách, luật, sẵn sàng, tập tô |
| Chia vai · 5 giây | Chốt danh sách và bản đồ. | Mục tiêu theo vai và phím chính |
| Chuẩn bị · 90 giây | Người trốn di chuyển, đổi dáng, tô và sửa. Người tìm tập chụp mẫu trong phòng chờ riêng. | Đếm ngược, cảnh báo 15 và 5 giây, nút sẵn sàng sớm |
| Tìm · 120 giây | Khóa dáng, vị trí và màu. Người trốn xoay camera cục bộ. Người tìm đi quanh, đưa tâm khung ảnh vào phần cơ thể nhìn thấy rồi chụp. | Thời gian, số còn trốn, hồi chụp. Chỉ người trốn thấy điểm riêng. |
| Bật mí · 20 giây | Giữ nguyên cảnh, lần lượt xem góc người tìm đã đi qua rồi hiện viền và tên. Cho cả phòng bỏ qua khi đồng thuận. | Chuyển góc, bật tắt viền, khoảng cách gần nhất, kết quả |
| Kết quả | Hiện đội thắng, người qua mắt lâu nhất và số lần chụp đúng. Đồng thuận chơi lại thì đổi vai và xóa lớp màu cũ. | Chơi lại, về sảnh, thoát |

Ví dụ với bốn bạn, một bạn ngồi dưới bảng tin, tô nửa trên xanh và nửa dưới vàng theo tường. Người tìm nhìn thẳng trong ba giây rồi bỏ đi. Bạn ấy được điểm. Khi người tìm quay lại từ cửa bên, mép vai nhô ra và bị chụp trúng. Điểm vẫn giữ. Nếu còn một đồng đội chưa bị phát hiện lúc hết giờ, cả phe trốn vẫn thắng.

### Điều khiển và công cụ vẽ

- Máy tính trước. WASD đi, chuột nhìn, R chọn dáng, F vào hoặc ra bảng vẽ. Trong bảng vẽ thả khóa chuột, khóa bước chân. Kéo trái tô, giữ Space lấy mẫu, kéo phải xoay góc xem, con lăn đổi cỡ cọ. Có nút thu phóng, quay lại góc cửa chính và hoàn tác. Esc mở menu, tiếp tục bằng một lần nhấp chủ động.
- Bốn dáng đầu gồm đứng sát tường, ngồi co gối, dang tay và nghiêng người. Xem trước va chạm, từ chối dáng xuyên đồ vật. Đổi dáng giữ màu theo từng phần cơ thể. Không cho hai người chiếm cùng vị trí.
- Cọ tròn ba cỡ, bảng tám màu gần nhất, phủ màu nền toàn thân, tẩy, hoàn tác mười nét và xác nhận khi xóa hết. Lấy mẫu từ bề mặt cảnh dưới con trỏ, bỏ qua chính nhân vật. Không tự sao chép họa tiết. Hiện vùng chưa tô theo yêu cầu riêng của tác giả.
- Hướng dẫn lần đầu trong một góc nhỏ với hai sọc màu. Người mới chọn dáng, lấy hai màu, nối sọc qua thân, chuyển sang góc nhìn đối thủ rồi thử chụp hình mẫu. Cho phép bỏ qua.
- Điện thoại sau khi cơ chế vẽ ổn định. Thử cần di chuyển trái, vuốt phải nhìn, chế độ vẽ một ngón, hai ngón xoay và phóng, kính lúp lệch đầu ngón tay, nút lấy mẫu riêng.

### Bắt, tính điểm và công bằng

- Chủ phòng kiểm tra pha, vai, thời điểm, hướng nhìn và vật cản. Tia từ mắt phải gặp bộ phận người trốn trước tường. Mỗi ảnh bắt tối đa một người. Trượt chờ 2 giây, trúng chờ 0,6 giây. Trước lúc chụp, tâm ngắm giữ nguyên kể cả khi đi qua mục tiêu.
- Xét mỗi 200 ms, lấy mẫu đầu, thân và chi trong góc nhìn cố định. Ít nhất hai mẫu không bị che thì tính 1 điểm mỗi giây, nhân đôi trong phạm vi 4 m. Cộng dồn phần lẻ, chỉ làm tròn khi hiển thị. Không tính qua tường, sau lưng, sau khi bị bắt hay trong lúc bật mí. Lưu góc nhìn gần nhất hợp lệ để bật mí, không cần ghi video.
- Khi còn 30 giây, thử một tiếng chuông theo khu vực nếu vẫn còn người trốn. Kèm chỉ báo vùng cho người tắt tiếng. So sánh với vòng không gợi ý. Không hiện tọa độ.
- Người bị bắt chỉ xem camera người tìm. Ẩn tên, viền, bóng đặc biệt và dấu hiệu tương tác trong pha tìm. Giữ cùng vật cản, ánh sáng ảnh hưởng màu và góc nhìn tính điểm ở mọi mức đồ họa.
- Dùng đồng hồ chủ phòng. Nhận ảnh khi thời gian còn dương. Hết giờ trước khi nhận thì phe trốn thắng nếu còn người. Sự kiện bắt trùng chỉ ghi một lần. Nếu người tìm hoặc chủ phòng rời, hủy vòng và báo lý do. Người trốn rời bị loại khỏi danh sách. Nếu người cuối rời thay vì bị bắt, hủy vòng. Người mới chờ vòng sau.

### Bản đồ đầu tiên — Hành lang giờ ra chơi

Hai cửa vào, một hành lang nối lớp học và góc trưng bày. Thử diện tích 14 × 10 m. Mở riêng lớp học cho hai người. Không có góc kín hoàn toàn mà người tìm không thể tiếp cận.

| Vùng | Bài toán ngụy trang | Dấu hiệu để tìm |
|---|---|---|
| Tường sơn hai màu | Căn đường ngang qua bụng | Đường lệch khi nhìn xiên |
| Bảng tin giấy màu | Khớp nhiều mảng vuông | Vai tròn nhô ra ngoài mép |
| Kệ cặp sách | Ngồi co chân giữa các khối | Khoảng trống và bóng đổ |
| Rèm cửa sọc | Kéo nét dọc qua cánh tay | Sọc cong khi đổi góc |

Mỗi nơi có ít nhất hai hướng kiểm tra. Ánh sáng tĩnh, vật liệu mờ. Thử cả nền đơn sắc và nhiều chi tiết. Sau thử nghiệm mới cân nhắc tiệm tạp hóa hoặc gian hàng hội chợ.

## 3. Phương án kỹ thuật trong repo

Theo [kiến trúc](../architecture.md#tổ-chức-file-theo-trách-nhiệm) và [quy trình thêm game](../add-game.md). Tham khảo `mist-herd` về Three.js, camera, âm thanh, quản lý chất lượng và lọc dữ liệu theo vai. Dùng phòng nhóm hiện có. Chưa cần Worker riêng cho bản thử với bạn bè.

| Vị trí dự kiến trong src/games/tron-trong-tranh/ | Trách nhiệm |
|---|---|
| logic/ | GameRules, chuyển pha, phân vai, hình học bản đồ, va chạm theo dáng, tầm nhìn, điểm, kiểm tra lệnh và dữ liệu từng người. Test cạnh module. |
| logic/paint/ | Mã hóa nét, giới hạn kích thước, thứ tự phiên bản, hoàn tác, chốt bản tô |
| client/rendering/characters/paper-doll/ | Thân, khớp, tư thế, tọa độ bề mặt và vật liệu |
| client/rendering/arena/ và effects/ | Cảnh trường học và hiệu ứng bật mí. Renderer tổng chỉ điều phối. |
| client/painting/, controls/, components/, audio/ | Chuyển con trỏ thành nét, điều khiển theo vai, giao diện và âm thanh. Mỗi nhóm nằm trong client/. |
| index.ts và Detail.tsx | Khai báo module và hướng dẫn. Đăng ký tại catalog.ts, details.ts, loaders.client.ts khi đủ điều kiện. |

**Rủi ro lớn nhất là tô đúng trên mô hình và truyền lại cùng hình cho mọi máy.**

1. Thử mô hình có vùng UV riêng cho từng mặt, không chồng lấn. Chiếu cọ lên tam giác nhìn thấy rồi ghi vào bản màu 256 × 256. Thử nét đi qua đường nối, khuỷu tay gập và tay che thân. Tránh tô xuyên ra lưng. So sánh màu nền với màu đã tô dưới cùng ánh sáng để tránh nhân độ tối hai lần.
2. Dùng bảng màu và tọa độ nguyên. Gửi lô nét đã lượng tử hóa có mã vòng, số thứ tự và phiên bản. Xem ngay trên máy vẽ. Chủ phòng kiểm tra kích thước, tần suất và quyền sửa, xác nhận bản cuối. Chỉ hiển thị là đã lưu khi được xác nhận.
3. Dùng `createGameRuntime`, `parseAction`, `getPlayerView`, `rulesSchema` và `runtime.dispose()`. Pha chuẩn bị loại vị trí, dáng, nét và điểm phe trốn khỏi dữ liệu gửi phe tìm. Pha tìm gửi bản màu đã chốt theo phiên bản, sau đó chỉ tham chiếu mã. Thử xác nhận từng phần và gửi lại qua view riêng trước khi chọn định dạng. Không gắn ảnh đầy đủ vào mỗi snapshot.
4. Thử mô phỏng 60 bước và 20 lần cập nhật mỗi giây theo tiền lệ của repo. Đo ngân sách snapshot hiện có, thời gian gửi màu khi sáu máy vào pha tìm và độ trễ chụp. Nếu chưa tải đủ, giữ màn chuyển pha có giới hạn thời gian, hủy vòng khi không thể đồng bộ. Chủ phòng giữ toàn bộ trạng thái, máy tìm cần dữ liệu để vẽ. Chưa phù hợp thi đấu xếp hạng có thưởng.
5. Chỉ tải Three.js khi mở game. Giải phóng texture, geometry, audio, con trỏ, bộ hẹn giờ và runtime khi thoát. Tài nguyên riêng đặt trong `public/games/tron-trong-tranh/`. Trước khi viết code đọc hướng dẫn Next.js cục bộ theo AGENTS.md.

## 4. Lộ trình và điều kiện đi tiếp

| Mốc | Bàn giao | Điều kiện đạt |
|---|---|---|
| 0 · Kiểm chứng | Bảng ghi phiên bản, cấu hình phòng, phím, quyền di chuyển, tiếng sáo, điểm và luật đổi phe khi có bản chơi trực tiếp | Mục chưa rõ giữ nhãn giả thuyết. Không phụ thuộc vào chúng để thử ý tưởng riêng. |
| 1 · Thử ngụy trang ngoại tuyến | Một góc tường, hai tư thế, cọ, hút màu, chuyển vai, điểm khi bị nhìn và bật mí | 4/5 người mới tự nối được sọc trong 90 giây. Kiểm tra nhiều góc và so tỷ lệ phát hiện với nhân vật chưa tô ở cùng chỗ. |
| 2 · Một vòng hai máy | Phòng riêng, đồng hồ, chốt màu, chụp, kết quả, đổi vai | Hai máy thấy cùng bản tô. Không rò vị trí lúc chuẩn bị, không bắt xuyên tường, không tính điểm lặp. Chạy 10 vòng liên tiếp. |
| 3 · Bản thử nhóm | 2–6 người, đủ bốn dáng, bản đồ trường, âm thanh, tùy chỉnh phòng, quan sát và chơi lại | Chạy thử 2/4/6 máy, mạng trễ và rời phòng. Mục tiêu 60 FPS trên máy thử chính và 30 FPS trên máy yếu, ghi rõ cấu hình. |
| 4 · Cân bằng và phát hành thử | Hướng dẫn, giảm rung, thiết lập âm thanh, trang chi tiết, kiểm tra tải và dọn tài nguyên | Ít nhất 30 vòng chia theo cỡ phòng. Đo tỷ lệ thắng, chụp trượt, thời gian tô, vị trí ít ai kiểm tra và tỷ lệ chơi lại. Chạy test, typecheck, build static và kiểm tra nhiều trình duyệt. |
| 5 · Mở rộng có điều kiện | Cảm ứng, bản đồ thứ hai, bình chọn màn trốn, thử người bị tìm gia nhập phe tìm | Chỉ mở từng tính năng khi đã đo ảnh hưởng đến thời gian chờ và công bằng. Hoãn phòng công khai, bản sao, bảng xếp hạng lâu dài và trình tạo bản đồ. |

### Cách đọc kết quả chơi thử

- Nếu người mới không kịp tô, đo riêng thời gian tìm chỗ và thời gian dùng cọ. Thử cải thiện thao tác phủ nền trước khi kéo dài thời gian chờ.
- Nếu người tìm thắng quá dễ, kiểm tra lệch màu, viền sáng, bóng và lỗi nối nét trước khi tăng thời gian trốn. Nếu người tìm thường thua, xem đường đi và góc khuất trước khi thêm gợi ý.
- Nếu phần lớn người thắng chỉ đứng sau đồ vật, mở thêm góc quan sát và làm nổi bật điểm qua mắt ở màn kết quả. So sánh từng thay đổi trên cùng bản đồ, đổi vai giữa hai lượt.
- **Quyết định sau mốc 1** — Chỉ đầu tư đồng bộ nhiều máy khi người chơi có thể tự tô, đối thủ thực sự bỏ sót người ở nơi nhìn thấy và màn bật mí giải thích được khoảnh khắc đó.
