# TURN cho Tank Maze

## Nhà cung cấp

Metered Open Relay công bố 20 GB miễn phí/tháng tại https://www.metered.ca/tools/openrelay/. Dashboard thực tế của workspace ngày 2026-12-05 yêu cầu lưu thẻ cho gói 20 GB; gói Free Trial · Global có 500 MB/tháng, không cần thẻ và dừng tại hạn mức, không thu phí. Workspace này đã chọn gói 500 MB để kiểm thử. Không dùng số 50 GB ở màn hình Overview trước khi chọn plan để suy ra quota thực tế. Không bật nâng cấp trả phí nếu chưa được chủ dự án đồng ý.

## Thiết lập

1. Tạo tài khoản miễn phí tại https://dashboard.metered.ca/ và mở TURN Server / Open Relay.
2. Lấy tên app từ hostname `ten-app.metered.live` và API key dành cho endpoint lấy TURN credentials (Get credential → Show API Key). Đây là key chỉ truy cập credential đó, không phải Secret key toàn tài khoản ở Developers. Tạo TURN credentials trong dashboard nếu chưa có; credentials mới có thể cần tới hai phút để lan truyền.
3. Local: sao chép `.env.example` thành `.env.local`, điền `METERED_APP_NAME=ten-app` và `METERED_TURN_API_KEY=...`, rồi khởi động lại `pnpm dev`. Không đưa key vào chat, Git hoặc biến `NEXT_PUBLIC_*`.
4. Production: chủ dự án Vercel thêm hai biến trên ở Settings → Environment Variables cho Production (và Preview nếu cần), rồi deploy lại. Framework Preset phải là Next.js; bỏ Output Directory override `out` nếu trước đây đã đặt.
5. Truy cập `/api/ice-servers/`: HTTP 200 có mảng `iceServers` chứa `turn:`/`turns:` và username/credential; 503 nghĩa là chưa cấu hình, 502 nghĩa là provider lỗi hoặc trả cấu hình không hợp lệ. Response và browser không chứa API key quản trị; TURN credentials do WebRTC sử dụng vẫn hiện trong browser theo thiết kế.

## Kiểm tra thật

1. Trên máy host mở `/play/?game=tank-maze&mode=create&relay=1`, tạo phòng, giữ tab mở.
2. Trên máy guest mở `/play/?game=tank-maze&room=MA_PHONG&relay=1`, nhập tên rồi vào phòng. Thêm `relay=1` thủ công trên cả hai máy; link mời thông thường không ép relay.
3. Cả hai bấm sẵn sàng, bắt đầu trận; xác nhận input guest tới host và state/điểm tới guest. `relay=1` đặt `iceTransportPolicy: "relay"`, do đó một data channel kết nối thành công không thể là kết nối P2P trực tiếp.
4. Lặp lại với hai thiết bị khác mạng (ví dụ Wi-Fi và 4G/5G), sau đó thử URL bình thường không có `relay=1` để kiểm tra tự chọn direct/relay.
5. Theo dõi usage trên Metered. Thử sai mã, phòng đầy, hủy kết nối và thử lại.

Chỉ test unit/build không chứng minh TURN đang hoạt động. Chỉ hai tab cùng máy ở chế độ mặc định cũng không chứng minh relay hoặc chơi khác mạng.

## Kết quả kiểm thử 2026-12-05

- Đã tạo credential nhãn `khogametuoitho`, region Global theo mặc định workspace; cấu hình local lưu trong `.env.local` được Git bỏ qua.
- API Metered và `/api/ice-servers/` của production local trả HTTP 200, có 5 ICE entries, gồm 4 TURN entries xác thực.
- Hai tab Brave truy cập bản production local ở cổng 3003, cả hai có `relay=1`: tạo phòng, join, ready hai chiều và nhận START thành công; HUD hai phía cùng chuyển từ 90 xuống 88 giây. Đây là kiểm thử ép relay, không cho direct fallback.
- Dashboard Credentials của Metered ghi nhận 42.2 KB data relayed sau thử nghiệm; đã đóng hai phiên test.
- Chưa kiểm chứng hai thiết bị vật lý khác mạng hoặc bản TURN trên Vercel. Không suy ra trạng thái gameplay/canvas từ việc data channel đã kết nối.

## Ranh giới hiện tại

Thay đổi này tập trung vào kết nối phòng. Lỗi canvas guest chưa vẽ liên tục, tràn chiều cao sân, reconnect và host migration là các hạng mục riêng; không xem một trận vào được phòng là toàn bộ gameplay đã đạt.
