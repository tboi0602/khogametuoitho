# Lồng Tiếng

Cả nhóm lồng tiếng một đoạn video do chủ phòng tải lên, rồi xem và tải bản ghép. Lấy cảm hứng từ chế độ Nhân vật của Dub Together: có bước chuẩn bị clip riêng trước khi chơi.

## Luồng chơi

1. **Chuẩn bị clip** (`pack`, chỉ chủ phòng thao tác): chọn video dưới 2 phút. Video lớn hơn 720p, nặng hơn 95 MB hoặc không phải MP4/WebM được ghi lại trên trình duyệt về 720p (`client/media/render-clip.ts`). Video tải lên R2 qua Worker. Trình duyệt tách tiếng thành WAV 16 kHz mono, Worker nhận diện bằng Whisper, `logic/transcript.ts` cắt thành câu, rồi dịch vietsub bằng m2m100 nếu clip không phải tiếng Việt. Chủ phòng sửa giờ, lời gốc, vietsub, vai, thêm hoặc xoá câu. Khách xem kịch bản cập nhật theo thời gian thực. Có thể kéo thả file vào khung thay cho nút chọn. Trình duyệt nào thoát toàn màn hình khi mở hộp chọn file thì trang tự xin vào lại khi hộp đóng, hoặc hiện nút "Về lại toàn màn hình" nếu trình duyệt cần một lần bấm.
   Khi bật "Tách giọng gốc khỏi nhạc nền", máy chủ phòng chạy Demucs ngay trên trình duyệt một lần (`client/media/separate-music.ts`), tải nhạc nền (WAV 32 kHz stereo) lên cạnh video thành `music.wav`. Lỗi khi tách không chặn phòng: thiếu nhạc nền thì tiếng gốc tắt trong từng câu như cũ.
2. **Chia vai** (`logic/assign.ts`): máy chia ngẫu nhiên, không ai chọn. Vai có lời nào cũng phải có người nhận, không giữ giọng gốc. Nhiều vai hơn người thì có người nhận hai vai. Ít vai hơn người thì câu của một vai được chia lần lượt cho những người cùng vai.
3. **Thu giọng** (`record`): nút "Xem" phát đúng đoạn của câu với tiếng gốc rồi dừng, xem lại bao nhiêu lần cũng được. Nút "Thu" chạy video tắt hẳn tiếng từ 2 giây đếm ngược trước câu tới hết câu và thu micro. Người chơi nghe thử, thu lại và gửi. Mỗi câu chỉ người được chia mới gửi được. Người rời phòng giữa chừng: chủ phòng bấm "Chia lại phần của …" để chuyển các câu chưa thu sang người khác.
4. **Thành phẩm** (`result`): mỗi máy tải các câu đã thu. Có nhạc nền thì phát nhạc nền cùng giọng thu, tiếng gốc tắt suốt clip; chưa có thì tiếng gốc tắt trong từng câu (`client/media/dub-mixer.ts`). File tải về ghép theo cùng cách. Bấm "Tải video về" để máy tự ghép (có hoặc không kèm vietsub) bằng MediaRecorder, mất khoảng bằng độ dài clip. Không có bình chọn.

## Tạo video trước

Trang `/tao-video-long-tieng/` (nút "Tạo video trước" ở trang game) cho người đã đăng nhập chuẩn bị clip ngoài phòng: tải video, máy cắt lời và làm vietsub, sửa lời và vai, đặt tên rồi lưu. Khi tạo phòng, chủ phòng đã đăng nhập thấy danh sách "Hoặc dùng clip đã chuẩn bị" ngay dưới nút chọn video. Chọn clip thì phòng nhận một bản sao của video, nên giọng thu trong phòng vẫn tự xoá sau 24 giờ như clip tải lên thẳng.

