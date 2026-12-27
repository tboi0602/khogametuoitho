<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Quy tắc tổ chức mã nguồn

- Bắt buộc đọc [quy ước tổ chức file](docs/architecture.md#tổ-chức-file-theo-trách-nhiệm) trước khi thêm hoặc mở rộng tính năng. Game mới tuân theo [hướng dẫn thêm game](docs/add-game.md), gồm bước [đăng ký kết nối online](docs/add-game.md#đăng-ký-kết-nối-online).
- Phân thư mục theo tính năng và trách nhiệm. Không dồn logic, UI, hình vẽ nhân vật, vũ khí và hiệu ứng vào một file lớn.
- Hình vẽ bằng Canvas/SVG cũng là mã nguồn cần quản lý: mỗi loại nhân vật có thư mục riêng trong `client/rendering/characters/`; tách thân, trang bị, avatar khi có trách nhiệm riêng. Không viết thêm nhân vật trực tiếp trong renderer tổng.
- Renderer tổng chỉ điều phối camera, các lớp vẽ và thứ tự vẽ. Luật/va chạm thuộc `logic/`; vẽ không được thay đổi state gameplay.
- Ưu tiên module hiện có trước khi tạo mới. Chỉ đưa vào `core/` hoặc `components/` chung khi thực sự độc lập với game; không tạo `utils.ts`/`helpers.ts` để gom các chức năng không liên quan.
- Khi chỉnh file cũ chứa nhiều trách nhiệm, tách phần liên quan đến yêu cầu thành module phù hợp, giữ nguyên hành vi và kiểm tra import/call site. Không tự refactor phần không liên quan.
- Dự đoán, nội suy và nhịp gửi thao tác online dùng chung ở `src/core/netcode/` (xem [cơ chế mạng dùng chung](docs/architecture.md#cơ-chế-mạng-dùng-chung-srccorenetcode)). Không viết lại trong từng game.
- Thông báo mất mạng và chủ phòng P2P đang bận do màn phòng lo cho mọi game (`src/core/network/host-presence.ts`). Không viết lại trong từng game.
- Tên file phải diễn tả nhiệm vụ; test đặt cạnh module. Không tạo thư mục rỗng hay file trung gian chỉ để đạt một số dòng tùy ý.
- Khi đổi cấu trúc, cập nhật tài liệu và đường dẫn liên quan. Phân biệt rõ cấu trúc mục tiêu với các file hiện tại chưa được chuyển.

## Quy tắc giao diện

- Với danh sách lựa chọn trong game và sảnh, dùng component tùy biến có sẵn của dự án hoặc của game. Nếu chưa có, thiết kế theo giao diện hiện tại. Không dùng menu mặc định của trình duyệt hay hệ điều hành như `<select>` và `<option>`. Kiểm tra thao tác chuột, bàn phím, trạng thái chỉ đọc và hiển thị sát mép màn hình.
