# Kiến trúc

Ứng dụng dùng Next.js App Router với `output: "export"` để tạo tài nguyên tĩnh trong `out/`. Cloudflare Worker phục vụ tài nguyên qua binding ASSETS; `/api/ice-servers/` gọi Cloudflare Realtime TURN để tạo credentials có thời hạn bằng Worker secrets. API trình duyệt chỉ khởi tạo trong Client Component của `/play/`.

Xem [hiệu năng client](performance.md) để đo thời gian khung hình, tạo lại tài nguyên và kiểm tra đồng bộ.

## Kết nối trận đấu

Sảnh và mic luôn dùng WebRTC qua PeerJS. Trận đấu trong bản phát hành (`NEXT_PUBLIC_MATCH_TRANSPORT=mixed`) theo lựa chọn từng game ở `/setting`: `p2p` (máy chủ phòng) hoặc `cloud` (Worker Cloudflare). Mặc định, Vẽ Đoán Từ, Tiến Lên và Caro dùng cloud, các game còn lại dùng P2P. Lật Đật không có phòng trên Worker nên chỉ có P2P; phòng cloud của Trốn tìm nhận tối đa 6 người, đông hơn thì trận chạy P2P. Naruto trên cloud chỉ chuyển lệnh giữa hai máy (xem phần thử nghiệm đối kháng bên dưới).

