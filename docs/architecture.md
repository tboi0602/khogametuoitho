# Kiến trúc

Ứng dụng dùng Next.js App Router với `output: "export"` để tạo tài nguyên tĩnh trong `out/`. Cloudflare Worker phục vụ tài nguyên qua binding ASSETS; `/api/ice-servers/` gọi Cloudflare Realtime TURN để tạo credentials có thời hạn bằng Worker secrets. API trình duyệt chỉ khởi tạo trong Client Component của `/play/`.

Xem [hiệu năng client](performance.md) để đo thời gian khung hình, tạo lại tài nguyên và kiểm tra đồng bộ.

## Phòng đối kháng Naruto

Khi build với `NEXT_PUBLIC_FIGHT_SERVER=1`, mỗi trận online mở hai WebSocket cùng nguồn tại `/api/fight/<sha256(sessionId/matchId)>/<ghế>`. Workflow Cloudflare bật cờ này. Có thể chạy thử bằng `$env:NEXT_PUBLIC_FIGHT_SERVER="1"` rồi `npm.cmd run preview:cloudflare`. Bỏ cờ và build lại để dùng giao thức cũ. Hai phía phải dùng cùng bản. Chơi local và các game khác giữ nguyên.

- `cloudflare/fight-room.ts` giữ một Durable Object tạm thời cho mỗi trận. Mỗi ghế có tối đa một kết nối. Mã trận ngẫu nhiên là thông tin truy cập dùng chung của hai bên, chưa có xác thực danh tính qua tài khoản. Không lưu lịch sử. WebSocket và thời gian hoạt động của phòng tiêu thụ hạn mức Cloudflare.
- `logic/server-clock.ts` chốt cặp phím tại 30 Hz. Engine nhận tối đa 12 khung. Với client hỗ trợ hàng đợi JS, server được đi trước tối đa 22 khung tùy RTT và dao động mạng. Nếu một máy ngừng xác nhận, server tạm dừng để hai bên không chạy lệch vô hạn. Server chỉ bù đầu vào tối đa 16 ms dựa trên nửa chênh lệch RTT. Trình duyệt chuyển lệnh ngay theo đúng thứ tự WebSocket. Độ trễ hai chiều thực tế có thể không đối xứng.
- `client/server-channel.ts` chuyển lệnh trực tiếp tới Worker và hiển thị RTT của server. `player/server-input.js` thay đổi bản SWF trong bộ nhớ. Cả hai ghế chạy LockFrameClientLogic. Nhân vật, nhãn người chơi và camera dùng vị trí từ engine sau khi nhận cặp phím đã chốt. Chế độ server bỏ qua các hàm ghi đè tọa độ MovieClip lúc vẽ.
- `logic/checkpoints.ts` đối chiếu thời gian, HP, năng lượng và vị trí trên hai máy trước mỗi khung thứ 10. Nếu lệch, server hẹn một khung tương lai, lấy số liệu mới đúng tại khung đó và ghép trạng thái từng đấu sĩ từ máy điều khiển tương ứng. Server gửi kết quả cho cả hai cùng cặp phím. Engine áp dụng gói 10 rồi chạy gói 9. Nếu thiếu dữ liệu sau 350 ms, bỏ lần sửa đó. Đây là cơ chế đồng bộ cho hai người chơi tin cậy nhau. Nó không chống gian lận, không lưu toàn bộ hoạt ảnh hoặc vật thể và không tua lại trận.
- WebRTC lo sảnh. Sau ghép trận, WebSocket chuyển lệnh chọn nhân vật và bản đồ. 1P chọn bản đồ và engine 1P còn phát sự kiện kết thúc hiệp qua server. Server điều phối lệnh, chưa mô phỏng Flash hay phân xử kết quả độc lập. Giữ tab để tự nối lại trong ngân sách 20 giây cộng dồn mỗi ghế.

## Ranh giới

