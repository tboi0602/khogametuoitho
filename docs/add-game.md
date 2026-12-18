# Thêm game

1. Chốt ruleset, số người và realtime hay theo lượt.
2. Tạo `src/games/<id>/logic/`: state, action, player view và settings theo `GameRules` trong `src/core/game/contracts.ts`. Giữ thuần TypeScript, không import React, DOM, PeerJS hoặc storage.
3. Thêm unit test cạnh file luật cho các bất biến quan trọng.
4. Tạo `src/games/<id>/client/`: component nhận `GameViewProps<Options>` (`src/core/game/client.ts`), renderer, âm thanh. Nếu game cần chọn gì trước trận (điều khiển, độ khó...), viết component `Options`.
5. Tạo `src/games/<id>/index.ts` default export `GameClientModule` gồm `Game`, `defaultOptions`, `Options` (tùy chọn).
6. Đăng ký loader trong `src/games/loaders.client.ts`.
7. Tạo `src/games/<id>/Detail.tsx` và đăng ký trong `src/games/details.ts`.
8. Thêm hoặc cập nhật metadata trong `src/games/catalog.ts` (`minPlayers`, `maxPlayers`, `localPlayers`, `status: "available"`).
9. Kiểm tra local, nhiều browser, cleanup và build static.

Không đưa luật riêng của game vào `core/room`, `core/network` hay `src/app/play`.

## Quy tắc lưu và tách file

Tuân thủ [cấu trúc theo trách nhiệm](architecture.md#tổ-chức-file-theo-trách-nhiệm). Trước khi thêm file, xác định chức năng thuộc luật, UI, điều khiển, âm thanh hay hình vẽ.

- Vẽ nhân vật: tạo `client/rendering/characters/<nhân-vật>/`, đặt hình thân, trang bị và avatar ở đó; không bổ sung cả nhân vật vào renderer tổng.
- Vẽ map, đạn/vật phẩm và hiệu ứng: đặt lần lượt trong `rendering/arena/`, `rendering/weapons/` và `rendering/effects/`.
- Màn chơi và renderer chính chỉ kết nối các module. Tái sử dụng hình chung giữa avatar và nhân vật thay vì sao chép các đường vẽ.
- Asset nhị phân đặt trong `public/games/<id>/`; mã sinh hình bằng Canvas/SVG đặt trong `src/games/<id>/client/rendering/`.
- Tường và map có hình học đơn giản nên ưu tiên vẽ vector trong `rendering/arena/`; chỉ dùng texture ảnh khi chi tiết đó thực sự cần ảnh. Không giữ asset ảnh đã bỏ khỏi renderer.
- Kiểm tra import, typecheck và test hành vi liên quan khi tách module; thay đổi hình vẽ cần kiểm tra trực quan khi có công cụ phù hợp và ghi rõ nếu chưa kiểm tra được.

## Runtime mạng dùng chung

Trong effect của game, tạo `createGameRuntime` từ `src/core/game/runtime.ts` với `rules`, `mode`, `players`, `playerId`, `sessionId`, `matchId`, `transport`, `settings`, `random` và callback `onView`. Cleanup effect phải gọi `runtime.dispose()`.

- Gọi `runtime.dispatch(action)` khi người chơi thao tác. Local có thể truyền thêm player ID để điều khiển nhiều người trên cùng máy.
- Realtime: gọi `runtime.step(dt, now)` theo timestep cố định và `runtime.publish()` theo tần suất snapshot mong muốn. Bắn xe tăng dùng 60 bước/giây và 20 snapshot/giây.
- Theo lượt: runtime tự publish sau action hợp lệ. Nếu có deadline, gọi `runtime.step(0, performance.now())` từ timer; deadline cũng dùng cùng đồng hồ này.
- Guest tự yêu cầu snapshot ban đầu và bỏ qua snapshot cũ. Host xác thực action bằng `rules.parseAction` và danh tính connection do lobby cung cấp.
- `getPlayerView(state, playerId)` phải lọc thông tin riêng. Runtime gửi riêng qua `transport.sendTo`, không broadcast view của host. Host vẫn giữ toàn bộ state; đây không phải cơ chế chống gian lận của chủ phòng.
- Settings của luật do host sử dụng; các lựa chọn cá nhân như phím điều khiển vẫn ở client. Nếu muốn guest hiển thị cấu hình trận, đưa thông tin công khai đó vào player view.

Game mới không cần tự subscribe/send message hoặc sửa `PlayClient`. Protocol mạng hiện là phiên bản 2; các máy cần tải cùng phiên bản ứng dụng.

Để cấu hình luật trước trận, module khai báo `defaultRulesConfig` (dữ liệu JSON) và `rulesSchema` theo `src/core/game/rules-schema.ts`. Component chung `RoomRulesEditor` tự hiển thị trường số (có lựa chọn vô hạn), danh sách chọn và checkbox nhiều lựa chọn. Schema gồm `fields`, `normalize(raw)` và mô tả tùy chọn; `enabledWhen` cho phép khóa trường tùy điều kiện. Không cần viết component nhập luật cho từng game.

Lobby hiển thị editor khi tạo phòng/local và trong phòng chờ. Chỉ host sửa được luật trong phòng chờ; thay đổi được broadcast và hủy ready của mọi người. Guest xem chỉ đọc. Khi bắt đầu trận, game nhận `rulesConfig` qua props, kiểm tra dữ liệu rồi chuyển thành settings cho runtime. Không trộn luật chung với `options` điều khiển cá nhân.
