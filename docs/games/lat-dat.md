# Lật Đật

Game đối kháng vật lý 3D cho **2–10 người online**, mỗi người một phe. Cần bàn phím và chuột. Trò chơi chỉ còn SOLO. Liên kết chơi một mình cũ mở màn chọn phòng. Nếu trình duyệt còn lưu cấu hình của màn cũ, trò chơi sẽ chọn Phế Tích Trên Mây và 100 HP.

## SOLO

Chủ phòng chọn đấu trường, mức máu và số ván cần thắng trong sảnh. Mục tiêu từ 1 đến 10 ván thắng, mặc định là 3. Có bốn mức **100, 200, 500 và 1.000 HP**. Người chơi có thể đổi ngoại hình trước trận. Khi mọi người bấm **Bắt đầu**, cả nhóm đếm ngược 3 giây. Esc mở menu riêng, trận vẫn tiếp tục. F3 hiển thị FPS, số lệnh vẽ và số tam giác.

| Thao tác | Kết quả |
| --- | --- |
| WASD, Space, rê chuột | Đi, nhảy, xoay góc nhìn và vung đồ. Vung nhanh tăng sát thương và lực hất. |
| Giữ chuột trái hoặc phải | Nhặt vật gần tay tương ứng, bám mép hoặc nắm người. Nhả để thả. |
| F | Ném món vừa nhặt gần nhất theo hướng nhìn. Món còn lại vẫn ở tay kia. Khi hai tay cùng giữ một món thì ném món đó một lần. |
| E | Gỡ tay người khác đang nắm mình. |

Mỗi ván khôi phục đầy đủ mức máu đã chọn. Hết máu hoặc rơi qua ngưỡng 5 m dưới sàn thấp nhất sẽ bị loại và chuyển sang xem. Người cuối cùng còn sống được 1 điểm. Nếu cùng bị loại trong một bước vật lý thì ván hòa, đấu lại với điểm cũ. Người đầu tiên đạt số ván thắng đã chọn sẽ giành cúp. Chủ phòng chọn **Chơi lại** để đặt lại tỷ số trên cùng map hoặc **Đổi map** để đưa cả nhóm về sảnh.

Bảng bên trái hiển thị avatar theo trang phục, tên và HP của từng người. Tỉ số **hạ/chết** cộng dồn trong cả trận, kể cả ván hòa. Ví dụ 2/9 là hạ 2 người, chết 9 lần. Người gây sát thương chí mạng hoặc hất đối thủ xuống vực được ghi lượt hạ. Tự rơi chỉ cộng lượt chết. Biểu tượng cúp ở tiêu đề cho biết mục tiêu, cúp bên mỗi người là số ván đã thắng.

Khách mất mạng giữa ván vẫn ở trên sân và có thể bị đánh. Nối lại khi còn sống thì điều khiển tiếp, đã bị loại thì chờ ván mới. Ván tiếp theo chỉ nhận người đang kết nối, giữ tỷ số trong trận và chờ nếu còn dưới hai người. Chủ phòng rời hẳn thì phòng P2P đóng.

| Map | Địa hình |
| --- | --- |
| Phế Tích Trên Mây | Cột đổ, tường vỡ, bụi rậm và hai tầng cao nhìn xuống sân đá. Lối ra đảo ngoài không có lan can. |
| Công Trường Lơ Lửng | Ba tầng giàn giáo, dầm thép, chồng vật liệu và hai container đi xuyên được. |
| Quần Đảo Cầu Treo | Bốn đảo nhỏ nối đảo giữa bằng cầu lắc. Bệ đỏ phóng người theo chiều mũi tên. Cạnh cầu có chòi, bụi cây và đá. |

Chiều dài và chiều rộng bằng 3 lần bản đầu khi có 2 người. Mỗi người thêm vào tăng hệ số mỗi chiều thêm 0,125, tối đa 4 lần khi có 10 người. Kích thước được chốt theo danh sách đầu trận, giữ nguyên khi có người mất kết nối. Độ cao các tầng và kích thước nhân vật giữ nguyên.

### Vũ khí