- `src/core/game`: hợp đồng rules (`contracts.ts`) và hợp đồng module client mà sảnh `/play/` dùng (`client.ts`).
- `src/core/room`: mã phòng, member, ready và điều kiện start.
- `GameViewProps.getConnectedPlayers` trong `src/core/game/client.ts`: callback chỉ authority dùng để đọc roster đang kết nối từ sảnh, không cần game đăng ký protocol phòng. Block Duel 2–10 người dùng roster này để đo grace mất kết nối riêng 5 giây và tính lại số phiếu tái đấu của người còn kết nối; callback không tự thêm người chơi hoặc bảo đảm nối lại transport.
- `src/core/room/round-queue.ts`: hàng đợi có giới hạn của game hỗ trợ vào giữa trận. Chỉ host gọi `getRoundPlayers` ở đầu vòng mới để bỏ người mất kết nối và nhận người đã sẵn sàng vào ghế trống; gửi `ROUND_JOIN` riêng cho người vừa vào. Runtime cập nhật roster bằng `setPlayers`, không khởi tạo lại trận hoặc điểm. Khách đang chơi nhận roster qua snapshot, không mount lại khi `ROOM_STATE` thay đổi.
- `src/core/network`: transport contract, local adapter và PeerJS adapter.
- `src/core/network/ping.ts`: đo RTT bằng PING/PONG mỗi 2 giây, giới hạn theo session/match và sender; hết phản hồi 6 giây thì xóa số đo. `src/components/NetworkPing.tsx` hiển thị ping online trong thanh điều khiển Tank Maze; host hiển thị RTT cao nhất tới các khách, khách hiển thị RTT tới host. Local không hiện ping.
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

Trong Hươu Giữa Sương, `client/rendering/motion.ts` nội suy vị trí theo nhịp màn hình. Máy chủ và chế độ một người lấy hai bước mô phỏng liên tiếp ở 60 Hz. Máy khách dùng số bước mô phỏng trong các bản cập nhật 20 Hz. `client/rendering/chase-camera.ts` giới hạn khoảng cách camera theo vật cản và làm mượt lúc camera lùi ra. Các vị trí này chỉ dùng để vẽ.

`client/components/Settings.tsx` của Hươu Giữa Sương dùng điểm mở rộng tùy chọn `RulesEditor` và `roomCapacity` của sảnh chung. `logic/settings.ts` chuẩn hóa giới hạn phòng, bảng số thợ săn và NPC theo số người thực tế, thời gian và số người mô phỏng. Các thợ săn nằm đầu danh sách nhân vật và dùng chung điểm tỉnh táo. `logic/herd-codec.ts` rút gọn dữ liệu đàn hươu khi đồng bộ. `client/rendering/characters/deer/herd.ts` dùng InstancedMesh để vẽ tối đa 109 hươu. `logic/water.ts` và `client/rendering/arena/valley.ts` dùng chung vị trí sông, cầu và hồ trên bản đồ 80 × 80. `client/rendering/characters/hunter/gestures.ts` đồng bộ động tác thợ săn từ góc nhìn của người khác.

Âm thanh Hươu Giữa Sương nằm trong `src/games/mist-herd/client/audio/`. `forest-audio.ts` nhận hai luồng dữ liệu cục bộ. `update(view)` so sánh các snapshot và `listen` lấy vị trí cùng hướng camera sau nội suy, kể cả khi quan sát hoặc biến hình. `cues/` phát hiện sự kiện, tích lũy quãng đường và chọn bề mặt. `cues/hearing.ts` quy định tầm nghe. Hươu người chơi và NPC dùng chung đường phát âm. Không nhận diện người chơi bằng thông tin ngoài View. `engine/` quản lý Web Audio, mẫu, giới hạn nguồn và mức âm lượng trong `mist-herd.audio`. Kênh nhạc tách khỏi hiệu ứng, môi trường và giao diện. `score.ts` nối vòng lặp và hạ nhạc khi có sự kiện. Phím M tắt toàn bộ.

Trang `/mist-herd-sound-lab/` dùng chung bộ phát với game, có bán kính thử 25 m độc lập với luật trong trận. `public/games/mist-herd/audio/` chứa ba gói ZIP không nén thêm, đuôi `.pack`, lần lượt tải bước chân và cung, hành động, môi trường. `credits.txt` ghi tên từng MP3 bên trong, nguồn CC0 và vị trí cắt. Hai tệp `woodland.pack` và `midnight.pack` ở thư mục cha chứa nhạc MP3 sáng tác riêng cho game, lần lượt là “Hươu nhảy chân sáo” (120 BPM, 48 giây) và “Đuổi bắt dưới trăng” (144 BPM, 40 giây). Hai bản nhạc dùng nhạc cụ tổng hợp, tách biệt với bộ hiệu ứng CC0.

