# Vẽ Đoán Từ (`ve-doan-tu`)

Game vẽ hình đoán chữ trực tuyến cho 2–10 người trên Kho game lỏ.

Máy chủ bắt đầu trận ngay khi người đầu tiên kết nối sau khi chủ phòng bấm chơi. Người vào chậm nhận trạng thái hiện tại. Trong lượt vẽ đầu tiên, người kết nối trước vẽ trước, các ghế còn lại vẫn được giữ trong thứ tự của vòng.

## Kho từ

29 chủ đề xoay quanh những cảnh quen thuộc như Giờ ra chơi, Ăn vặt cổng trường và Cúp điện rồi! Mức dễ chỉ lấy mục có `l: 1`. Mỗi đáp án có thể nhận nhiều cách gọi, ví dụ “dưa leo” và “dưa chuột”. Game bỏ dấu khi so khớp.

- `logic/words/category-labels.json` lưu mã và tên chủ đề dùng chung cho sảnh và công cụ kiểm tra. Từ riêng của chủ phòng có nhãn riêng.
- `public/games/ve-doan-tu/words/manifest.json` liệt kê các gói cho trình duyệt. Khi thay gói, cập nhật tên tệp theo nội dung và đổi cả import trong `cloudflare/group-match.ts` để phòng online dùng cùng dữ liệu.
- Chạy `node scripts/check-ve-doan-tu-words.mjs` để kiểm tra số lượng, độ khó và đáp án trùng sau khi bỏ dấu, kể cả cách gọi khác.

## Cấu trúc mã nguồn

- `src/games/ve-doan-tu/logic/`: luật thuần TypeScript (`rules.ts`, `phases.ts`, `scoring.ts`, `guess.ts`, `hints.ts`, `canvas-ops.ts`, `op-log.ts`, `settings.ts`, `words/pool.ts`).
- `src/games/ve-doan-tu/client/drawing/`: bảng trắng 2 lớp 1024×768 (Vẽ nối tiếp dùng 1024×384), hộp bút 8 dụng cụ + 24 màu (`toolbar/Toolbar.tsx`), bộ dựng nét, đổ màu, phun sơn và ghép tranh (`render/`).
- `client/audio/` phát nhạc nền và hiệu ứng từ `public/games/ve-doan-tu/audio/`. Nút loa lưu hai mức âm lượng theo trình duyệt. Đồng hồ phát tiếng tích trong 5 giây cuối mỗi lượt.
- `client/gallery/` cho chọn ván, tải ảnh, xóa một tranh hoặc xóa tranh của mọi ván sau khi xác nhận. Với người đăng nhập, thao tác xóa áp dụng cho cả tài khoản và trình duyệt hiện tại.
- `client/lobby/PlayerCard.tsx` đánh dấu người mất kết nối kể cả khi phòng đang giữ ghế (`away`). Chỉ chủ phòng được mời người khác ra khi đang ở sảnh chờ. `src/core/room/lobby-kick.ts` giải phóng ghế, hủy quyền tự nối lại và thông báo cho các thành viên. Người bị mời ra vẫn có thể nhập mã phòng để vào lại.
- `src/games/ve-doan-tu/client/components/`: danh sách người chơi, khung đoán, các bảng chọn từ/kết quả của chế độ cổ điển.
- `src/games/ve-doan-tu/client/theme/`: `Desk.tsx` là nền thảm cắt bọc mọi màn hình; `theme.module.css` đặt lại token màu, chữ và nút riêng của game.
- `src/games/ve-doan-tu/client/lobby/`: màn tạo/vào phòng (`EntryScreen.tsx`), sảnh (`LobbyScreen.tsx`), chọn chế độ và kho từ (`WordSettings.tsx`).
- `src/games/ve-doan-tu/client/match/`: thanh trên cùng và khung bàn vẽ dùng chung cho mọi chế độ.
- `src/games/ve-doan-tu/client/words/`: tải manifest gói từ và lưu lịch sử từ đã chơi (`kgt:ve-doan-tu:used:v1`).
- `public/games/ve-doan-tu/words/`: `manifest.json` (`no-cache`) và các gói từ có hash (`immutable`).

