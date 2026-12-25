# Tài khoản và dữ liệu người chơi

Chơi không cần tài khoản. Đăng nhập để tên, biệt danh, ảnh đại diện, tiến độ, cài đặt và tranh đã vẽ đi theo người chơi.

## Lưu ở đâu

- Mỗi tên đăng nhập là một Durable Object `UserAccount` (SQLite), binding `ACCOUNTS`. Migration `accounts-v1` tự tạo khi deploy; không cần tạo D1, R2, secret hay dịch vụ email.
- Máy chủ không tự xoá dữ liệu. Ảnh đại diện và tranh đã lưu dùng chung 50 MB mỗi tài khoản. Mỗi bản vẽ tối đa 1,5 MB, ảnh đại diện tối đa 300 KB. Tiến độ và cài đặt được lưu riêng.
- Trình duyệt vẫn tự dọn tranh sau 3 ngày không chơi, nhưng khi đã đăng nhập chỉ dọn tranh đã tải lên xong.
- Xóa thủ công trong kho tranh dùng `DELETE /api/account/drawings/<id>` hoặc `DELETE /api/account/drawings` cho mọi ván. Lệnh xóa tất cả gồm cả tranh ngoài 300 mục tải về gần nhất. Máy chủ giữ nguyên ảnh đại diện và dữ liệu trò chơi khác.
- Đăng xuất dọn dữ liệu của tài khoản khỏi trình duyệt. Chất lượng đồ hoạ giữ theo máy.

## Bảo mật

- Mật khẩu: PBKDF2-SHA256, 100.000 vòng (mức tối đa của Workers), salt riêng.
- Phiên: cookie `HttpOnly`, `SameSite=Lax`, 90 ngày; máy chủ chỉ lưu băm của token.
- Không có email: mã khôi phục hiện một lần khi đăng ký, dùng một lần để đặt lại mật khẩu và đăng xuất mọi nơi.
- Giới hạn theo địa chỉ IP: 10 lần đăng ký và 40 lần đăng nhập mỗi 15 phút; 8 lần sai cho một tài khoản thì khoá 15 phút với địa chỉ đó.

## Quản trị

Có hai vai trò: quản trị (admin) và người chơi. Admin đăng nhập ở `/account/` bằng cặp tên và mật khẩu đặt trong hai secret của Worker, không cần đăng ký trước:

- `ADMINNAME`: tên đăng nhập.
- `PASSWORDADMIN`: mật khẩu.

Hai giá trị này đặt gì cũng được, không theo quy định độ dài hay ký tự của tài khoản thường. Tên không phân biệt hoa thường. Mật khẩu quá ngắn thì dễ bị đoán, dù đã giới hạn số lần thử.

Tên trong `ADMINNAME` không ai đăng ký hay khôi phục được, và chỉ vào được bằng `PASSWORDADMIN`. Đổi `PASSWORDADMIN` thì admin bị đăng xuất. Đăng nhập sai bị giới hạn như mọi tài khoản. Chỉ admin thấy nút cài đặt và đọc, đổi được dữ liệu của `/setting`; máy chủ kiểm tra ở mỗi yêu cầu. Thiếu một trong hai secret thì không ai vào được.

Đặt một trong hai nơi:

- GitHub: repo → Settings → Secrets and variables → Actions → New repository secret. Mỗi lần deploy, giá trị ở đây được chép sang Worker và ghi đè giá trị cũ. Xoá secret trên GitHub không xoá giá trị đã chép.
- Cloudflare: Workers & Pages → `khogametuoitho` → Settings → Variables and Secrets, loại **Secret** (loại biến thường sẽ bị deploy sau xoá); hoặc `pnpm exec wrangler secret put ADMINNAME` và `pnpm exec wrangler secret put PASSWORDADMIN`.

Chạy thử trên máy: ghi hai biến này vào `.dev.vars`. Không ghi giá trị thật vào repo.

## Chạy thử trên máy

`next dev` không có máy chủ tài khoản. Dùng `pnpm preview:cloudflare` (`wrangler dev`): dữ liệu nằm trong `.wrangler/`.

## Thêm dữ liệu cần đồng bộ

Thêm khoá `localStorage` vào `src/core/account/contracts.ts`.