Chạy `node scripts/encode-mist-herd-audio.mjs --check` để kiểm tra tên, nguồn, độ dài, đỉnh và tổng kích thước. Trên máy dùng pnpm chặn script cài đặt có thể dùng `FFMPEG_PATH` trỏ tới FFmpeg hoặc chạy `node node_modules/ffmpeg-static/install.js` sau khi kiểm tra gói. Để mã hóa lại, thay `--check` bằng đường dẫn thư mục nguồn. Đặt mẫu Freesound chất lượng cao theo ID dạng `<id>.mp3`, giải nén từng bộ OpenGameArt vào thư mục tên cuối URL (riêng Forest Birds dùng `Forest Birds/`). Tệp mẫu rời chỉ dùng lúc mã hóa, không đưa vào bundle JavaScript.

Phần đồ họa Hươu Giữa Sương nằm trong `src/games/mist-herd/client/rendering/`. `quality/` chọn mức theo máy, điều chỉnh độ phân giải và gửi số liệu cho bảng hiệu suất chung. `GameMenu.tsx` lưu lựa chọn cục bộ bằng khóa `mist-herd.quality`. Thay đổi mức trong trận dùng cùng renderer, không khởi tạo lại phòng hay đổi cấu hình của người chơi khác.

`arena/grove.ts` tập hợp cây, đá, bụi, hoa và thức ăn. `arena/chunks.ts` chia ô 10 m. `arena/vegetation/grass.ts` thay cho `arena/meadow.ts`. Mỗi ô dùng cùng thứ tự cụm cỏ có hạt giống cố định. Cây và đá lấy vị trí từ `obstacles` và `border`. `arena/terrain/` chứa đường mòn, lưới nền và vách đá ngoài sân. `logic/landforms.ts` xác định đồi, đường mòn, hồ và băng cho từng bản đồ. `logic/water.ts` cung cấp độ cao chung cho di chuyển, va chạm, camera và đồ họa. Chỉ Rừng Sồi có sông và cầu. Đồi Tuyết có quán tính trượt trên băng, Hẻm Đá Đỏ khô ráo, còn Anh Đào, Đom Đóm và Vịnh Dừa lần lượt có hồ trung tâm, đầm lầy và vịnh nông. `forage[map]` trong `logic/forest.ts` đặt thức ăn trên đất khô.

`atmosphere/` quản lý bầu trời, bóng, hạt thời tiết, sương và tia sáng. `materials/` ghép hiệu ứng gió, ánh sáng viền và sương vào shader vật liệu. `characters/deer/herd.ts` chia sẻ hình học giữa các hươu và chỉ gửi ma trận của những con trong tầm nhìn. `post/grade.ts` tạo bộ đệm khi bật mức Cao và giải phóng khi hạ mức. Khi rời trận, renderer giải phóng cả lớp tay góc nhìn thứ nhất, đám hạt, các bộ đệm instance, bóng và hậu kỳ.

Trong Hươu Giữa Sương, `logic/character.ts` di chuyển các vai qua cùng lớp va chạm của `logic/forest.ts`. `logic/water.ts` cung cấp độ sâu, cao độ lối đi và kích thước cầu cho luật và cảnh. `client/rendering/arena/water-surface.ts` dựng lòng sông và mặt nước riêng, `effects/wakes.ts` dùng lại các vòng sóng và giọt nước.

`logic/transformation.ts` phát sự kiện biến hình có mã tick, thời gian đã qua và điểm nhìn riêng cho từng thợ săn. Chủ phòng lặp sự kiện trong các snapshot để máy khách có thể bắt kịp dù mất gói. Sau cảnh báo, biến hình và chuyển góc nhìn, chủ phòng mới cho phép chiến đấu và tính giờ đêm. `client/rendering/change-camera.ts` xử lý camera cục bộ. Trong cùng thư mục, `hunter-flight.ts` chọn góc quan sát và nội suy đường bay khứ hồi, `flight-visibility.ts` làm mờ vật cản sát camera trong chuyến bay. `characters/demon/transform.ts` điều khiển hoạt ảnh. `logic/wendigo.ts` dùng chung phép kiểm tra mục tiêu cho tâm ngắm và đòn vồ.

Bản đồ Hươu Giữa Sương dùng `logic/maps.ts` và trường lựa chọn có ảnh trong `RoomRulesEditor`. Chủ phòng chọn bản đồ, `logic/forest.ts` cung cấp cùng bộ vật cản cho luật và lớp vẽ. `client/rounds.ts` ghi nhớ thợ săn theo kết nối chủ phòng và mã ván, chỉ luân phiên khi cùng hai người chơi lại. `client/rendering/arena/seasons.ts` giữ bảng màu, `atmosphere/weather.ts` vẽ hạt thời tiết, `furnishings.ts` vẽ nội thất chuyển động. Hai bản nhạc riêng cho ban ngày và đêm đặt trong `public/games/mist-herd/`, trộn bằng `client/audio/score.ts`.

