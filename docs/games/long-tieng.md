# Lồng Tiếng

Cả nhóm lồng tiếng một đoạn video do chủ phòng tải lên, rồi xem và tải bản ghép. Lấy cảm hứng từ chế độ Nhân vật của Dub Together: có bước chuẩn bị clip riêng trước khi chơi.

## Luồng chơi

1. **Chuẩn bị clip** (`pack`, chỉ chủ phòng thao tác): chọn video dưới 5 phút (`MAX_CLIP_SECONDS`). Video MP4/WebM tới 1080p và dưới 95 MB được tải lên nguyên file (`sendsAsIs`), vì ghi lại tốn đúng bằng độ dài clip. Video lớn hơn 1080p, nặng hơn 95 MB hoặc không phải MP4/WebM được ghi lại trên trình duyệt về 720p (`client/media/render-clip.ts`). Video tải lên R2 qua Worker. Trình duyệt tách tiếng thành WAV 16 kHz mono, cắt thành từng đoạn tối đa 2 phút ở chỗ lặng nhất (`client/media/speech-audio.ts`), Worker nhận diện từng đoạn bằng Whisper, `logic/transcript.ts` cắt thành câu, rồi dịch vietsub bằng m2m100 nếu clip không phải tiếng Việt. Chủ phòng sửa giờ (gõ số hoặc bấm −/+), lời gốc, vietsub, vai, thêm hoặc xoá câu. Câu được phép chồng giờ lên nhau khi nhiều nhân vật nói cùng lúc: vietsub hiện đủ các câu, các giọng thu phát cùng lúc. Khách xem kịch bản cập nhật theo thời gian thực. Có thể kéo thả file vào khung thay cho nút chọn. Trình duyệt nào thoát toàn màn hình khi mở hộp chọn file thì trang tự xin vào lại khi hộp đóng, hoặc hiện nút "Về lại toàn màn hình" nếu trình duyệt cần một lần bấm.
   Chủ phòng có thể thêm nhạc nền là file MP3 tự tách ở nơi khác (ví dụ trang tách giọng), tối đa 20 MB (`client/pack/MusicBox.tsx`). File lưu cạnh video thành `music.mp3`.
   "Lưu gói về máy" đóng clip thành một file `.longtieng.zip` (`client/pack/clip-file.ts`): `long-tieng.json` (tên, ngôn ngữ, vai, câu với giờ và vietsub), `video.mp4` hoặc `video.webm`, và `music.mp3` nếu có. Chọn hoặc kéo thả file này ở chỗ chọn video để mở lại clip, không cần nhận diện lại.
2. **Chia vai** (`logic/assign.ts`): chủ phòng chọn người cho từng vai, hoặc để "Ngẫu nhiên". Vai để ngẫu nhiên được chia trước cho những người chưa có vai. Vai có lời nào cũng phải có người nhận, không giữ giọng gốc. Nhiều vai hơn người thì có người nhận hai vai. Ít vai hơn người thì câu của một vai được chia lần lượt cho những người cùng vai. Khi chủ phòng giao hết vai bằng tay, có thể có người không có vai (chỉ xem).
- **Chọn clip**: clip đã chuẩn bị hiện thành thẻ có ảnh lấy từ video, tên, số câu và tên vai. Máy khách thấy đúng các thẻ đó và thẻ chủ phòng đang chọn. Ảnh do trình duyệt của chủ clip chụp một khung hình rồi lưu `clips/<thư mục>/<id>/thumb.jpg`; ai có địa chỉ `/api/dub/thumb/<thư mục>/<id>.jpg` cũng xem được. Nút tải video hoặc gói là nút nhỏ ở góc. Chrome luôn thoát toàn màn hình khi mở cửa sổ chọn file (luật an toàn của trình duyệt); trang tự về toàn màn hình khi cửa sổ đóng, hoặc ở lần bấm kế tiếp.
- **Cắt và căn khung** (trang "Tạo video trước", `client/pack/TrimCrop.tsx`): sau khi chọn video, người tạo chọn đoạn giữ lại (dưới 5 phút) và khung hình (giữ nguyên, 16:9, 4:3, 1:1, 9:16, phóng to, kéo để di chuyển). Trình duyệt ghi lại đúng đoạn và khung đó ở tối đa 720p rồi mới tải lên (`renderClip` với `range` và `crop`), nên kho chỉ lưu phần đã cắt. Bitrate tự hạ để clip 5 phút vẫn dưới 95 MB. Trong phòng chơi, video dài hơn 5 phút bị từ chối kèm lời nhắc cắt trong "Tạo video trước".
- **Xoá clip**: chủ phòng bấm thùng rác trên thẻ clip của mình (bấm hai lần) để xoá clip khỏi tài khoản. Trang "Tạo video trước" vẫn có nút Xoá như cũ.
- **Tài nguyên (quản trị)**: ở `/setting`, mục "Tài nguyên" liệt kê mọi thứ trong kho R2 (`cloudflare/dub-admin.ts`, `POST /api/account/settings/resources`, chỉ tài khoản quản trị): dung lượng đang dùng so với 9 GB, clip đã chuẩn bị (tên, chủ tài khoản, dung lượng, ngày lưu, ngày chơi), file phòng chơi theo từng ván, và file lạ nằm ngoài hai thư mục đó. Quản trị xoá được từng clip, từng phòng, từng file, hoặc tất cả file phòng. Clip lưu từ bản này có ghi tên tài khoản; clip cũ chỉ hiện mã tài khoản.
- **Quyền trình duyệt**: vừa vào phòng, trang hỏi quyền micro và nhắc bấm một lần để bật âm thanh. Danh sách người chơi cho chủ phòng biết ai chưa cho phép micro.
3. **Thu giọng** (`record`): nút "Xem" phát đúng đoạn của câu với tiếng gốc rồi dừng, xem lại bao nhiêu lần cũng được. Nút "Thu" chạy video tắt hẳn tiếng từ 2 giây đếm ngược trước câu tới hết câu và thu micro. Người chơi nghe thử, thu lại và gửi. Mỗi câu chỉ người được chia mới gửi được. Người rời phòng giữa chừng: chủ phòng bấm "Chia lại phần của …" để chuyển các câu chưa thu sang người khác.
4. **Thành phẩm** (`result`): mỗi máy tải các câu đã thu. Đoạn không ai thu phát tiếng gốc của video như bình thường. Trong mỗi đoạn có giọng thu (câu, nới ra cho đủ cả bản thu), tiếng gốc tắt; có nhạc nền thì nhạc nền phát dưới giọng thu (`client/media/dub-mixer.ts`). File tải về ghép theo cùng cách. Chỉ chủ phòng bấm phát, dừng, tua và phóng to; các máy khác xem theo (`show` trong trạng thái phòng, chủ phòng gửi lại vị trí mỗi 3 giây khi đang phát). Máy khách nào trình duyệt chưa cho phát tiếng thì hiện nút "Bấm để nghe cùng". Bấm "Tải video về" để máy tự ghép (có hoặc không kèm vietsub) bằng MediaRecorder, mất khoảng bằng độ dài clip. Không có bình chọn.