Mỗi tài khoản lưu bao nhiêu clip cũng được. Clip tự xoá 2 ngày sau lần chơi cuối trong phòng (`PLAYED_KEEP_MS`), hoặc 30 ngày sau khi lưu nếu chưa ai chơi (`CLIP_KEEP_MS`), cả hai trong `cloudflare/dub-clips.ts`. Toàn bộ file Lồng Tiếng (video phòng, giọng thu và clip đã chuẩn bị) giữ dưới 9 GB (`STORAGE_CAP_BYTES` trong `cloudflare/dub-storage.ts`), dưới mức R2 miễn phí 10 GB mà mọi game dùng chung. Khi đầy, tải video, lưu clip và dùng clip trong phòng báo kho đã đầy cho tới khi file cũ tự xoá.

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
| `POST /api/dub/music?video=…` | Nhận nhạc nền đã tách (WAV tối đa 20 MB), lưu thành `music.wav` cạnh video. Clip chuẩn bị trước giữ và chép nhạc nền theo video. |
| `GET /api/dub/file/<tên>` | Trả file, hỗ trợ `Range` để tua video. |
| `POST /api/dub/transcribe` | WAV tối đa 6 MB → `@cf/openai/whisper-large-v3-turbo`. |
| `POST /api/dub/translate` | Tối đa 20 câu mỗi lần → `@cf/meta/m2m100-1.2b`, sang tiếng Việt. |
| `/api/account/dub/clips` | Clip chuẩn bị trước (`cloudflare/dub-clips.ts`): liệt kê, lưu, sửa, xoá, xem video và chép sang phòng. Cần cookie đăng nhập, nên nằm dưới `/api/account/`. Lưu ở `clips/<mã tài khoản>/`. |

Các đường POST chỉ nhận khi game đã được bật ở `/setting`. Cron mỗi giờ (`triggers` trong `wrangler.jsonc`) xoá file phòng tải lên quá 24 giờ và clip chuẩn bị trước đã quá hạn (2 ngày sau khi chơi, 30 ngày nếu chưa chơi).

Cần chuẩn bị trên tài khoản Cloudflare trước lần deploy đầu tiên có game này:

1. Bật R2 trong dashboard và tạo bucket `khogametuoitho-long-tieng`.
2. Token `CLOUDFLARE_API_TOKEN` của GitHub Actions cần thêm quyền sửa R2 (Workers R2 Storage: Edit) và Workers AI.
3. Gói miễn phí: R2 10 GB lưu trữ mỗi tháng, Workers AI 10.000 neuron mỗi ngày (khoảng 200 phút nghe Whisper), dùng chung cho cả tài khoản.

Nếu thiếu bucket hoặc AI binding, Worker trả lỗi rõ ràng và chủ phòng vẫn thêm câu bằng tay được khi chỉ thiếu nhận diện.

## Chạy trên máy

`pnpm dev` chỉ chạy Next.js, không có Worker, nên `/api/dub/video` trả 404. Cách đơn giản nhất:

1. Chép `.dev.vars.example` thành `.dev.vars`, giữ dòng `DUB_DEV_OPEN=1` để mở game mà không cần bật ở `/setting`.
2. Chạy `pnpm preview:cloudflare` (build rồi chạy `wrangler dev`) và mở http://localhost:8787/games/long-tieng/.

R2 chạy giả lập trong `.wrangler/`. Workers AI không chạy trên máy, nên bước nhận diện báo lỗi và chủ phòng thêm câu bằng tay.

Muốn giữ `pnpm dev` để sửa giao diện cho nhanh: chạy thêm `pnpm exec wrangler dev` ở cửa sổ khác. `next dev` chuyển `/api/dub/*` sang http://127.0.0.1:8787 (đổi bằng `DUB_WORKER_ORIGIN`). Trang Tạo video cần đăng nhập nên chỉ thử được trên cổng 8787.

## Giới hạn hiện tại

- Tách nhạc nền dùng `demucs-web` (HTDemucs) trên `onnxruntime-web`, chạy trong Web Worker (`client/media/demucs.worker.ts`) để phòng vẫn chạy trong lúc tách. Chỉ chạy bằng CPU: bản WebGPU của ONNX Runtime nặng gần 30 MB, quá giới hạn 25 MB mỗi file của Workers. Trang không bật cross-origin isolation nên tách một luồng, clip 2 phút có thể mất vài phút. Mô hình (khoảng 170 MB) tải từ Hugging Face lần đầu rồi giữ trong cache trình duyệt (`long-tieng-demucs-v1`).
- Máy chưa tự nhận ra ai nói câu nào, chủ phòng đặt vai bằng tay.
- Ghép video chạy theo thời gian thực trên trình duyệt; tab cần mở trong lúc ghép. Safari ghép ra MP4, Chrome/Edge mới ra MP4 hoặc WebM tùy bản.
- Chưa chặn lạm dụng ngoài giới hạn kích thước và tên file ngẫu nhiên.