Hươu Giữa Sương đồng bộ cửa nhà, cú lướt và trạng thái ngắm qua snapshot. `logic/spell.ts` xử lý chuyển động của phép, `logic/contacts.ts` kiểm tra va chạm và `client/rendering/effects/embedded-arrows.ts` hiển thị dấu ghim, `client/rendering/effects/forest-effects.ts` hiển thị đường bay. Trong cùng thư mục, `gas.ts` phát các cụm khí từ vị trí đuôi của từng hươu. `client/components/GameMenu.tsx` gom phím tắt, âm thanh, bỏ phiếu chơi lại và rời trận. `client/audio/forest-audio.ts` phát âm thanh từ các thay đổi trong góc nhìn của người chơi, sử dụng Web Audio trong `synth.ts`. Khi đã có đội thắng, phòng vẫn ở trạng thái `playing` để tiếp tục đồng bộ chuyển động và phiếu chơi lại. `client/components/Rematch.tsx` hiển thị số phiếu. Chủ phòng chỉ gọi `onNextRound` khi đủ số người tối thiểu và mọi người còn kết nối đã đồng ý. Người bị loại điều khiển camera cục bộ bằng `client/controls/spectator.ts`, không gửi chuyển động cho nhân vật. Khi rời màn chơi, game đóng AudioContext và giải phóng tài nguyên 3D.

Trong Hươu Giữa Sương, `logic/rules.ts` mặc định dùng bộ đếm 10 giây đi trốn, 90 giây đi săn và 25 giây săn ngược. Trong lúc đi trốn, thợ săn chỉ nhận nhân vật thuộc phe mình, được đi trong nhà nhưng cửa bị khóa. `client/rendering/arena/cabin.ts` dựng nhà gỗ, `characters/hunter/bow.ts` dựng tay và cung ở góc nhìn thứ nhất. Trong `client/rendering/`, `hunter-marker.ts` chiếu vị trí thợ săn lên màn hình cho hươu thường, `characters/demon/claws.ts` quản lý góc nhìn thứ nhất và hoạt ảnh móng vuốt của quỷ. Hai thư mục `characters/deer/` và `characters/demon/` quản lý tư thế hươu và hình dạng quỷ.

Hươu Giữa Sương (`src/games/mist-herd/`) dùng Three.js trong `client/rendering/`. Hình học rừng và va chạm dùng chung tọa độ từ `logic/forest.ts`. Chủ phòng mô phỏng 60 bước/giây và gửi 20 snapshot riêng mỗi giây cho từng khách. Khi trời sáng, mỗi máy chỉ nhận vị trí của mình trong danh sách nhân vật, không nhận danh tính những hươu khác. Chơi đơn dùng cùng luật và thêm đối thủ máy.

Tiến Lên dùng sảnh P2P và runtime theo lượt chung. Runtime chủ phòng gửi riêng bài cho từng ghế. Sau một ván, chủ phòng có thể chia lại bài cho những người còn kết nối ngay trong phòng. Xem [quy ước tính điểm](games/tien-len.md).

Ở local, một runtime điều khiển mọi người chơi trên máy. Ở online, host chạy rules 60 Hz, nhận input mọi guest (host gắn `senderId` theo kết nối) và gửi view theo nhịp do client điều phối (thường 20 Hz; Block Duel dùng 10 Hz khi có 5–10 người). Guest không tự quyết định va chạm, điểm hoặc kết quả.

## Vòng đời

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

Tank Maze đã áp dụng cấu trúc `client/rendering/`: `renderer.ts` điều phối các lớp; `arena/draw-arena.ts` vẽ nền và tường; `characters/tank/` chứa thân xe, nòng, hàm vẽ xe và `TankAvatar.tsx`; `weapons/` chứa icon, vật phẩm, mìn, đạn và tia; `effects/` quản lý trạng thái hiệu ứng theo canvas, khói, vệt tên lửa và vụ nổ. Các file renderer, avatar và nòng ở vị trí cũ đã được chuyển, các import trong màn chơi và Weapon Lab đã cập nhật. Âm thanh, điều khiển và UI màn chơi chưa được tách thêm trong đợt refactor phần vẽ này.


## AI Lab solo

