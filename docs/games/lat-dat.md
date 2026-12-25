# Lật Đật

Game giải đố vật lý ragdoll, cùng thể loại với Human: Fall Flat. Nhân vật, màn chơi, hình ảnh và âm thanh đều tự làm, không dùng tài sản của game gốc. Chơi một mình hoặc online 2–4 người, chỉ hỗ trợ bàn phím và chuột.

## Cách chơi

- W tiến, S lùi, A/D bước ngang theo camera. Space để nhảy, di chuột để nhìn. Bấm Bắt đầu để vào trận, Esc để mở menu và hiện con trỏ. Chọn Tiếp tục để ẩn con trỏ và chơi tiếp. Nếu trình duyệt chặn khóa chuột, vẫn có thể chơi bằng chuột trong cửa sổ.
- Giữ chuột trái hoặc phải để vươn tay trái hoặc phải. Tay chạm vào gì thì bám vào đó: tường, thùng, xà, cả người chơi khác.
- Tay vươn theo hướng camera, nên nhìn lên là giơ tay lên. Khi đang bám, kéo chuột xuống và giữ W để đu người lên qua mép.
- Rơi khỏi Đảo Mây sẽ quay lại cờ riêng. Ba màn còn lại dùng chung cờ. Trận kết thúc khi mọi người còn trong phòng đều đã qua cổng mây.
- Bấm E để gỡ tay đồng đội đang kéo mình. Người kia phải nhả rồi bấm lại để bám tiếp.

## Chọn màn và chơi tiếp

Đảo Mây có 16 cờ chính và 4 đảo phụ. Bốn tuyến đều gặp cổng gió ở cuối vùng. Tay trái và phải có thể giữ quai diều, ô hoặc cánh lượn. Đi vào luồng gió rồi dùng WASD để lái. Buông cả hai tay để đáp.

| Vùng | Cờ chính | Nhánh phụ | Nguy hiểm |
| --- | --- | --- | --- |
| Bến Diều | 01–04 | A · Tổ sáo | Bè nghiêng, thanh quét trên dốc |
| Thung lũng Cối Xay | 05–08 | B · Sau thác mây | Tấm chắn, ván phóng, cánh quay và búa |
| Xưởng Khinh Khí Cầu | 09–12 | C · Vườn neo | Bao cát, giỏ nâng, búa trượt và cửa chớp |
| Hải Đăng Mây | 13–16 | D · Đài ngắm sao | Đá lún, cầu hẹp và búa chắn cú đáp cuối |

- Ở cờ thứ hai mỗi vùng, đường gỗ đi qua cờ thứ ba. Đường tím có khe nhảy. Khi một bạn đến đảo tím, nút xanh của vùng được giữ cho cả đội và búa giảm tốc. Đường bay tắt cần đi qua vòng vàng khi đang giữ vật bay. Nếu hụt vòng, quay lại cờ thứ ba hoặc dùng Esc để thử lại từ cờ của mình.
- Tại 04, 08, 12 và 16, cùng giữ nút xanh và vàng trong 0,85 giây. Đứng một mình có thể kê bao cát lên một nút rồi chạy sang nút kia. Bao rơi được trả về khi không ai cầm. Cổng mở đến hết lượt. Giữ nút xanh vẫn hãm búa cho bạn đi sau. Mỗi người phải tự đáp xuống hải đăng và qua vòng đích.
- Búa chỉ hất người khi va chạm vật lý. Nhịp đánh có thời gian hồi riêng từng nhân vật. Mất tay bám do búa thì thả chuột rồi bấm lại.


| Màn | Số người | Cách qua cầu |
| --- | --- | --- |
| Đảo Mây | 1–4 | 4 cổng gió, chia đường để hãm búa hoặc giữ hai bàn đạp |
| Bến Gỗ | 1–4 | Kê thùng lên nút gần, qua ván tới nút xa |
| Trạm Kéo Mây | 2–4 | Hai người đứng hai nút cùng lúc 0,35 giây |
| Đèo Băng | 2–4 | Phối hợp khóa cầu rồi trượt xuống dốc băng |

Ở các màn có cầu cân bằng, một người có thể giữ cần nghiêng hơn 20,6° thay cho đứng trên nút gần. Nút gần giúp ván bớt nghiêng và kích hoạt đệm phóng bên trái. Nếu rơi xuống sàn hứng, đi theo bậc thang trở về đầu cầu. Sau khi khóa, cầu nằm ngang cho cả đội đi qua. Ba màn có cầu cân bằng dùng chung đoạn cuối gồm cổng, khối nặng và xà đu.

