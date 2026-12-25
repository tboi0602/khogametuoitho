# Tài khoản và dữ liệu người chơi

Chơi không cần tài khoản. Đăng nhập để tên, biệt danh, ảnh đại diện, tiến độ, cài đặt và tranh đã vẽ đi theo người chơi.

## Lưu ở đâu

- Mỗi tên đăng nhập là một Durable Object `UserAccount` (SQLite), binding `ACCOUNTS`. Migration `accounts-v1` tự tạo khi deploy; không cần tạo D1, R2, secret hay dịch vụ email.
- Máy chủ không tự xoá dữ liệu. Hạn mức mỗi tài khoản: 50 MB; một bản vẽ tối đa 1,5 MB; ảnh đại diện tối đa 300 KB.
- Trình duyệt vẫn tự dọn tranh sau 3 ngày không chơi, nhưng khi đã đăng nhập chỉ dọn tranh đã tải lên xong.
- Đăng xuất dọn dữ liệu của tài khoản khỏi trình duyệt. Chất lượng đồ hoạ giữ theo máy.

## Bảo mật

- Mật khẩu: PBKDF2-SHA256, 100.000 vòng (mức tối đa của Workers), salt riêng.
- Phiên: cookie `HttpOnly`, `SameSite=Lax`, 90 ngày; máy chủ chỉ lưu băm của token.
- Không có email: mã khôi phục hiện một lần khi đăng ký, dùng một lần để đặt lại mật khẩu và đăng xuất mọi nơi.
- Giới hạn theo địa chỉ IP: 10 lần đăng ký và 40 lần đăng nhập mỗi 15 phút; 8 lần sai cho một tài khoản thì khoá 15 phút với địa chỉ đó.

## Quản trị

Có hai vai trò: quản trị (admin) và người chơi. Admin là các tài khoản có tên đăng nhập nằm trong secret `ADMIN_USERNAMES` của Worker (nhiều tên cách nhau bằng dấu phẩy). Chỉ admin thấy nút cài đặt và đọc, đổi được dữ liệu của `/setting`; máy chủ kiểm tra phiên đăng nhập ở mỗi yêu cầu. Chưa đặt secret thì không ai vào được.

Đăng ký tài khoản trước ở `/account/`, rồi mới thêm tên đó vào secret (nếu làm ngược, người khác có thể đăng ký mất tên). Đặt trong Cloudflare: Workers & Pages → `khogametuoitho` → Settings → Variables and Secrets, loại Secret; hoặc `pnpm exec wrangler secret put ADMIN_USERNAMES`. Deploy không xoá secret. Chạy thử trên máy: ghi `ADMIN_USERNAMES=ten_cua_ban` vào `.dev.vars`.

## Chạy thử trên máy

`next dev` không có máy chủ tài khoản. Dùng `pnpm preview:cloudflare` (`wrangler dev`): dữ liệu nằm trong `.wrangler/`.

## Thêm dữ liệu cần đồng bộ

Thêm khoá `localStorage` vào `src/core/account/contracts.ts`.