Ứng dụng dùng Next.js App Router với `output: "export"` để tạo tài nguyên tĩnh trong `out/`. Cloudflare Worker phục vụ tài nguyên qua binding ASSETS; `/api/ice-servers/` gọi Cloudflare Realtime TURN để tạo credentials có thời hạn bằng Worker secrets. API kết nối phòng chỉ khởi tạo trong Client Component của `/play/`; AI Lab dùng Web Worker/IndexedDB trong client riêng tại `/ai-lab/`.

Neural AI Lab: `research/placement-observation.ts` mã hóa ngữ cảnh công khai và khôi phục chính xác bàn từ nhãn; `neural-model.ts` inference MLP (v1: 300→24→1; v2/v3: 130→24→1; v4: 149→24→1; v5 thử nghiệm: 349→24→1); v3 có nhánh xếp hạng toàn bộ cấu trúc, học từ nhãn qua `topology-training.ts`, không chứa trọng số quy tắc hoặc gọi tìm kiếm khi tự chơi; `neural-training.ts` backprop/Adam và đánh giá trên tập giữ riêng. `public-after-state.ts` khôi phục chính xác bàn màu/ngữ cảnh sau nước đặt từ quan sát công khai; `teacher-root-values.ts` chỉ tính điểm nhiều bước khi chuẩn bị dữ liệu. `distillation-targets.ts` ghép cache điểm theo định danh quan sát và tạo soft targets riêng cho nguồn search, giữ nhãn cứng của người chơi/correction. Cache điểm tách khỏi dataset thô và fingerprint nhãn; inference không nhập hoặc gọi các module teacher. `lab-training.ts` tạo cặp neural/tuyến tính cùng mẫu và cùng mục tiêu học; `well-input.ts` bổ sung hình học giếng phải, `policy-refinement.ts` đề xuất/chấm trọng số CEM, `refinement-run.ts` chạy tự chơi trong Worker và giữ provenance/seed; `model-decision.ts` dispatch inference/tìm kiếm, `neural-comparison.ts` so sánh 4 chế độ. Chỉ thêm observation tùy chọn và loại checkpoint neural; parser giữ dữ liệu tuyến tính cũ, không suy đoán missing context hoặc viết lại nhãn. UI hiện mẫu đủ điều kiện, source và cấu hình; Worker train/benchmark dùng các module thuần này. `scripts/block-neural-check.mjs` chạy lại kiểm tra cục bộ, không sửa dataset đầu vào.

`research/search-data.ts` tạo từng nhãn tìm kiếm có checkpoint thuần dữ liệu, gồm bàn/hold/hàng đợi, quota train/validation và seed đã dành riêng. Worker gửi mỗi mẫu hoàn tất kèm checkpoint; `useLabStore` nối mẫu không ghi đè ID có sẵn và lưu tiến độ cùng dataset/model trong một bản ghi IndexedDB, ghi nối tiếp theo nhịp 400 ms. `SearchDataPanel` quản lý nút tạo/dừng/tiếp tục; nguồn mẫu `search` tách khỏi người chơi và bot một nước. Tải lại trang không tự khởi động Worker; checkpoint hỏng chỉ bị bỏ qua riêng, không làm mất quyền đọc dataset cũ.

AI Lab có thêm `research/right-well-search.ts` tìm kiếm beam có hold, dùng bộ đánh giá giếng phải tách khỏi schema model. `client/lab/search.worker.ts` và `useSearchPlayer.ts` tính từng quyết định ngoài luồng UI, hủy Worker khi đổi ván/dừng/unmount; Worker train/benchmark dùng chung bộ tìm kiếm qua `research/episode.ts`. Tìm kiếm che hàng đợi ẩn/RNG và chỉ xét tối đa 4 khối với 5 khối tiếp theo công khai. Không thay đổi lưu trữ dữ liệu người chơi hoặc đưa AI vào phòng online.

Checkpoint V30 dùng sẵn tải từ public/games/block-duel/ai/, chỉ giữ trong state của trang, không tự nhập vào IndexedDB. Xem docs/block-duel-ai.md để biết giới hạn chất lượng.

## Quy ước cho mọi game online

Trang chi tiết phải đặt `{roomEntry}` trước các nút tạo phòng và chơi local. Mã phòng là chuỗi bốn chữ số, giữ cả số 0 đầu. PlayClient hiển thị NetworkPing trong phòng chờ, chọn nhân vật và trận đấu. Không tạo bộ đo riêng trong từng game. Máy khách đo RTT tới chủ phòng, chủ phòng thấy RTT cao nhất trong các kết nối hiện tại. Chơi local không có ping.
