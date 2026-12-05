# Thêm game

1. Chốt ruleset, số người và realtime hay theo lượt.
2. Viết state, action, player view và settings theo `GameRules`.
3. Giữ rules thuần TypeScript, không import React, DOM, PeerJS hoặc storage.
4. Thêm unit test cho luật và các bất biến quan trọng.
5. Viết renderer hoặc React view trong module game.
6. Đăng ký dynamic loader trong `src/core/game/loaders.client.ts`.
7. Thêm metadata vào `src/catalog/games.ts` khi game có thể chơi được.
8. Kiểm tra local, hai browser, cleanup và build static.

Không đưa luật riêng của game vào `core/room` hoặc `core/network`.
