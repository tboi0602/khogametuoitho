# Vẽ Đoán Từ (`ve-doan-tu`)

Game vẽ hình đoán chữ trực tuyến cho 2–10 người trên Kho game lỏ.

## Cấu trúc mã nguồn

- `src/games/ve-doan-tu/logic/`: luật thuần TypeScript (`rules.ts`, `phases.ts`, `scoring.ts`, `guess.ts`, `hints.ts`, `canvas-ops.ts`, `op-log.ts`, `settings.ts`, `words/pool.ts`).
- `src/games/ve-doan-tu/client/drawing/`: bảng trắng 2 lớp 1024×768 (`Whiteboard.tsx`), thanh công cụ 8 dụng cụ + 24 màu (`Toolbar.tsx`), bộ dựng nét + flood fill + phun sơn (`render/`).
- `src/games/ve-doan-tu/client/components/`: `PlayerSidebar.tsx`, `TopBar.tsx`, `GuessPanel.tsx`, `Overlays.tsx`, `WordBankPanel.tsx`.
- `src/games/ve-doan-tu/client/words/`: tải manifest gói từ và lưu lịch sử từ đã chơi (`kgt:ve-doan-tu:used:v1`).
- `public/games/ve-doan-tu/words/`: `manifest.json` (`no-cache`) và các gói từ có hash (`immutable`).

## Hai chế độ

`rulesConfig.mode` chọn chế độ; `client/GameModes.tsx` mở màn chơi tương ứng. Hai chế độ dùng chung phòng, kho từ, bảng vẽ và kho tranh.

- `classic` (vẽ đoán từ): luật trong `logic/rules.ts`. Chủ phòng chọn 2, 3, 5 vòng hoặc nhập 1–10. Hết vòng, chủ phòng có thể chơi ván mới hoặc quay lại sảnh.
- `relay` (tam sao thất bản): luật trong `logic/relay/`, cần ít nhất 3 người (`roomMinimum` trong `index.ts`). Một ván là một vòng chuyền, không dùng `rounds`.

### Tam sao thất bản

- `rotation.ts`: ở bước `k`, mỗi người giữ cuốn của người ngồi trước mình `k` ghế. Bước 0 ra từ, bước lẻ vẽ, bước chẵn đoán, tổng số bước bằng số người. Vì vậy không ai nhận lại từ của mình và mỗi cuốn qua tay mỗi người đúng một lần. Số người chẵn thì cuốn kết thúc bằng một bức tranh.
- `phases.ts`: đồng hồ, chuyển bước, màn chiếu lại. Hết giờ thì nộp phần đang làm. Người mất kết nối được chờ 8 giây trước khi bỏ qua.
- `delivery.ts` và `client/relay/relay-sync.ts`: mỗi snapshot chỉ chở tối đa khoảng 24 KB nét vẽ còn thiếu; client xác nhận số nét đã có. Nét của người vẽ được gửi lại đến khi máy giữ luật xác nhận. Mỗi tranh tối đa 200 KB.
- Màn tổng kết chiếu lần lượt từng cuốn, đồng bộ cho cả phòng. Chủ phòng có thể bấm để đi nhanh hơn.
- `client/export/`: ảnh PNG (mỗi cuốn một cột) và video MP4 hoặc WebM tùy trình duyệt. Video quay theo thời gian thực bằng `MediaRecorder`; trình duyệt không hỗ trợ thì chỉ hiện nút lưu ảnh.

## Kho tranh trên trình duyệt

`client/gallery/` lưu nét vẽ vào IndexedDB `kgt-ve-doan-tu` ngay khi lộ đáp án, xem lại theo ván và theo vòng bằng nút "Tranh đã vẽ" ở sảnh và trong trận. Toàn bộ bị xoá khi đã quá 3 ngày kể từ bức tranh mới nhất; việc này chạy ở lần mở game kế tiếp vì trang đang đóng không thể tự xoá. Kho giữ tối đa 300 tranh, bỏ tranh cũ nhất trước.

## Công thức tính điểm (`logic/scoring.ts`)

- **Người đoán**: `100 + Math.round(300 * timeLeftMs / totalMs) + ORDER_BONUS[rank0]` (`[50, 30, 15]` cho 3 người đoán đúng đầu tiên).
- **Người vẽ**: trung bình điểm người đoán chia trên tổng số người đoán hợp lệ trong lượt, cộng `+50` nếu mọi người đều đoán trúng; `0` nếu không ai đoán trúng hoặc người vẽ rời phòng.

## Cách thêm gói từ mới (tự động cập nhật không cần sửa code)

1. Tạo file JSON mới trong `public/games/ve-doan-tu/words/<pack>.<hash>.json` theo định dạng `{ "pack": "...", "words": [{ "t": "...", "c": "<category-id>", "l": 1 | 2, "a": [...] }] }`.
2. Thêm mục tương ứng vào `public/games/ve-doan-tu/words/manifest.json`.
3. Chạy kiểm tra: `node scripts/check-ve-doan-tu-words.mjs`.
