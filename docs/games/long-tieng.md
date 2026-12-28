# Lồng Tiếng

Cả nhóm lồng tiếng một đoạn video do chủ phòng tải lên, rồi xem và tải bản ghép. Lấy cảm hứng từ chế độ Nhân vật của Dub Together: có bước chuẩn bị clip riêng trước khi chơi.

## Luồng chơi

1. **Chuẩn bị clip** (`pack`, chỉ chủ phòng thao tác): chọn video dưới 2 phút. Video lớn hơn 720p, nặng hơn 95 MB hoặc không phải MP4/WebM được ghi lại trên trình duyệt về 720p (`client/media/render-clip.ts`). Video tải lên R2 qua Worker. Trình duyệt tách tiếng thành WAV 16 kHz mono, Worker nhận diện bằng Whisper, `logic/transcript.ts` cắt thành câu, rồi dịch vietsub bằng m2m100 nếu clip không phải tiếng Việt. Chủ phòng sửa giờ, lời gốc, vietsub, vai, thêm hoặc xoá câu. Khách xem kịch bản cập nhật theo thời gian thực.
2. **Chia vai** (`logic/assign.ts`): máy chia ngẫu nhiên, không ai chọn. Vai có lời nào cũng phải có người nhận, không giữ giọng gốc. Nhiều vai hơn người thì có người nhận hai vai. Ít vai hơn người thì câu của một vai được chia lần lượt cho những người cùng vai.
3. **Thu giọng** (`record`): video chạy trước 2 giây có tiếng gốc, đến câu thì tắt tiếng gốc và thu micro. Người chơi nghe thử, thu lại và gửi. Mỗi câu chỉ người được chia mới gửi được. Người rời phòng giữa chừng: chủ phòng bấm "Chia lại phần của …" để chuyển các câu chưa thu sang người khác.
4. **Thành phẩm** (`result`): mỗi máy tải các câu đã thu, phát video với tiếng gốc tắt trong từng câu (`client/media/dub-mixer.ts`). Bấm "Tải video về" để máy tự ghép (có hoặc không kèm vietsub) bằng MediaRecorder, mất khoảng bằng độ dài clip. Không có bình chọn.

Phòng chạy P2P với máy chủ phòng (`src/games/connections.ts`). File không đi qua kênh P2P: trạng thái chỉ chứa tên file.

## Chạy thử với Next.js

Khi chạy `pnpm dev`, tất cả người chơi cần mở cùng một máy chủ dev để dùng chung clip và bản thu. Next.js chỉ đăng ký `src/app/api/dub/[...path]/route.mts` trong môi trường này. Đường dẫn POST có dấu `/` cuối để trình duyệt gửi tệp một lần. Máy chủ dùng cùng bộ xử lý `dubFiles` với Worker và lưu tạm trong `.next/dev/cache/long-tieng`. Tệp hết hạn sau 24 giờ. Máy chủ dọn tệp hết hạn khi đọc và kiểm tra thư mục vào lần tải lên đầu tiên mỗi giờ.

Máy chủ dev không có Workers AI. Khi phản hồi tải video trả về `aiAvailable: false`, trình soạn thảo bỏ qua bước tách và gửi âm thanh. Chủ phòng dừng video rồi bấm **Thêm câu** để nhập lời. Bản xuất tĩnh vẫn dùng Cloudflare Worker, R2 và Workers AI theo cấu hình triển khai.

## Lưu trữ và nhận diện trên Cloudflare

`cloudflare/dub-storage.ts` xử lý `/api/dub/*`:

| Đường dẫn | Việc |
| --- | --- |
| `POST /api/dub/video` | Nhận video MP4/WebM tối đa 95 MB, đặt tên ngẫu nhiên `dub/<giờ UTC>/<24 ký tự>/video.<đuôi>`. |
| `POST /api/dub/take?video=…&line=…&v=…` | Nhận câu thu tối đa 4 MB, lưu cạnh video của phòng. |
| `GET /api/dub/file/<tên>` | Trả file, hỗ trợ `Range` để tua video. |
| `POST /api/dub/transcribe` | WAV tối đa 6 MB → `@cf/openai/whisper-large-v3-turbo`. |
| `POST /api/dub/translate` | Tối đa 20 câu mỗi lần → `@cf/meta/m2m100-1.2b`, sang tiếng Việt. |

Các đường POST chỉ nhận khi game đã được bật ở `/setting`. Cron mỗi giờ (`triggers` trong `wrangler.jsonc`) xoá file tải lên quá 24 giờ.

Cần chuẩn bị trên tài khoản Cloudflare trước lần deploy đầu tiên có game này:

1. Bật R2 trong dashboard và tạo bucket `khogametuoitho-long-tieng`.
2. Token `CLOUDFLARE_API_TOKEN` của GitHub Actions cần thêm quyền sửa R2 (Workers R2 Storage: Edit) và Workers AI.
3. Gói miễn phí: R2 10 GB lưu trữ mỗi tháng, Workers AI 10.000 neuron mỗi ngày (khoảng 200 phút nghe Whisper), dùng chung cho cả tài khoản.

Nếu thiếu bucket hoặc AI binding, Worker trả lỗi rõ ràng và chủ phòng vẫn thêm câu bằng tay được khi chỉ thiếu nhận diện.

## Giới hạn hiện tại

- Máy chưa tách giọng nói khỏi nhạc nền: trong mỗi câu lồng, toàn bộ tiếng gốc (kể cả nhạc) tắt.
- Máy chưa tự nhận ra ai nói câu nào, chủ phòng đặt vai bằng tay.
- Ghép video chạy theo thời gian thực trên trình duyệt; tab cần mở trong lúc ghép. Safari ghép ra MP4, Chrome/Edge mới ra MP4 hoặc WebM tùy bản.
- Chưa chặn lạm dụng ngoài giới hạn kích thước và tên file ngẫu nhiên.