Trong phòng online, vào sảnh game để chủ phòng chọn màn trước khi cả nhóm sẵn sàng. Ở ba màn dùng cờ chung, mỗi trình duyệt lưu cờ đã nhận từ chủ phòng vào `localStorage` theo màn, phiên bản và mã trận. Nếu chủ phòng rời mạng, một thành viên tạo phòng mới trên cùng trình duyệt, chọn đúng màn, chọn **Tiếp tục từ cờ …** rồi mời lại nhóm. Cả đội xuất hiện tại cờ, các cầu trước cờ đã khóa. Vật rời, vận tốc và tay bám được đặt lại. Chơi lại bắt đầu từ đầu. Nếu bộ nhớ bị chặn hoặc gói cờ chưa tới, máy khách có thể thiếu cờ mới nhất.

### Trở lại Đảo Mây

Chơi solo không ghi tiến độ. Khi khách rớt mạng, chọn **Kết nối lại** trong cùng thẻ trình duyệt. Chủ phòng gỡ khớp nối với người đã mất mạng và giữ ghế tới hết trận. Nhận ghế bằng thông tin của thẻ, tên trùng nhau không ảnh hưởng. Khi mất chủ, một khách tạo phòng mới trong thẻ đang chơi rồi chọn **Tiếp tục lượt bị ngắt**. Mỗi người giữ cờ đã xác nhận gần nhất, người mới xuất phát ở 01. Các cổng đã mở và đảo đã tìm được giữ theo đội. Vận tốc, nhịp máy và tay bám được đặt lại.

Chỉ khi đường truyền bị gián đoạn, khách mới lưu thông tin khôi phục vào `sessionStorage`. Chủ động rời, đóng thẻ, kết thúc trận hoặc đổi phiên bản màn có thể khiến lượt cũ không còn dùng được. Bản đồ hiện là phiên bản 3. Nhận lại ghế cần Web Crypto trong ngữ cảnh an toàn như HTTPS hoặc localhost.

### Thêm màn

Khai báo dữ liệu trong `logic/levels/courses.ts`, dùng `crossing` để tạo ván, đệm, sàn hứng và bậc thang. Liên kết trạm với mã thùng và chỉ số cờ mở khóa. Thêm màn vào `courses`, tăng `revision` nếu thay đổi vị trí cờ, thứ tự vật thể hoặc luật khóa. `validateLevel` kiểm tra mã trùng, liên kết và sắp xếp theo mã để chủ phòng và khách đọc cùng thứ tự. Khung màn hiện còn yêu cầu một cổng, bàn đạp và xà đu. Khi thêm loại vật thể, cập nhật đồng thời phần dựng vật lý, đóng gói trạng thái và lớp vẽ.

## Cấu trúc

```text
src/games/lat-dat/
  logic/
    physics.ts            # Nạp Rapier (WASM), nhóm va chạm cho từng người chơi
    math.ts               # Vector/quaternion cho bộ điều khiển
    ragdoll/              # anatomy (dùng chung với renderer), body, pilot, drive (PD),
                          # balance, stride, arms, grab, recovery, twist, control
    levels/               # cloud-isle (bộ mẫu), courses, build, bridge, mechanisms, progress
                          # cloud-route, cloud-paths, personal-flags, flight, machines
                          # cloud-hazards (búa), cloud-relays (cổng và bàn đạp)
                          # placement, scenery, scenery-colliders, seeded
    look.ts (+ look.test.ts), actions.ts, snapshot.ts, cloud-snapshot.ts, rules.ts (+ rules.test.ts)
  client/
    Game.tsx              # Vòng lặp, runtime, overlay
    progress-store.ts     # Đọc và lưu cờ chung
    return-seat.ts        # Nhận lại ghế của người chơi
    cloud-recovery.ts     # Khôi phục lượt Đảo Mây bị ngắt
    components/route-hint.ts # Gợi ý theo nhánh và trạng thái cổng
    controls/             # mouse-look (pointer lock), keyboard, input-sender (khách ~30 Hz)
    rendering/
      renderer.ts         # Chỉ điều phối lớp vẽ, camera, chất lượng
      quality.ts          # Preset đồ hoạ thấp/vừa/cao (localStorage `lat-dat:quality`)
      lighting.ts, post-processing.ts, camera-rig.ts, camera-obstacles.ts, interpolation.ts, nameplates.ts
      arena/              # palette (bảng màu chung), islands, architecture, airways,
                          # foliage, decor, signs, landmarks, sky, noise
      props/              # props (ghép, giữ thứ tự snapshot), crate, weight, swing, door, pad, crossing, cloud-gear
      characters/doll/    # body, doll-mesh, sculpt, reach-preview, material, face, hair, hats, outfit
      effects/            # effects (điều phối), particles, dust, grip, checkpoint-burst
    components/           # Preparation, Customizer, wardrobe, DollPreview, preview-lineup, CoursePicker, PauseMenu, FinishScreen, PerfOverlay (F3)
    audio/sfx.ts          # Âm thanh tổng hợp bằng Web Audio, không có file
public/games/lat-dat/cover-{640,1280}.webp   # Ảnh chụp từ chính game
```