Mỗi đấu trường có một kho duy nhất ở giữa map. Biển chỉ kho hiển thị khoảng cách tính bằng mét. Đầu ván, máy chủ phòng xáo đồ trên 12 kệ mở và trong bốn tủ kính. Không có đồ sinh dọc đường hay ở điểm xuất phát.

| Kho | Đồ trên kệ | Đồ sau kính |
| --- | --- | --- |
| Phế Tích Trên Mây | Đá nhỏ, gậy gỗ, kiếm ngắn, dao găm, giáo dài, chùy gai | Kiếm dài, kiếm cong, rìu hai lưỡi, khiên húc |
| Công Trường Lơ Lửng | Gạch, thùng gỗ, ống sắt, xẻng, chổi rơm, cờ lê | Búa tạ, rìu chiến, búa gỗ, tảng đá |
| Quần Đảo Cầu Treo | Cá thu, dép tổ ong, ô cán cong, đùi gà, cây cán bột, chảo | Mái chèo, đinh ba, gậy bóng chày, vợt tennis |

Giữ chuột lấy đồ trên kệ, nhắm vào tủ và nhấn F. Cú ném trúng kính đủ mạnh làm vỡ tủ đó cho mọi người. Chạm tay hoặc thả đồ không mở được tủ. Món rơi trên sân vẫn có thể nhặt lại. Kính và đồ trên kệ chỉ được đặt lại khi bắt đầu ván mới.

### Mã nguồn SOLO

- `logic/mode.ts` chuẩn hóa map, máu và số ván thắng. `client/components/ArenaPicker.tsx` cho chủ phòng chọn ba thông số này. `client/Game.tsx` tải `SoloGame.tsx` khi vào trận.
- `logic/solo/rules.ts`, `round.ts`, `health.ts` và `ring-out.ts` điều khiển các ván. Chủ phòng chạy Rapier với bước 1/60 giây. Máy khách nhận tối đa khoảng 20 bản trạng thái mỗi giây và nội suy qua `src/core/netcode/`. Tất cả dùng cùng một trạng thái công khai.
- `logic/solo/maps/` chứa bố cục gốc. `build-arena.ts` tính kích thước thực, vị trí xuất phát, vị trí kệ và lực bệ nhảy cho cả hai phía. `platforms.ts` điều khiển cầu và bệ nhảy.
- `maps/armory.ts` chia bộ đồ, vị trí kệ và khung kho. `display-case.ts` kiểm tra va chạm của vật ném với kính. `items.ts` chứa thông số chiến đấu. `spawner.ts` chọn đồ cho kệ. `snapshot.ts` gửi chỉ số đồ trên kệ, −1 cho kệ trống và danh sách các tủ còn kính. `handling.ts` tạo vật thể Rapier khi nhặt thành công. `combat.ts` dùng vận tốc trước va chạm để tính sát thương và lực hất.
- `client/solo-session.ts` kết nối thao tác, mạng và vòng lặp hiển thị. `client/components/FighterBoard.tsx` hiển thị máu và tỉ số. `client/rendering/characters/doll/portraits.ts` tạo ảnh đại diện từ mẫu nhân vật trong cùng ngữ cảnh WebGL và lưu theo ngoại hình. `client/components/SoloHud.tsx` hiển thị kết quả. `client/rendering/solo-renderer.ts` điều phối các lớp Three.js trong `arena/solo/`, `weapons/` và `effects/`.
- Nhân vật dùng `logic/ragdoll/`, `client/rendering/characters/doll/` và `public/games/lat-dat/models/doll.glb`. Chạy `node scripts/lat-dat/build-models.mjs <đường-dẫn-Blender> doll` để dựng lại mẫu. Bộ cảnh Blender cũ chỉ được lưu trữ, sảnh và trận không tải bộ này.

### Kiểm tra

Chạy `pnpm exec vitest run src/games/lat-dat src/games/snapshot-budget.test.ts --maxWorkers=1`. Các bài kiểm tra bao gồm vị trí xuất phát và kệ ở cả 9 quy mô phòng, ném vỡ tủ, hạ/chết, va chạm, bệ nhảy, trận 10 người, mất cập nhật, hòa và chơi lại.
