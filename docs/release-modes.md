# Kiểm soát phát hành từng chế độ

Kho mới chưa có kết quả kiểm định. Worker mặc định khóa toàn bộ cấu hình chưa được mở rõ ràng. Đừng chuyển lưu lượng người chơi sang bản đầu tiên khi chưa chuẩn bị quyền quản trị và kế hoạch mở các chế độ đã đạt. Sau lần triển khai đầu, quyết định lưu trong Durable Object ReleaseRegistry độc lập với các lần build.

## Danh mục kiểm định ban đầu

| Game        | Chơi trên máy    | Online theo thiết kế   | Bằng chứng chơi thật |
| ----------- | ---------------- | ---------------------- | -------------------- |
| Caro        | local-2          | online-2               | Chưa có              |
| Naruto      | local-2          | online-2               | Chưa có              |
| Bắn xe tăng | local-2, local-3 | online-2 đến online-10 | Chưa có              |
| Tiến Lên    | Không hỗ trợ     | online-2 đến online-4  | Chưa có              |
| Vẽ Đoán Từ  | Không hỗ trợ     | online-2 đến online-10 | Chưa có              |
| Lồng Tiếng  | Không hỗ trợ     | online-2 đến online-8  | Chưa có              |

Mỗi khóa online-N cấp đúng N ghế. Ví dụ mở online-4 vẫn cho phép chờ đủ bốn người, không cho bắt đầu ở hai hoặc ba ghế nếu các mức này chưa mở. Kiểm thử mô phỏng chỉ hỗ trợ tìm lỗi.

## Vận hành

1. Dùng `npm run dev` để kiểm thử nội bộ với các chế độ khả dụng. Để kiểm tra khóa thật cục bộ, đặt RELEASE_ADMIN_TOKEN thử nghiệm riêng trong .dev.vars, dùng NEXT_PUBLIC_MATCH_TRANSPORT=mixed khi build và chạy `npm run preview:cloudflare`. Chỉ dùng bản Worker để kiểm tra phát hành.
2. Khi triển khai lần đầu, cấu hình secret RELEASE_ADMIN_TOKEN trên Worker bằng `pnpm exec wrangler secret put RELEASE_ADMIN_TOKEN`. Chọn chuỗi ngẫu nhiên dài, không đưa vào bundle hoặc lịch sử lệnh. CLI đọc biến môi trường cùng tên từ máy quản trị.
3. Chạy các lệnh dưới đây từ thư mục dự án, thay địa chỉ bằng Worker cần quản lý. Mẫu chỉ dành cho dữ liệu cục bộ.

```powershell
$origin = 'http://127.0.0.1:8787'
node scripts/release-mode.mjs $origin list
node scripts/release-mode.mjs $origin open caro local-2 build-test "Kiểm tra cục bộ"
node scripts/release-mode.mjs $origin lock caro local-2 build-test "Tái hiện lỗi"
```

CLI ghi quyết định mới nhất, phiên bản, bằng chứng hoặc lý do, thời điểm. Dùng mã commit và tham chiếu biên bản kiểm thử khi mở thật. Bản ghi không tự xác nhận nội dung bằng chứng. GET /api/releases chỉ công bố danh sách khóa được mở. GET và PUT /api/releases/admin yêu cầu quyền quản trị.

## Kiểm tra trước khi mở

- Ghi phiên bản, chế độ, số người, thiết bị, mạng, số trận hoàn thành và lỗi tìm thấy. Chơi đơn và chung máy cần ba ván mỗi cấu hình trên mỗi máy trong hai máy. Online hai người cần hai cặp độc lập, mỗi cặp ba ván, hai mạng và đổi chủ phòng. Online đông người cần ba trận đủ người thật trên ít nhất hai mạng. Thử thêm mất kết nối. Giữ khóa khi còn lỗi đứng hình, sai diễn biến, mất thao tác, khựng lặp lại hay không thể tái đấu.
- Mở hai tab, một tab trong trận, một tab chờ. Khóa chế độ. Kiểm tra link cũ, ô mã phòng, bắt đầu, hàng đợi, đấu lại và chế độ khác. Thử mở lại. Tab hoạt động cập nhật mỗi 15 giây và khi lấy lại tiêu điểm. Nếu mất kết nối với dịch vụ trạng thái, giao diện chặn trận mới và giữ trận đang chơi.
- WebRTC vẫn do máy tạo phòng điều phối. Quy tắc này áp dụng trên bản ứng dụng mới. Máy cũ, máy ngoại tuyến và bản đã sửa có thể bỏ qua. Server Naruto kiểm tra khi mở kết nối, không đóng socket đang chạy. Chưa có bảo đảm chống vượt khóa trên mọi máy trước khi server quản lý phiên trận. Kiểm định lại các luồng này khi triển khai nối lại.

Xem mã chung tại src/core/release, API tại cloudflare/releases.ts và điều khiển trang chi tiết tại src/components/ReleaseControls.tsx.
