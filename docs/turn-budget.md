# TURN: cảnh báo 800 GB và dừng cấp mới 900 GB

Áp dụng cho `khogametuoitho.vinh-vo28022005.workers.dev`. Không nâng cấp Workers, không thêm dịch vụ trả phí.

- API `/api/ice-servers/` đọc tổng `egressBytes` của **tất cả TURN keys trong account**, từ đầu tháng UTC tới hôm nay. GB thập phân: 1 GB = 1.000.000.000 byte. Không tính ingress.
- Từ **900 GB**, trả HTTP 503 `TURN_BUDGET_EXCEEDED`, không gọi API sinh credentials. Nếu thiếu token, Analytics lỗi/timeout hoặc trả dữ liệu không hợp lệ: HTTP 503 `TURN_BUDGET_UNAVAILABLE`, cũng không sinh credentials.
- Cache thành công tối đa **60 giây** theo từng Worker isolate. Không dùng dữ liệu cũ khi lần kiểm tra tiếp theo bị lỗi. Đổi tháng UTC sẽ kiểm tra lại ngay; không giữ mức sử dụng tháng cũ.
- Credentials mới có TTL **1800 giây**, giảm từ 86400 giây. Game chưa tự refresh credentials cho phiên kéo dài quá TTL.
- GitHub Actions `TURN budget monitor` chạy mỗi **15 phút** (phút 7/22/37/52), đọc số liệu độc lập. Từ **800 GB**, tạo issue cảnh báo và assign **VQ-Vinh** để nhận GitHub notification. Email phụ thuộc cài đặt thông báo của người nhận. Từ 900 GB hoặc khi monitor lỗi có issue riêng. Không lặp lại cùng loại cảnh báo trong cùng tháng, kể cả issue đã đóng.
- Chạy thủ công workflow với `test_alert=true` để kiểm thử gửi thông báo, **không** giả lập dung lượng hoặc thay ngưỡng production. Các ngưỡng và lỗi đã có kiểm thử tự động với mạng giả lập.

## Secrets và deploy

`TURN_ANALYTICS_API_TOKEN`: chỉ quyền **Account Analytics: Read** cho account của game; hết hạn **06/03/2027**. Lưu tại GitHub repo Actions secrets. Workflow deploy kiểm tra Analytics thật trước khi thay production, sau đó truyền qua stdin vào Worker secret cùng tên; không ghi token vào file/log/assets. `CLOUDFLARE_ACCOUNT_ID` là biến công khai trong wrangler.jsonc và GitHub Actions variables.

TURN key vẫn dùng hai Worker secrets riêng `TURN_KEY_ID`, `TURN_KEY_API_TOKEN`. Token Analytics không có quyền tạo key hoặc sửa tài khoản. Khi gia hạn Analytics token, cập nhật repo secret rồi chạy deploy. Nếu để hết hạn, cấp TURN dừng theo cơ chế fail closed.

## Giới hạn cần biết

Đây **không phải hard cap hóa đơn của Cloudflare**. Analytics có độ trễ/lấy mẫu; cache cho phép chậm tối đa thêm 60 giây. Credentials đã cấp và kết nối đang hoạt động không bị thu hồi tức thời; TTL ngắn không bảo đảm ngắt ngay mọi allocation. Ngưỡng 900 GB chừa 100 GB đệm nhưng không bảo đảm phí bằng 0 khi lưu lượng tăng đột biến hoặc có lạm dụng.

Free allowance được dùng chung với SFU/WebSocket adapter. Monitor này chỉ đo TURN; cần bổ sung đo SFU trước khi dùng thêm SFU trên account. Không mở rộng SFU mà dựa vào monitor này để bảo đảm free allowance.

GitHub schedule có thể trễ, bị vô hiệu hóa hoặc thiếu quyền Issues: giám sát `TURN budget monitor` và bật thông báo Actions/Issues cho VQ-Vinh. Việc dừng cấp mới ở Worker không phụ thuộc schedule GitHub, nên vẫn hoạt động khi job monitor không chạy.

Nguồn: [TURN Analytics](https://developers.cloudflare.com/realtime/turn/analytics/), [Realtime pricing](https://developers.cloudflare.com/realtime/sfu/platform/pricing/), [TURN credentials](https://developers.cloudflare.com/realtime/turn/generate-credentials/).