## Tạo video trước

Trang `/tao-video-long-tieng/` (nút "Tạo video trước" ở trang game) cho người đã đăng nhập chuẩn bị clip ngoài phòng: tải video, máy cắt lời và làm vietsub, sửa lời và vai, đặt tên rồi lưu. Khi tạo phòng, chủ phòng đã đăng nhập thấy danh sách "Hoặc dùng clip đã chuẩn bị" ngay dưới nút chọn video. Chọn clip thì phòng nhận một bản sao của video, nên giọng thu trong phòng vẫn tự xoá sau 24 giờ như clip tải lên thẳng.

Mỗi tài khoản lưu bao nhiêu clip cũng được. Clip không tự xoá: chủ clip xoá trong trang "Tạo video trước" hoặc trên thẻ clip trong phòng, quản trị xoá ở mục "Tài nguyên" trong `/setting`. Toàn bộ file Lồng Tiếng (video phòng, giọng thu và clip đã chuẩn bị) giữ dưới 9 GB (`STORAGE_CAP_BYTES` trong `cloudflare/dub-storage.ts`), dưới mức R2 miễn phí 10 GB mà mọi game dùng chung. Khi đầy, tải video, thêm nhạc nền, lưu clip và dùng clip trong phòng báo kho đã đầy cho tới khi có người xoá bớt clip (file phòng vẫn tự xoá sau 24 giờ). Giọng thu không bị chặn, nên ván đang chơi vẫn thu và ghép được.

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
| `POST /api/dub/music?video=…` | Nhận nhạc nền MP3 tối đa 20 MB, lưu thành `music.mp3` cạnh video. Clip chuẩn bị trước giữ và chép nhạc nền theo video, và nhận nhạc nền riêng qua `/api/account/dub/clips/<id>/music`. |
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

`pnpm dev` dùng route chỉ có khi dev (`src/app/api/dub/[...path]/route.mts`, xem "Chạy thử với Next.js" ở trên): video, nhạc nền và giọng thu lưu tạm trong `.next/dev/cache/long-tieng`, không có nhận diện lời thoại.

Muốn thử giống bản thật hơn, hoặc thử trang Tạo video (cần đăng nhập):

1. Chép `.dev.vars.example` thành `.dev.vars`, giữ dòng `DUB_DEV_OPEN=1` để mở game mà không cần bật ở `/setting`.
2. Chạy `pnpm preview:cloudflare` (build rồi chạy `wrangler dev`) và mở http://localhost:8787/games/long-tieng/.

R2 chạy giả lập trong `.wrangler/`. Workers AI không chạy trên máy, nên bước nhận diện báo lỗi và chủ phòng thêm câu bằng tay.

## Giới hạn hiện tại

- Máy không tự tách giọng khỏi nhạc: chủ phòng tự tách ở nơi khác rồi tải MP3 lên.
- Máy chưa tự nhận ra ai nói câu nào, chủ phòng đặt vai bằng tay.
- Ghép video chạy theo thời gian thực trên trình duyệt; tab cần mở trong lúc ghép. Safari ghép ra MP4, Chrome/Edge mới ra MP4 hoặc WebM tùy bản.
- Chưa chặn lạm dụng ngoài giới hạn kích thước và tên file ngẫu nhiên.