## Kỹ thuật

- **Vật lý**: `@dimforge/rapier3d-compat`, có WASM nhúng sẵn. Chỉ chủ phòng và máy chơi một mình gọi `initPhysics()`; máy khách không chạy vật lý.
- **Ragdoll**: gồm 11 khối nối bằng khớp cầu và bản lề. Các chi va chạm với thân và người chơi khác. Chỉ tắt va chạm ở các cặp nối trực tiếp có phần giao nhau theo thiết kế. Vai vẫn va chạm với ngực. Một lò xo giữ hông ở độ cao đứng khi bên dưới có nền, còn lực xoắn PD giữ hông và ngực thẳng. Lực này bị giới hạn nên va đập vẫn làm ngã được, và yếu đi khi đang ở trên không hoặc đang treo. Chân đánh nhịp đi theo kiểu thủ tục.
- **Khớp**: gối và khuỷu là bản lề (`revolute`) quanh trục ngang, có giới hạn: gối [0; 2,4] rad, khuỷu [−2,5; 0,5]. Phần dư 0,5 rad ở khuỷu là cần thiết để đu người qua mép. Vai, hông, cổ là khớp cầu. Đầu chỉ quay theo camera tối đa ±1,1 rad so với hướng thân.
- **Dáng đi**: tốc độ 2,8 m/s, tăng tốc vừa phải, phanh mềm nên dừng còn trượt nhẹ, quay người chậm. Hông lắc trái phải theo nhịp bước (ngực lắc ngược nhẹ), thân ngả trước theo tốc độ. Tay không bấm thì buông thõng: PD yếu kéo xuống và đung đưa ngược pha chân cùng bên. Các hằng số nằm ở đầu `stride.ts`, `balance.ts`, `arms.ts` để chỉnh tay.
- **Tay**: một lò xo kéo bàn tay về điểm trước vai theo hướng nhìn, phản lực dồn vào ngực. Khi đang bám, lò xo cứng hơn nên kéo chuột xuống sẽ nâng cả thân lên. Khi bấm W lúc đang đu lên, điểm đích của tay bị đảo ra sau để thân vượt qua mép. Khi hông đã ở trên gờ cố định và tay thấp hơn mặt gờ, nhân vật tự nhả tay để hoàn tất bước leo.
- **Mạng**: chủ phòng chạy 60 bước/giây và gửi snapshot 20 lần/giây. View giống nhau cho mọi người (`publicView`). Mỗi khối dùng 4 số nguyên gồm 3 tọa độ theo cm và một mã xoay 35 bit. Mã xoay lưu ba thành phần nhỏ hơn của quaternion, khôi phục thành phần lớn nhất từ độ dài đơn vị. Đảo Mây chỉ truyền biến đổi của vật bay đã rời giá. Máy khách khôi phục các vật đang đỗ từ cấu hình màn trước khi nội suy. Khách giải mã trước khi nội suy theo cung ngắn. Khách nội suy trễ 110 ms. Khách gửi hướng di chuyển khoảng 30 lần/giây khi thay đổi và gửi ngay khi bấm hoặc nhả tay. Mỗi lệnh có số thứ tự. Khi hồi sinh, bỏ nội suy qua điểm dịch chuyển.
- **Phục hồi** sau va đập gồm chao người trong 0,26 giây hoặc ngã, chờ ổn định 0,15 giây rồi tăng lực dựng thân trong ít nhất 0,55 giây. Khi đang treo, ưu tiên bám tay. Trên băng, giảm lực điều hướng và ma sát.
- **Nhân vật** dùng lưới da biến dạng theo xương. So với mẫu gốc, tay dài thêm 38%, chân ngắn đi 24%, đầu hiển thị ở tỉ lệ 1,36. Hông thấp hơn khoảng 20 cm. Tâm hai khớp háng cách nhau 34 cm. Bán kính đùi phải đủ nhỏ để hai chân không dính khi Blender tạo lại lưới. `anatomy.ts` tách tư thế gốc của lưới da khỏi tư thế vật lý, đồng bộ chiều dài chi và điểm bám với khung xương hiển thị.
- **Ngoại hình**: chọn trong sảnh (`Options`): màu da/tóc/áo/quần, kiểu tóc, khuôn mặt, mũ, trang phục. Lưu ở localStorage khoá `lat-dat:look`, gửi cho chủ phòng bằng action `look` và hiển thị qua view. `face`, `hat`, `outfit` là khoá thêm sau: `parseLook` điền 0 khi thiếu nên look đã lưu từ bản cũ vẫn hợp lệ.
- **Cảnh và ánh sáng**: `RoomEnvironment` (PMREM), hemisphere kem/lilac, mặt trời đổ bóng mềm đi theo người chơi và đèn ngược sáng làm nổi viền búp bê. Bầu trời gradient, biển mây là một `InstancedMesh`, thêm hai lớp sương trôi dưới đảo. Hậu kỳ: GTAO → bloom ngưỡng cao → tone mapping Neutral → vignette nhẹ.
- **Chất lượng** có ba mức Thấp, Vừa và Cao trong menu tạm dừng. Game giữ nguyên mức đã chọn, mặc định Vừa với pixel ratio 1,25. GTAO chỉ bật ở Cao. Bóng dùng PCF thường. Hoa, sỏi, đèn lồng và đảo xa không đổ bóng. Bấm F3 để xem FPS trung bình của 60 khung hình gần nhất, số draw call và tam giác. Giá trị cũ `lat-dat:ao` = `off` được hiểu là Thấp.
- **Giữ FPS khi đông người**: tóc, mũi, mũ và phụ kiện của mỗi búp bê được gộp theo ổ gắn (`merge-clay.ts`); diều, dù, cánh lượn (`sail-fleet.ts`) và đèn cổng (`gate-lights.ts`) vẽ theo instance. Mesh thường, mesh instance và mesh có xương không dùng chung material, kể cả material đổ bóng, vì Three.js sẽ tra lại shader mỗi khung hình. Vật đục được vẽ từ gần đến xa. Cảnh tĩnh gọi `freeze` và chia lát theo trục z để bỏ phần ngoài tầm nhìn. Khi sửa phần vẽ, so số draw call và tam giác bằng F3 tại cùng một vị trí.

