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