## Giao diện riêng từ lúc tạo phòng

`index.ts` khai báo `Entry` và `Preparation`, còn `catalog.ts` đặt `ownScreens: true`, nên game không dùng trang tạo phòng và sảnh chung. Chủ phòng bắt đầu ngay từ sảnh, không có bước "Vô game" trung gian; toàn màn hình chỉ bật khi ván bắt đầu.

Bảng vẽ lấy hết chiều cao còn lại của màn hình (`--chrome` trong `drawing/board.module.css` là phần dành cho thanh trên, dải màu và lề). Trên màn hình từ 900px trở xuống, cụm micro chung dời xuống góc dưới qua biến `--voice-top`/`--voice-shift` để không che hộp bút.

## Ba chế độ

`rulesConfig.mode` chọn chế độ; `client/GameModes.tsx` mở màn chơi tương ứng. Ba chế độ dùng chung phòng, kho từ, bảng vẽ và kho tranh.

### Lưu màn trình chiếu

- Tam sao thất bản và Vẽ nối tiếp cho lưu video hoặc GIF sau khi hiện hết một chuỗi, ở album cuối ván hoặc khi mở lại nhóm tranh trong kho. Album hỗ trợ chọn một người hoặc tất cả. Kho tranh dùng các tranh còn lưu, nên chuỗi có thể thiếu bước đã xóa.
- `client/export/ShowExport.tsx` quản lý tiến trình và hủy xuất. Video dùng MediaRecorder (MP4 hoặc WebM tùy trình duyệt), GIF dùng `gifenc` tải khi cần. Hai định dạng dùng chung thời lượng 2 giây cho chữ, 3 giây cho tranh. Tệp được tạo tại trình duyệt, không kèm âm thanh.

- `classic` (vẽ đoán từ): luật trong `logic/rules.ts`. Chủ phòng chọn 2, 3, 5 vòng hoặc nhập 1–10. Hết vòng, chủ phòng có thể chơi ván mới hoặc quay lại sảnh. Người đoán thấy mỗi từ là một nhóm gạch riêng, mỗi gạch một chữ cái. Từ khoảng nửa lượt vẽ, máy chủ mở dần từng chữ cho cả phòng, tối đa 3 chữ và không quá một phần ba số chữ của đáp án. Khoảng trắng không tính vào độ dài. Mỗi lần có người đoán đúng, đồng hồ vẽ bớt 10 giây; khi đã có người đoán đúng và chỉ còn một người chưa đoán, đồng hồ còn tối đa 30 giây. Danh sách người chơi nằm bên trái, khung đoán bên phải. Khung đoán được dọn khi sang lượt mới. Câu đoán gần đúng và dòng "Gần đúng rồi!" chỉ người đoán thấy. Ở cả ba chế độ, mỗi người chơi hiện bằng một con vật theo chữ cái đầu của tên (`client/avatars/`: `animals.ts` chọn con vật, `AnimalAvatar.tsx` vẽ), viền theo màu ghế.
- `relay` (tam sao thất bản): luật trong `logic/relay/`, cần ít nhất 3 người (`roomMinimum` trong `index.ts`). Một ván là một vòng chuyền, không dùng `rounds`.
- `stitch` (vẽ nối tiếp): cùng bộ máy `logic/relay/`, từ 2 người. `parts` (2–8, mặc định 4) là số phần của mỗi tranh.

### Vẽ nối tiếp