## Phong cách đồ hoạ

Học *nguyên tắc* thẩm mỹ của dòng game ragdoll như Human: Fall Flat, không dùng lại nhân vật hay tài sản nào:

- **Không texture**: bề mặt tô màu phẳng (vertex color hoặc màu material), chi tiết thể hiện bằng hình khối và AO. Không thêm texture lốm đốm.
- **Màu có vai trò**: cảnh nền dùng `SCENERY` (pastel giảm bão hoà); thứ người chơi đẩy, kéo, nhấn, đu dùng `INTERACTIVE` (màu đậm), cả hai trong `arena/palette.ts`. Không hard-code mã màu rải rác.
- **Low-poly, flat-shaded** cho đá, cây, trang trí; búp bê giữ bề mặt mịn.
- **Va chạm trong màn** dùng bố cục chung trong `logic/levels/scenery.ts` và `placement.ts`. Các mức đồ họa có cùng vị trí vật cản. `scenery-colliders.ts` dùng khối hình đơn giản cho cây, bụi, đá, biển, cột cờ, tháp, viền cổng đích và các vật trang trí cứng. Cỏ mềm, vải cờ, hiệu ứng và đảo xa ngoài đường chơi không chặn người. Rapier dùng phát hiện va chạm liên tục cho nhân vật và vật thể động.
- **Hiệu ứng chỉ suy ra từ view** (`effects/`): bụi khi chân tiếp đất mạnh, vòng sáng ở tay đang bám (`grip`), pháo giấy khi cắm cờ. Không ghi ngược vào state.

## Kiểm tra

- Khi đổi tỷ lệ gốc, dựng lại nhân vật bằng `node scripts/lat-dat/build-models.mjs <đường-dẫn-blender> doll`. Script cập nhật cả `doll.glb` và `model-version.ts`. Bài kiểm thử `doll-mesh.test.ts` đọc chính file này, kiểm tra khoảng trống giữa hai chân ở năm độ cao.

- `npx vitest run src/games/lat-dat src/games/snapshot-budget.test.ts`: kiểm tra đứng vững 5 giây, đi theo hướng camera, nhảy, bám rồi leo lên gờ, kéo thùng, hồi sinh, nút nhấn mở/đóng cổng, kết thúc trận, khóa cầu, đệm phóng, lưu và khôi phục cờ khi mất gói, kiểm tra input và kích thước snapshot 4 người.
- Chơi thử bằng `pnpm dev` tại `/play/?game=lat-dat&mode=local`. Ở môi trường dev mọi chế độ đều mở; khi triển khai thật, admin cần bật game ở `/setting`.

## Giới hạn hiện tại

- Chưa hỗ trợ cảm ứng hay tay cầm.
- Khách thấy chính mình trễ khoảng một vòng mạng cộng 110 ms đối với chuyển động thân. Tay có phản hồi hình ảnh trước khi nhận xác nhận, còn chủ phòng quyết định điểm bám và lực kéo.
- Tham số điều khiển mới được tinh chỉnh qua test mô phỏng, cảm giác khi chơi thật (độ nhạy chuột, lực tay, đoạn đu xà) cần thử tay để điều chỉnh tiếp.
