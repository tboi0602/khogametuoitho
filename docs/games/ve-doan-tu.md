# Vẽ Đoán Từ (`ve-doan-tu`)

Game vẽ hình đoán chữ trực tuyến cho 2–10 người trên Kho Game Tuổi Thơ.

## Cấu trúc mã nguồn

- `src/games/ve-doan-tu/logic/`: luật thuần TypeScript (`rules.ts`, `phases.ts`, `scoring.ts`, `guess.ts`, `hints.ts`, `canvas-ops.ts`, `op-log.ts`, `settings.ts`, `words/pool.ts`).
- `src/games/ve-doan-tu/client/drawing/`: bảng trắng 2 lớp 1024×768 (`Whiteboard.tsx`), thanh công cụ 8 dụng cụ + 24 màu (`Toolbar.tsx`), bộ dựng nét + flood fill + phun sơn (`render/`).
- `src/games/ve-doan-tu/client/components/`: `PlayerSidebar.tsx`, `TopBar.tsx`, `GuessPanel.tsx`, `Overlays.tsx`, `WordBankPanel.tsx`.
- `src/games/ve-doan-tu/client/words/`: tải manifest gói từ và lưu lịch sử từ đã chơi (`kgt:ve-doan-tu:used:v1`).
- `public/games/ve-doan-tu/words/`: `manifest.json` (`no-cache`) và các gói từ có hash (`immutable`).

## Công thức tính điểm (`logic/scoring.ts`)

- **Người đoán**: `100 + Math.round(300 * timeLeftMs / totalMs) + ORDER_BONUS[rank0]` (`[50, 30, 15]` cho 3 người đoán đúng đầu tiên).
- **Người vẽ**: trung bình điểm người đoán chia trên tổng số người đoán hợp lệ trong lượt, cộng `+50` nếu mọi người đều đoán trúng; `0` nếu không ai đoán trúng hoặc người vẽ rời phòng.

## Cách thêm gói từ mới (tự động cập nhật không cần sửa code)

1. Tạo file JSON mới trong `public/games/ve-doan-tu/words/<pack>.<hash>.json` theo định dạng `{ "pack": "...", "words": [{ "t": "...", "c": "<category-id>", "l": 1 | 2, "a": [...] }] }`.
2. Thêm mục tương ứng vào `public/games/ve-doan-tu/words/manifest.json`.
3. Chạy kiểm tra: `node scripts/check-ve-doan-tu-words.mjs`.