Lựa chọn được lưu trong `ReleaseRegistry` và đọc qua `GET /api/connections`. Chủ phòng đọc khi tạo phòng rồi ghi vào `RoomState.connection`, nên cả phòng dùng cùng một kiểu và đổi cài đặt chỉ ảnh hưởng phòng tạo sau đó. Mọi cấu hình kết nối theo game nằm trong `src/games/connections.ts` ([hướng dẫn](add-game.md#đăng-ký-kết-nối-online)). `next dev` và `p2p` luôn dùng P2P.

Phần dưới đây mô tả đường P2P. Chủ phòng nhận thao tác và gửi trạng thái riêng cho từng khách. Với game đối kháng, hai máy trao đổi các gói chọn nhân vật, đầu vào và khung hình qua kênh phòng. Dịch vụ ghép phòng hỗ trợ thiết lập kết nối. Nếu không thể đi trực tiếp, WebRTC có thể dùng TURN của Cloudflare để chuyển tiếp. Huy hiệu ping hiển thị đường truyền thực tế của khách có ping cao nhất ở phía chủ phòng và đường truyền tới chủ phòng ở phía khách. Khi chủ phòng rời đi, máy khác không tự tiếp quản trận.

Khi kênh truyền nghẽn, `peer-adapter.ts` chỉ giữ bản cập nhật mới nhất nếu runtime xác nhận bản này bao gồm mọi thay đổi chưa được nhận. Sự kiện `bufferedamountlow` kích hoạt gửi ngay khi bộ đệm đã vơi. Các lệnh điều khiển và gói bắt buộc nhận đủ vẫn đi theo thứ tự trên kênh tin cậy.

### Mất kết nối tạm thời và trạng thái đến trễ

`resumable-transport.ts` giữ nguyên đối tượng kênh của khách khi đường truyền đứt: nó tạo Peer mới, gửi `HELLO` kèm mã ghế đã nhận từ `WELCOME`, rồi game yêu cầu lại toàn bộ trạng thái. Trong trận, chủ phòng giữ ghế (`member.away`) cho tới khi phòng đóng; ở sảnh chờ thì giữ 30 giây. Trang tải lại hoặc mở lại nhận ghế cũ bằng mã lưu trong `localStorage`, và cùng mã đó tạo khóa socket của ghế trên server. Những người khác chơi tiếp; trận mới không chờ người đang vắng (họ được xếp vào hàng đợi). `keep-signaling.ts` nối lại dịch vụ ghép phòng để khách còn tìm thấy chủ phòng. Naruto chạy lockstep nên không áp dụng.

Trạng thái `GAME_STATE` có `replaceable: true` và không quá 16 KB đi qua kênh dữ liệu phụ không sắp thứ tự, không gửi lại. Bên nhận bỏ trạng thái cũ hơn bản đã có. Thao tác và câu trả lời `GAME_SYNC` vẫn đi kênh tin cậy.

### Cơ chế mạng dùng chung (`src/core/netcode/`)

Sửa hành vi mạng ở đây, không viết lại trong từng game. Chủ phòng (hoặc Worker) vẫn là nơi quyết định; các file này chỉ đổi cách máy khách vẽ và gửi.

| File | Việc | Cách làm | Game dùng |
| --- | --- | --- | --- |
| `predictor.ts` | Nhân vật của mình đi ngay khi bấm | dự đoán ở máy khách, đối chiếu lại với chủ phòng, sửa dần qua nhiều khung hình | Giả nai, Trốn tìm, Bắn xe tăng |
| `snapshot-buffer.ts` | Vẽ người khác mượt | nội suy giữa các trạng thái, độ trễ tự co theo mạng | Trốn tìm, Bắn xe tăng, Lật Đật |
| `send-gate.ts` | Khi nào gửi thao tác | phím đổi gửi ngay, hướng nhìn gửi giãn nhịp | Trốn tìm, Bắn xe tăng, Lật Đật |
| `echo-delay.ts` | Ước tính độ trễ một vòng | RTT của kênh P2P hoặc của phòng cloud | Giả nai, Trốn tìm, Bắn xe tăng |

Mỗi game chỉ cung cấp luật di chuyển của chính nó (cùng hàm chủ phòng dùng) và cách trộn hai trạng thái. Game hành động mới: đưa hàm di chuyển vào `createPredictor` và hàm trộn vào `createSnapshotBuffer`.

Chưa dùng chung: Giả nai còn bộ đệm và nhịp gửi riêng (`client/rendering/motion.ts`). Lật Đật không dự đoán vì nhân vật là vật lý chạy ở chủ phòng. Naruto chạy lockstep trong trình giả lập Flash và có phần đoán di chuyển riêng (`movement-rollback.mjs`). Caro, Tiến lên, Vẽ đoán từ là game theo lượt. Chưa làm bù trễ khi bắn (lag compensation) và gửi phần thay đổi (delta).

**Báo chủ phòng đang bận.** Trận P2P chạy trong tab của chủ phòng, nên khi họ chuyển tab, máy khách hiện thông báo "Chủ phòng đang bận" cho đến khi họ quay lại. Màn phòng (`PlayClient`) làm việc này cho mọi game qua `src/core/network/host-presence.ts`; game mới không phải thêm gì. Trận chạy trên máy chủ cloud không hiện thông báo này.

## Bản thử nghiệm máy chủ riêng

Chỉ dùng `NEXT_PUBLIC_MATCH_TRANSPORT=preview-pair`, `preview-groups` hoặc `preview-fight` để kiểm tra tương thích các giao thức cũ với Worker tương ứng. Phần dưới mô tả riêng bản thử nghiệm đối kháng `preview-fight` tại `/api/fight/`.

- `cloudflare/fight-room.ts` giữ một Durable Object tạm thời cho mỗi trận. Mỗi ghế có tối đa một kết nối. Mã trận ngẫu nhiên là thông tin truy cập dùng chung của hai bên, chưa có xác thực danh tính qua tài khoản. Không lưu lịch sử. WebSocket và thời gian hoạt động của phòng tiêu thụ hạn mức Cloudflare.
- `logic/server-clock.ts` chốt cặp phím tại 30 Hz. Engine nhận tối đa 12 khung. Với client hỗ trợ hàng đợi JS, server được đi trước tối đa 22 khung tùy RTT và dao động mạng. Nếu một máy ngừng xác nhận, server tạm dừng để hai bên không chạy lệch vô hạn. Server chỉ bù đầu vào tối đa 16 ms dựa trên nửa chênh lệch RTT. Trình duyệt chuyển lệnh ngay theo đúng thứ tự WebSocket. Độ trễ hai chiều thực tế có thể không đối xứng.
- `client/server-channel.ts` chuyển lệnh trực tiếp tới Worker và hiển thị RTT của server. `player/server-input.js` thay đổi bản SWF trong bộ nhớ. Cả hai ghế chạy LockFrameClientLogic. Nhân vật, nhãn người chơi và camera dùng vị trí từ engine sau khi nhận cặp phím đã chốt. Chế độ server bỏ qua các hàm ghi đè tọa độ MovieClip lúc vẽ.
- `logic/checkpoints.ts` đối chiếu thời gian, HP, năng lượng và vị trí trên hai máy trước mỗi khung thứ 10. Nếu lệch, server hẹn một khung tương lai, lấy số liệu mới đúng tại khung đó và ghép trạng thái từng đấu sĩ từ máy điều khiển tương ứng. Server gửi kết quả cho cả hai cùng cặp phím. Engine áp dụng gói 10 rồi chạy gói 9. Nếu thiếu dữ liệu sau 350 ms, bỏ lần sửa đó. Đây là cơ chế đồng bộ cho hai người chơi tin cậy nhau. Nó không chống gian lận, không lưu toàn bộ hoạt ảnh hoặc vật thể và không tua lại trận.
- WebRTC lo sảnh. Sau ghép trận, WebSocket chuyển lệnh chọn nhân vật và bản đồ. 1P chọn bản đồ và engine 1P còn phát sự kiện kết thúc hiệp qua server. Server điều phối lệnh, chưa mô phỏng Flash hay phân xử kết quả độc lập. Giữ tab để tự nối lại trong ngân sách 20 giây cộng dồn mỗi ghế.

## Trò chuyện bằng giọng nói

`src/core/voice/` dùng chung cho mọi phòng online và không phụ thuộc game. `use-voice.ts` giữ một `VoiceRoom` xuyên suốt sảnh, chọn nhân vật và trận; `components/VoicePanel.tsx` là nút và danh sách.

- Tiếng đi thẳng giữa từng cặp máy, không qua chủ phòng. Kênh dữ liệu của phòng chỉ mang message `VOICE` để thiết lập; chủ phòng chuyển tiếp và ghi lại người gửi thật.
- Một cặp chỉ mở kết nối khi có người trong cặp bật mic. Máy có player ID nhỏ hơn gửi offer. Tắt mic giữ kết nối nhưng trả thiết bị cho trình duyệt.
- Tiếng giới hạn 24 kbps mỗi hướng, gần như không gửi khi im lặng. Cặp không nối thẳng được sẽ dùng TURN và tính vào hạn mức chung.
- Kết nối tiếng lỗi được thử lại tối đa bốn lần và không ảnh hưởng kết nối của trận. Khi chủ phòng rời, các đường tiếng đã mở vẫn giữ nhưng không mở thêm được.

## Ranh giới

- `src/core/game`: hợp đồng rules (`contracts.ts`) và hợp đồng module client mà sảnh `/play/` dùng (`client.ts`).
- `src/core/room`: mã phòng, member và điều kiện start (không có bước sẵn sàng).
- `src/app/QuickJoin.tsx` nhận mã 4 số trên trang chủ. `src/core/room/quick-join.ts` hỏi chủ phòng qua `ROOM_LOOKUP` và nhận `ROOM_GAME` chỉ chứa mã phòng và mã game. Trang chơi tiếp nhận kết nối một lần rồi gửi `HELLO` như khi vào từ trang game. Việc tra cứu không chiếm ghế. Nếu chưa có tên đã lưu, người chơi dùng tên khách tạm.
- `GameViewProps.getConnectedPlayers` cho phép máy chủ đọc danh sách người chơi đang kết nối trong sảnh Tiến Lên và Giả nai.
- `src/core/room/round-queue.ts`: hàng đợi có giới hạn của game hỗ trợ vào giữa trận. Chỉ host gọi `getRoundPlayers` ở đầu vòng mới để bỏ người mất kết nối và nhận người trong hàng đợi vào ghế trống; gửi `ROUND_JOIN` riêng cho người vừa vào. Runtime cập nhật roster bằng `setPlayers`, không khởi tạo lại trận hoặc điểm. Khách đang chơi nhận roster qua snapshot, không mount lại khi `ROOM_STATE` thay đổi.
- `src/core/network`: transport contract, local adapter và PeerJS adapter.
- `src/core/network/ping.ts`: đo RTT bằng PING/PONG mỗi 2 giây, giới hạn theo session/match và sender; hết phản hồi 6 giây thì xóa số đo. `src/components/NetworkPing.tsx` hiển thị ping online trong thanh điều khiển Bắn xe tăng; host hiển thị RTT cao nhất tới các khách, khách hiển thị RTT tới host. Local không hiện ping.
- `cloudflare/worker.ts`: định tuyến API trước static assets, từ chối phương thức ghi vào API.
- `src/server/turn-credentials.ts`: gọi Cloudflare TURN; không trả TURN key hoặc lỗi gốc từ provider về client. Host và guest đều lấy ICE trước khi tạo Peer; query `relay=1` ép dùng relay để kiểm tra. Credentials có TTL 24 giờ; chưa có refresh trong phiên vượt TTL.
- `src/core/protocol`: message versioned và runtime parser.
- `src/games/catalog.ts`: metadata nhẹ (tên, số người, có chơi local không), không import renderer hoặc PeerJS.
- `src/games/loaders.client.ts`: dynamic import module client của từng game; `/play/?game=<id>` chỉ tải game được chọn.
- `src/games/details.ts`: trang giới thiệu của từng game cho `/games/<id>/`.
- `src/games/<id>/`: mỗi game một thư mục:
  - `index.ts`: default export `GameClientModule` (`Game`, `Options`, `defaultOptions`).
  - `logic/`: luật thuần TypeScript và test, không import React, DOM hay PeerJS.
  - `client/`: React view, renderer, âm thanh, điều khiển, tùy chọn trong sảnh, công cụ dev.
  - `Detail.tsx`: nội dung trang giới thiệu (server component).
- `src/app`: chỉ chứa route. `/play/` là sảnh chung (phòng, ready, kết nối); không chứa luật hay UI riêng của game.

## Authority

Module game có thể đăng ký component `Lounge` qua `GameClientModule`. Sảnh này nhận phòng, transport và callback cập nhật cấu hình/bắt đầu từ shell. Vào sảnh không yêu cầu đủ người; kiểm tra số ghế và chính sách chỉ thực hiện khi bắt đầu trận. Trốn trong tranh dùng `client/components/Lounge.tsx` để giữ sảnh 3D ở trạng thái chờ, đồng bộ di chuyển và nhận người mới qua phòng P2P. Khi bắt đầu mới tạo phiên trận và chạy bước chọn vai có thời hạn. Giả nai đăng ký sảnh hiện có qua cùng hợp đồng. Trong Trốn trong tranh, sảnh và trận dùng chung `client/components/GameDialog.tsx` cho menu Ctrl và máy trạm, cùng `RoomRoster.tsx` cho danh sách người chơi.

Vẽ Đoán Từ dùng `client/view-sync.ts` để ghép nét vẽ và chat ngay khi nhận, gom xác nhận trong 100 ms và bỏ xác nhận trùng. Máy vẽ hiển thị nét tạm ngay dưới con trỏ, gửi theo đợt tối đa 32 ms và gửi phần còn lại khi nhả bút. Mỗi bản cập nhật chứa đủ phần chưa xác nhận của riêng khách đó. Chủ phòng quản lý thời hạn từng lượt và kiểm tra người rời phòng mỗi giây. Khi đổi vòng, danh sách mới được chốt trước khi phân lượt vẽ và quyền đoán.

Nhịp dự phòng `mist-herd/client/session-clock.ts` còn chạy khi không có khung vẽ hơn 50 ms dù trình duyệt chưa báo tab ẩn. Nhịp vẽ dùng thời gian riêng để camera không bị chậm theo nhịp dự phòng. Snapshot mới trong `core/network/peer-adapter.ts` thử gửi ngay khi hàng đợi đã thông, không đợi timer gửi lại của tab nền. Bộ đệm `mist-herd/client/rendering/motion.ts` tự tăng khoảng đệm theo độ trễ giữa các gói, tối đa 12 tick (200 ms), và giảm dần khi mạng ổn định; không dự đoán vị trí xuyên vật cản.

`core/room/room-fullscreen.ts` quản lý khóa phím, chuột và toàn màn hình của phiên phòng. Đường dọn kết nối trong `/play/` xóa phòng/trận và trả lại các điều khiển này khi rời phòng, chủ phòng đóng kết nối hoặc báo lỗi; yêu cầu toàn màn hình hoàn thành trễ sau khi phòng đóng cũng được thoát lại.

Va chạm hươu với nhà gỗ trong `mist-herd/logic/deer-cabin.ts` giữ khoảng trống cho đầu và tai khi hươu ban ngày di chuyển, xoay hoặc cúi ăn; ban đêm vẫn dùng đường vào nhà hiện có. `logic/contacts.ts` kiểm tra phía tường của thân trước khi nhận va chạm tên vào đầu, tránh bắn trúng phần model ló xuyên tường. Cửa mở vẫn cho phép bắn qua.

Giả nai dùng `client/session-clock.ts` cho cả trận và sảnh 3D. Khi tab hiện, nhịp màn hình chạy mô phỏng và vẽ; khi tab ẩn, `session-clock.worker.ts` duy trì nhịp mô phỏng và gửi trạng thái, không vẽ. Mở menu hay nhả chuột chỉ dừng đầu vào của người thao tác, không dừng phòng. Worker được hủy khi rời màn chơi. Trình duyệt hoặc hệ điều hành vẫn có thể đóng băng cả tiến trình; đây chưa phải mô phỏng trên server.

Trong Giả nai, `client/rendering/motion.ts` nội suy vị trí theo nhịp màn hình. Máy chủ và chế độ một người lấy hai bước mô phỏng liên tiếp ở 60 Hz. Máy khách dùng số bước mô phỏng trong các bản cập nhật 20 Hz. `client/rendering/chase-camera.ts` giới hạn khoảng cách camera theo vật cản và làm mượt lúc camera lùi ra. Các vị trí này chỉ dùng để vẽ.

`client/components/Settings.tsx` của Giả nai dùng điểm mở rộng tùy chọn `RulesEditor` và `roomCapacity` của sảnh chung. `logic/settings.ts` chuẩn hóa giới hạn phòng, bảng số thợ săn và NPC theo số người thực tế, thời gian và số người mô phỏng. Các thợ săn nằm đầu danh sách nhân vật và dùng chung điểm tỉnh táo. `logic/herd-codec.ts` rút gọn dữ liệu đàn hươu khi đồng bộ. `client/rendering/characters/deer/herd.ts` dùng InstancedMesh để vẽ tối đa 109 hươu. `logic/water.ts` và `client/rendering/arena/valley.ts` dùng chung vị trí sông, cầu và hồ trên bản đồ 80 × 80. `client/rendering/characters/hunter/gestures.ts` đồng bộ động tác thợ săn từ góc nhìn của người khác.

Âm thanh Giả nai nằm trong `src/games/mist-herd/client/audio/`. `forest-audio.ts` nhận hai luồng dữ liệu cục bộ. `update(view)` so sánh các snapshot và `listen` lấy vị trí cùng hướng camera sau nội suy, kể cả khi quan sát hoặc biến hình. `cues/` phát hiện sự kiện, tích lũy quãng đường và chọn bề mặt. `cues/hearing.ts` quy định tầm nghe. Hươu người chơi và NPC dùng chung đường phát âm. Không nhận diện người chơi bằng thông tin ngoài View. `engine/` quản lý Web Audio, mẫu, giới hạn nguồn và mức âm lượng trong `mist-herd.audio`. Kênh nhạc tách khỏi hiệu ứng, môi trường và giao diện. `score.ts` nối vòng lặp và hạ nhạc khi có sự kiện. Phím M tắt toàn bộ.

Trang `/mist-herd-sound-lab/` dùng chung bộ phát với game, có bán kính thử 25 m độc lập với luật trong trận. `public/games/mist-herd/audio/` chứa ba gói ZIP không nén thêm, đuôi `.pack`, lần lượt tải bước chân và cung, hành động, môi trường. `credits.txt` ghi tên từng MP3 bên trong, nguồn CC0 và vị trí cắt. Hai tệp `woodland.pack` và `midnight.pack` ở thư mục cha chứa nhạc MP3 sáng tác riêng cho game, lần lượt là “Hươu nhảy chân sáo” (120 BPM, 48 giây) và “Đuổi bắt dưới trăng” (144 BPM, 40 giây). Hai bản nhạc dùng nhạc cụ tổng hợp, tách biệt với bộ hiệu ứng CC0.

Chạy `node scripts/encode-mist-herd-audio.mjs --check` để kiểm tra tên, nguồn, độ dài, đỉnh và tổng kích thước. Trên máy dùng pnpm chặn script cài đặt có thể dùng `FFMPEG_PATH` trỏ tới FFmpeg hoặc chạy `node node_modules/ffmpeg-static/install.js` sau khi kiểm tra gói. Để mã hóa lại, thay `--check` bằng đường dẫn thư mục nguồn. Đặt mẫu Freesound chất lượng cao theo ID dạng `<id>.mp3`, giải nén từng bộ OpenGameArt vào thư mục tên cuối URL (riêng Forest Birds dùng `Forest Birds/`). Tệp mẫu rời chỉ dùng lúc mã hóa, không đưa vào bundle JavaScript.

Phần đồ họa Giả nai nằm trong `src/games/mist-herd/client/rendering/`. `quality/` chọn mức theo máy, điều chỉnh độ phân giải và gửi số liệu cho bảng hiệu suất chung. `GameMenu.tsx` lưu lựa chọn cục bộ bằng khóa `mist-herd.quality`. Thay đổi mức trong trận dùng cùng renderer, không khởi tạo lại phòng hay đổi cấu hình của người chơi khác.

`arena/grove.ts` tập hợp cây, đá, bụi, hoa và thức ăn. `arena/chunks.ts` chia ô 10 m. `arena/vegetation/grass.ts` thay cho `arena/meadow.ts`. Mỗi ô dùng cùng thứ tự cụm cỏ có hạt giống cố định. Cây và đá lấy vị trí từ `obstacles` và `border`. `arena/terrain/` chứa đường mòn, lưới nền và vách đá ngoài sân. `logic/landforms.ts` xác định đồi, đường mòn, hồ và băng cho từng bản đồ. `logic/water.ts` cung cấp độ cao chung cho di chuyển, va chạm, camera và đồ họa. Rừng Sồi có sông và cầu lan can; Rừng Ngập Mặn (`mangrove`, cây đước rễ chống `trees/mangrove.ts`) có lạch nước uốn lượn và cầu ván gỗ thấp. Đồi Tuyết có quán tính trượt trên băng, Hẻm Đá Đỏ khô ráo, còn Anh Đào, Đom Đóm và Vịnh Dừa lần lượt có hồ trung tâm, đầm lầy và vịnh nông. `forage[map]` trong `logic/forest.ts` đặt thức ăn trên đất khô. `logic/barricade.ts` quản lý chốt cửa nhà gỗ ban đêm (1 lần/ván, 3 độ bền, mảnh gỗ `effects/barricade-splinters.ts`), bật/tắt được trong `logic/settings.ts`.

`atmosphere/` quản lý bầu trời, bóng, hạt thời tiết, sương, tia sáng và đường cong hoàng hôn chuyển đêm (`atmosphere/dusk.ts`) trong 30 giây cuối ngày. `materials/` ghép hiệu ứng gió, ánh sáng viền và sương vào shader vật liệu. `characters/deer/herd.ts` chia sẻ hình học giữa các hươu và chỉ gửi ma trận của những con trong tầm nhìn. `post/grade.ts` tạo bộ đệm khi bật mức Cao và giải phóng khi hạ mức. Khi rời trận, renderer giải phóng cả lớp tay góc nhìn thứ nhất, đám hạt, các bộ đệm instance, bóng và hậu kỳ.

Trong Giả nai, `client/components/SkillBar.tsx` hiển thị thanh kỹ năng/hồi chiêu theo vai, còn `client/components/TensionOverlay.tsx` và `client/audio/forest-audio.ts` dùng chung `client/tension.ts` để cảnh báo nhịp tim/đói chỉ từ dữ liệu công khai trong `View`. `logic/scoring.ts` tổng hợp thống kê cuối ván, danh hiệu và điểm tích lũy nhiều ván (`summary` luôn là `null` trong lúc chơi); điểm phòng được chuyển tiếp qua `GroupMatch.next` trên server, `client/rounds.ts` trên P2P và đặt lại khi về sảnh (`Lounge.tsx`).

Trong Giả nai, `logic/character.ts` di chuyển các vai qua cùng lớp va chạm của `logic/forest.ts`. `logic/water.ts` cung cấp độ sâu, cao độ lối đi và kích thước cầu cho luật và cảnh. `client/rendering/arena/water-surface.ts` dựng lòng sông và mặt nước riêng, `effects/wakes.ts` dùng lại các vòng sóng và giọt nước.

`logic/transformation.ts` phát sự kiện biến hình có mã tick, thời gian đã qua và điểm nhìn riêng cho từng thợ săn. Chủ phòng lặp sự kiện trong các snapshot để máy khách có thể bắt kịp dù mất gói. Sau cảnh báo, biến hình và chuyển góc nhìn, chủ phòng mới cho phép chiến đấu và tính giờ đêm. `client/rendering/change-camera.ts` xử lý camera cục bộ. Trong cùng thư mục, `hunter-flight.ts` chọn góc quan sát và nội suy đường bay khứ hồi, `flight-visibility.ts` làm mờ vật cản sát camera trong chuyến bay. `characters/demon/transform.ts` điều khiển hoạt ảnh. `logic/wendigo.ts` dùng chung phép kiểm tra mục tiêu cho tâm ngắm và đòn vồ.

Bản đồ Giả nai dùng `logic/maps.ts` và trường lựa chọn có ảnh trong `RoomRulesEditor`. Chủ phòng chọn bản đồ, `logic/forest.ts` cung cấp cùng bộ vật cản cho luật và lớp vẽ. `client/rounds.ts` ghi nhớ thợ săn theo kết nối chủ phòng và mã ván, chỉ luân phiên khi cùng hai người chơi lại. `client/rendering/arena/seasons.ts` giữ bảng màu, `atmosphere/weather.ts` vẽ hạt thời tiết, `furnishings.ts` vẽ nội thất chuyển động. Hai bản nhạc riêng cho ban ngày và đêm đặt trong `public/games/mist-herd/`, trộn bằng `client/audio/score.ts`.

Giả nai đồng bộ cửa nhà, cú lướt và trạng thái ngắm qua snapshot. `logic/spell.ts` xử lý chuyển động của phép, `logic/contacts.ts` kiểm tra va chạm và `client/rendering/effects/embedded-arrows.ts` hiển thị dấu ghim, `client/rendering/effects/forest-effects.ts` hiển thị đường bay. Trong cùng thư mục, `gas.ts` phát các cụm khí từ vị trí đuôi của từng hươu. `client/components/GameMenu.tsx` gom phím tắt, âm thanh, bỏ phiếu chơi lại và rời trận. `client/audio/forest-audio.ts` phát âm thanh từ các thay đổi trong góc nhìn của người chơi, sử dụng Web Audio trong `synth.ts`. Khi đã có đội thắng, phòng vẫn ở trạng thái `playing` để tiếp tục đồng bộ chuyển động và phiếu chơi lại. `client/components/Rematch.tsx` hiển thị số phiếu. Chủ phòng chỉ gọi `onNextRound` khi đủ số người tối thiểu và mọi người còn kết nối đã đồng ý. Người bị loại điều khiển camera cục bộ bằng `client/controls/spectator.ts`, không gửi chuyển động cho nhân vật. Khi rời màn chơi, game đóng AudioContext và giải phóng tài nguyên 3D.

Trong Giả nai, `logic/rules.ts` mặc định dùng bộ đếm 10 giây đi trốn, 90 giây đi săn và 25 giây săn ngược. Trong lúc đi trốn, thợ săn chỉ nhận nhân vật thuộc phe mình, được đi trong nhà nhưng cửa bị khóa. `client/rendering/arena/cabin.ts` dựng nhà gỗ, `characters/hunter/bow.ts` dựng tay và cung ở góc nhìn thứ nhất. Trong `client/rendering/`, `hunter-marker.ts` chiếu vị trí thợ săn lên màn hình cho hươu thường, `characters/demon/claws.ts` quản lý góc nhìn thứ nhất và hoạt ảnh móng vuốt của quỷ. Hai thư mục `characters/deer/` và `characters/demon/` quản lý tư thế hươu và hình dạng quỷ.

Giả nai (`src/games/mist-herd/`) dùng Three.js trong `client/rendering/`. Hình học rừng và va chạm dùng chung tọa độ từ `logic/forest.ts`. Chủ phòng mô phỏng 60 bước/giây và gửi 20 snapshot riêng mỗi giây cho từng khách. Khi trời sáng, mỗi máy chỉ nhận vị trí của mình trong danh sách nhân vật, không nhận danh tính những hươu khác. Chơi đơn dùng cùng luật và thêm đối thủ máy.

Lật Đật (`src/games/lat-dat/`) dùng Rapier (WASM) và Three.js cho SOLO đối kháng online 2–10 người. `logic/solo/` tính kích thước đấu trường theo số người, chia vũ khí theo chủ đề và độ khó của từng đường leo, kiểm tra ném vỡ kính và tính riêng lượt hạ, lượt chết và số ván thắng. Chủ phòng chọn mốc thắng 1–10 ván. Chủ phòng mô phỏng 60 bước/giây và gửi 20 snapshot chung mỗi giây. Khách nội suy và chỉ gửi thao tác. Xem [tài liệu riêng](games/lat-dat.md).

Tiến Lên dùng sảnh P2P và runtime theo lượt chung. Trận online chạy trên server Cloudflare, server gửi riêng bài cho từng ghế nên chủ phòng không giữ bài của người khác. Sau một ván, chủ phòng có thể chia lại bài cho những người còn kết nối ngay trong phòng. Xem [quy ước tính điểm](games/tien-len.md).

Ở local, một runtime điều khiển mọi người chơi trên máy. Ở online, host chạy rules 60 Hz, nhận input mọi guest (host gắn `senderId` theo kết nối) và gửi view theo nhịp do client điều phối (thường 20 Hz). Guest không tự quyết định va chạm, điểm hoặc kết quả.

## Kết nối trận

Mọi phòng dùng P2P cho sảnh. `core/network/match-transport.ts` chọn nơi chạy trận bằng `NEXT_PUBLIC_MATCH_TRANSPORT`:

- `mixed` (mặc định khi build và trên production): Caro, Tiến Lên và Vẽ Đoán Từ chạy trên Durable Object `PairRoom`, các game thời gian thực dùng kênh P2P của sảnh.
- `p2p` (mặc định của `next dev` vì không có Worker): mọi trận chạy trên máy chủ phòng.
- `preview-*`: chỉ cho các bản thử nghiệm riêng.

Game theo lượt coi một ghế là mất kết nối sau 8 giây im lặng (`silenceTimeout`), để người có ping tới khoảng 5 giây không bị coi là vắng. Phòng trên server không tạm dừng, không xử thua và không loại ghế: người vắng bị bỏ qua lượt (Vẽ Đoán Từ bỏ lượt vẽ, Tiến Lên bỏ lượt sau 5 giây, riêng lượt mở vòng đánh lá nhỏ nhất), vào lại là nhận đúng ghế cũ. Trận bắt đầu sau tối đa 10 giây khi đã có ít nhất hai người. Phòng không còn ai 10 phút thì được dọn. Caro là game hai người theo lượt nên ván chỉ đi tiếp khi đối thủ quay lại, người ở lại không bị chặn màn hình. Ghế trong trận trên server là cố định: người vào giữa trận Vẽ Đoán Từ chờ ở hàng đợi và được nhận khi chủ phòng bấm chơi ván mới. Khi danh sách người chơi thay đổi, `startNextRound` mở phiên mới với `matchId` mới thay vì gửi `restart`.

## Vòng đời

Với các trận chạy trên server, Vẽ Đoán Từ, Tiến Lên (và Giả nai, Trốn trong tranh ở bản `preview-groups`) giữ nguyên WebSocket và `matchId` của phiên phòng khi chơi lại (game có `sameSocketRematch` trong `src/games/connections.ts`). Host yêu cầu `restart` kèm `epoch`; server chỉ nhận khi ván đã kết thúc, mọi ghế vẫn kết nối và đủ phiếu nếu game có bỏ phiếu. `GroupMatch.next` tạo state mới, giữ số ván/người thắng trước của Tiến Lên và tăng lượt chọn vai của Trốn trong tranh. Server tăng epoch và phát snapshot trên các socket hiện tại. Mọi action mang epoch để loại bỏ lệnh của ván cũ; yêu cầu restart lặp của epoch cũ chỉ trả trạng thái hiện tại. Client xóa bảng vẽ, chat, ACK, màu ngụy trang/lịch sử hoàn tác và bộ đệm chuyển động tương ứng khi `view.matchId` đổi. Restart có timeout, gộp lần bấm và giải phóng promise khi dispose. Việc mất mạng thật vẫn dùng reconnect với khóa ghế cũ, không tạo trận mới. Danh sách ghế được cố định trong phiên này: nếu có người rời hẳn hoặc thêm người từ hàng đợi, ván sau mở phiên mới; muốn đổi cấu hình, chủ phòng về sảnh. Chơi local và P2P dự phòng giữ luồng cũ.

Ở bản P2P, `getRematchRoom` kiểm tra người chơi còn kết nối và quyền chủ phòng. `core/room/rematch-request.ts` gộp các lần bấm để chỉ phát một `START` với mã ván mới qua cùng kênh. `core/room/preserve-match-settings.ts` giữ tham chiếu cấu hình nếu nội dung không đổi, tránh khởi tạo lại game khi danh sách phòng thay đổi. Vẽ Đoán Từ khi chạy P2P dùng kho từ của máy chủ phòng, dùng lại danh mục đã tải ở sảnh trong một phút và sử dụng danh sách dự phòng nếu tải quá năm giây.

Trong Trốn trong tranh, `client/end-session.ts` điều phối màn kết quả: chủ phòng bắt đầu trận mới khi mọi người còn kết nối đồng ý chơi lại, hoặc gọi `onOpenLounge` khi có yêu cầu về sảnh. Khách gửi hành động `lounge` ở cuối ván để cả nhóm về sảnh chung, giữ mã phòng và kết nối; `onExit` chỉ dùng cho nút rời phòng. `cloudflare/group-match.ts` vẫn nhận hành động cuối ván và `pair-room.ts` phát phiếu ngay cả khi vòng mô phỏng đã dừng. Chơi local về sảnh chọn vai bằng cách khởi tạo lại runtime.

Giả nai có sảnh 3D trong `client/components/Lounge.tsx`. Hook `client/controls/use-lounge.ts` kết nối mạng, vòng lặp và module điều khiển `input.ts` dùng chung với trận thật. `logic/lounge.ts` mô phỏng di chuyển, đổi vai tập luyện, nhảy, lướt và thao tác cung. `logic/lounge-world.ts` giữ biên trại, vị trí trạm và va chạm cảnh vật. `logic/lounge-countdown.ts` quản lý thời gian chờ 5 giây. Phần vẽ nằm trong `client/rendering/lounge-scene.ts`, `arena/lounge-room.ts` và `characters/hunter/lounge-avatar.ts`, dùng model `hunter.glb`, `fawn.glb` cùng nhà, cây và đá có sẵn. Thợ săn nhìn thứ nhất, hươu dùng camera sau lưng. Ctrl mở chuột và menu hướng dẫn, đổi vai tập luyện, thoát game. Vai tập luyện không quyết định vai của trận mới.

Chủ phòng nhận input, mô phỏng vị trí và phát snapshot sảnh qua kênh `GAME_STATE` với matchId `lounge`; khách gửi input đã kiểm tra qua `GAME_ACTION`. Mở máy điều khiển chỉ dừng điều khiển của chủ phòng, khách tiếp tục tập luyện và xem bảng cấu hình trực tiếp, hoặc xem đầy đủ qua menu Ctrl. Đếm ngược được phát cùng snapshot, cấu hình dùng `ROOM_STATE` để mọi người xem cùng giá trị. Chỉ chủ phòng được sửa cấu hình hoặc bắt đầu trận. Menu và đổi vai giữ toàn màn hình, nút thoát game đóng phòng trên máy đó và yêu cầu thoát toàn màn hình. Các phím thoát dành riêng của trình duyệt hoặc hệ điều hành vẫn tuân theo giới hạn của nền tảng.

Game này nhận người vào lại bằng mã phòng trong lúc chơi vào hàng đợi, với danh tính kết nối mới. Người trong hàng đợi tự được nhận vào trận kế tiếp theo thứ tự khi có ghế trống. Nếu phòng chưa bắt đầu trận, người mới vào thẳng sảnh cùng nhóm. Khi chơi lại, chủ phòng cập nhật roster và phát `ROOM_STATE` trước `START`, giữ session của phòng và tạo matchId mới. Khi chủ phòng rời hẳn, phòng P2P đóng, chưa có chuyển quyền chủ phòng tự động. Trong toàn màn hình, ứng dụng yêu cầu Keyboard Lock cho Esc và các phím tắt có thể làm mất phiên. API phụ thuộc hỗ trợ và quyền của trình duyệt, giữ Esc vẫn có thể thoát theo cơ chế bảo vệ của nền tảng.

Phòng online có bước mời và sảnh cấu hình, phân biệt bằng `RoomState.inLounge`. Chủ phòng đưa nhóm vào sảnh hoặc quay về sảnh từ trận bằng `returnToLounge`. Máy khách nhận `ROOM_STATE` ở trạng thái `waiting` sẽ hủy trận hiện tại và mở sảnh. Kết nối, mã phòng và cấu hình được giữ, người mất kết nối được bỏ. Khi vào sảnh, ứng dụng yêu cầu toàn màn hình qua Fullscreen API. Chơi lại qua `onNextRound` bắt đầu trận mới với cấu hình hiện tại sau khi đủ phiếu đồng ý. Chỉ thao tác “Về sảnh · Cấu hình” đưa nhóm về sảnh.

Mỗi phiên giữ Peer, Transport, subscription và game loop trong phạm vi component. Khi rời phiên, app hủy RAF, listener bàn phím, ResizeObserver, subscription, DataConnection và Peer. `close()` có thể gọi lặp mà không tạo phiên mới.

## Tổ chức file theo trách nhiệm

Với Caro, `client/rendering/draw-board.ts` vẽ bàn, nước vừa đi và đường thắng từ snapshot. Luật vẫn quản lý nước vừa đi trong `logic/`.

Đây là cấu trúc mục tiêu cho mã mới hoặc phần được refactor, không phải mô tả rằng mọi file hiện tại đã được chuyển. Chỉ tạo nhánh có chức năng thực tế.

```text
src/games/<id>/
  logic/                         # State, luật, va chạm; không phụ thuộc renderer
  client/
    <Game>Game.tsx                # Kết nối runtime với view và lifecycle
    components/                  # Bảng điểm, cài đặt, hướng dẫn
    controls/                    # Bàn phím, chuột, cảm ứng
    audio/                       # Hiệu ứng, nhạc, điều chỉnh âm lượng
    rendering/
      renderer.ts                # Camera và thứ tự gọi các lớp vẽ
      arena/                     # Nền, tường, map (vector hoặc asset tile)
      characters/
        tank/
          draw-tank.ts           # Phối hợp thân xe và trang bị
          body.ts                # Hình thân xe, bánh xích
          turrets.ts             # Hình nòng theo vũ khí
          TankAvatar.tsx         # Avatar SVG, tái sử dụng hình khi phù hợp
      weapons/                   # Đạn, tên lửa, vật phẩm trong map
      effects/                   # Khói, nổ, vệt đạn
public/games/<id>/               # File ảnh, sprite, âm thanh tải trực tiếp
```

- Nhân vật phải có nơi quản lý riêng, kể cả khi vẽ bằng code. Nhân vật mới có thư mục riêng; biến thể nhỏ dùng cấu hình chung thay vì sao chép cả renderer.
- Mẫu hình dùng chung giữa avatar và Canvas nằm gần nhân vật sở hữu nó. Renderer không import ngược component màn chơi; `logic/` không import `client/`.
- Tách khi một module bắt đầu có các phần thay đổi độc lập: ví dụ sửa nòng súng không nên phải đọc cả mã vẽ tường và khói. Không chia theo số dòng máy móc.
- Hàm vẽ nhận context, dữ liệu view và tùy chọn hiển thị; chỉ cập nhật trạng thái hiệu ứng cục bộ, không sửa state của luật chơi. Cân bằng `save()`/`restore()` để tránh ảnh hưởng lớp vẽ khác.
- Component/hook có listener, timer hoặc tài nguyên đồ họa phải có cleanup. Khi di chuyển file, cập nhật mọi import, giữ code splitting theo game và chạy kiểm tra liên quan.
- Hạ tầng phòng, network, runtime và form luật theo schema nằm ở lớp dùng chung. Các chi tiết xe tăng, vũ khí hoặc luật riêng vẫn ở thư mục game.

Bắn xe tăng đã áp dụng cấu trúc `client/rendering/`: `renderer.ts` điều phối các lớp; `arena/draw-arena.ts` vẽ nền và tường; `characters/tank/` chứa thân xe, nòng, hàm vẽ xe và `TankAvatar.tsx`; `weapons/` chứa icon, vật phẩm, mìn, đạn và tia; `effects/` quản lý trạng thái hiệu ứng theo canvas, khói, vệt tên lửa và vụ nổ. Các file renderer, avatar và nòng ở vị trí cũ đã được chuyển, các import trong màn chơi và Weapon Lab đã cập nhật. Âm thanh, điều khiển và UI màn chơi chưa được tách thêm trong đợt refactor phần vẽ này.

## Quy ước cho mọi game online

Trang chi tiết phải đặt `{roomEntry}` trước các nút tạo phòng và chơi local. Mã phòng là chuỗi bốn chữ số, giữ cả số 0 đầu. PlayClient hiển thị NetworkPing trong phòng chờ, chọn nhân vật và trận đấu. Không tạo bộ đo riêng trong từng game. Máy khách đo RTT tới chủ phòng, chủ phòng thấy RTT cao nhất trong các kết nối hiện tại. Chơi local không có ping.

## Phòng chung (`/phong-chung/`)

Phòng chung gom cả nhóm trước khi chọn game: chủ phòng mở phòng có mã 4 số như phòng game, mọi người vào bằng link hoặc ô "Vào phòng" trên trang chủ (`ROOM_LOOKUP` trả `gameId: "party"`), rồi chủ phòng chọn game và bấm "Cả nhóm vào".

- `src/core/party/party-state.ts`: trạng thái thuần (người trong phòng, game đang chọn, game đang mở), tối đa 10 người. `party-messages.ts`: các message `PARTY_*` đi chung kênh P2P nhưng không qua parser của phòng game. `party-games.ts`: game nào hợp với số người hiện tại theo chính sách phát hành.
- `src/core/party/party-session.ts` giữ kết nối phòng chung ngoài React, nên kết nối còn nguyên khi chuyển trang giữa `/phong-chung/` và `/play/`. Tải lại trang thì mất kết nối: khách vào lại bằng link, tab chủ phòng thử mở lại đúng mã cũ.
- Mở game: chủ phòng sang `/play/` và tạo phòng game như bình thường (`beginCreate`). Khi phòng đã có, `PlayClient` gọi `announcePartyRoom`, khách nhận mã phòng game và tự vào (`beginJoin`), không qua bước nhập tên. Phòng game không đổi gì: luật, số ghế, kết nối P2P hay cloud vẫn theo từng game.
- `components/PartyBar.tsx` hiện ở sảnh game (ẩn khi đang trong trận). Chủ phòng bấm "Cả nhóm về phòng chung" thì phòng game đóng và mọi khách theo về. Khách tự rời thì thấy "Vào cùng" để quay lại phòng game đang chạy.
- Game mới không phải đăng ký gì thêm: phòng chung đọc danh sách từ `src/games/catalog.ts` và chính sách phát hành.