- Bước 0 ai cũng ra một từ khoá. Người ra từ vẽ phần 1, rồi mỗi bước chuyển cho người ngồi kế. Mỗi người chỉ vẽ một lần trên một bức, nên số phần không vượt quá số người. Ai cũng thấy từ khoá.
- Người sau thấy 96 px cuối của phần trước (1/4 chiều cao) ở đầu bảng mình và vẽ tiếp từ đó. Có thể vẽ đè lên dải này để nối cho khớp, nhưng tẩy và "Xoá hết" không xoá được nó. Tranh mới lưu `partHeight` để khi xem và xuất ảnh, tranh cũ vẫn dùng chiều cao 768 px mỗi phần.
- `drawing/render/stitch.ts` vẽ lại lần lượt từng phần với đúng dải nối mà người vẽ đã thấy, mỗi phần chồng lên phần trước 1/4 bảng. Vì đổ màu có thể loang từ dải nối, `partsAbove` gửi thêm các phần trước đó khi phần liền trên có đổ màu.
- Cuối ván tranh hiện dần từng phần, rồi vào album để lưu ảnh ghép, video hoặc GIF. Kho tranh giữ mỗi tranh ghép thành một mục (`parts`).

### Tam sao thất bản

- `rotation.ts` (`planFor` quyết định số bước, việc cần làm và ai giữ cuốn nào): ở bước `k`, mỗi người giữ cuốn của người ngồi trước mình `k` ghế. Bước 0 ra từ, bước lẻ vẽ, bước chẵn đoán, tổng số bước bằng số người. Vì vậy không ai nhận lại từ của mình và mỗi cuốn qua tay mỗi người đúng một lần. Số người chẵn thì cuốn kết thúc bằng một bức tranh.
- `phases.ts`: đồng hồ, chuyển bước, màn chiếu lại. Hết giờ thì nộp phần đang làm. Chuyển bước ngay khi tất cả người đang kết nối đã nộp bài.
- `delivery.ts` và `client/relay/relay-sync.ts`: mỗi snapshot chỉ chở tối đa khoảng 24 KB nét vẽ còn thiếu; client xác nhận số nét đã có. Nét của người vẽ được gửi lại đến khi máy giữ luật xác nhận. Mỗi tranh tối đa 200 KB.
- Màn tổng kết chiếu lần lượt từng cuốn, đồng bộ cho cả phòng. Có đồng hồ đếm ngược tới phần kế, người kế hoặc album (dùng chung với vẽ nối tiếp). Chủ phòng có thể bấm để đi nhanh hơn.
- Album vẫn cho lưu ảnh PNG (mỗi cuốn một cột) và GIF khi trình duyệt không hỗ trợ quay video.

## Kho tranh trên trình duyệt

`client/gallery/` lưu nét vẽ vào IndexedDB `kgt-ve-doan-tu` ngay khi lộ đáp án, xem lại theo ván và theo vòng bằng nút "Tranh đã vẽ" ở sảnh và trong trận. Toàn bộ bị xoá khi đã quá 3 ngày kể từ bức tranh mới nhất; việc này chạy ở lần mở game kế tiếp vì trang đang đóng không thể tự xoá. Kho giữ tối đa 300 tranh, bỏ tranh cũ nhất trước.

## Công thức tính điểm (`logic/scoring.ts`)

- **Người đoán**: `100 + Math.round(300 * timeLeftMs / totalMs) + ORDER_BONUS[rank0]` (`[50, 30, 15]` cho 3 người đoán đúng đầu tiên).
- **Người vẽ**: trung bình điểm người đoán chia trên tổng số người đoán hợp lệ trong lượt, cộng `+50` nếu mọi người đều đoán trúng; `0` nếu không ai đoán trúng hoặc người vẽ rời phòng.

## Cách thêm gói từ mới (tự động cập nhật không cần sửa code)

1. Tạo file JSON mới trong `public/games/ve-doan-tu/words/<pack>.<hash>.json` theo định dạng `{ "pack": "...", "words": [{ "t": "...", "c": "<category-id>", "l": 1 | 2, "a": [...] }] }`.
2. Thêm mục tương ứng vào `public/games/ve-doan-tu/words/manifest.json`.
3. Chạy kiểm tra: `node scripts/check-ve-doan-tu-words.mjs`.
