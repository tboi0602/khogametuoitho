# Lật Đật

Game giải đố vật lý ragdoll, cùng thể loại với Human: Fall Flat. Nhân vật, màn chơi, hình ảnh và âm thanh đều tự làm, không dùng tài sản của game gốc. Chơi một mình hoặc online 2–4 người, chỉ hỗ trợ bàn phím và chuột.

## Cách chơi

- W A S D để đi, Space để nhảy, di chuột để nhìn. Click vào màn hình để khoá chuột, Esc để tạm dừng.
- Giữ chuột trái hoặc phải để vươn tay trái hoặc phải. Tay chạm vào gì thì bám vào đó: tường, thùng, xà, cả người chơi khác.
- Tay vươn theo hướng camera, nên nhìn lên là giơ tay lên. Khi đang bám, kéo chuột xuống và giữ W để đu người lên qua mép.
- Rơi xuống dưới `killY` thì quay lại lá cờ xa nhất mà cả nhóm đã tới. Trận kết thúc khi mọi người còn trong phòng đều đã qua cổng mây.

Màn "Đảo Mây" (`logic/levels/cloud-isle.ts`) gồm 5 đoạn: nhảy qua khe, leo gờ 1,6 m, kéo thùng để leo tường 3,2 m, đè nút để mở cổng (dùng khối nặng hoặc để một người đứng lên), rồi đu xà qua vực.

## Cấu trúc

```text
src/games/lat-dat/
  logic/
    physics.ts            # Nạp Rapier (WASM), nhóm va chạm cho từng người chơi
    math.ts               # Vector/quaternion cho bộ điều khiển
    ragdoll/              # anatomy (dùng chung với renderer), body, pilot, drive (PD),
                          # balance, stride, arms, grab, control (+ control.test.ts)
    levels/               # cloud-isle (dữ liệu), build (dựng world), mechanisms (nút nhấn, cổng)
    look.ts (+ look.test.ts), actions.ts, snapshot.ts, rules.ts (+ rules.test.ts)
  client/
    Game.tsx              # Vòng lặp, runtime, overlay
    controls/             # mouse-look (pointer lock), keyboard, input-sender (khách ~30 Hz)
    rendering/
      renderer.ts         # Chỉ điều phối lớp vẽ, camera, chất lượng
      quality.ts          # Preset đồ hoạ thấp/vừa/cao (localStorage `lat-dat:quality`)
      lighting.ts, post-processing.ts, camera-rig.ts, interpolation.ts, nameplates.ts
      arena/              # palette (bảng màu chung), placement (chừa lối đi), islands, architecture,
                          # foliage, decor, signs, landmarks, sky, noise
      props/              # props (ghép, giữ thứ tự snapshot), crate, weight, swing, door, pad
      characters/doll/    # body (lắp ráp), parts (hình từng khối), proportions, material, face, hair, hats, outfit
      effects/            # effects (điều phối), particles, dust, grip, checkpoint-burst
    components/           # PauseMenu, FinishScreen, Customizer, DollPreview, PerfOverlay (F3)
    audio/sfx.ts          # Âm thanh tổng hợp bằng Web Audio, không có file
public/games/lat-dat/cover-{640,1280}.webp   # Ảnh chụp từ chính game
```

## Kỹ thuật

- **Vật lý**: `@dimforge/rapier3d-compat`, có WASM nhúng sẵn. Chỉ chủ phòng và máy chơi một mình gọi `initPhysics()`; máy khách không chạy vật lý.
- **Ragdoll**: gồm 11 khối nối bằng khớp cầu. Một lò xo giữ hông ở độ cao đứng khi bên dưới có nền, còn lực xoắn PD giữ hông và ngực thẳng. Lực này bị giới hạn nên va đập vẫn làm ngã được, và yếu đi khi đang ở trên không hoặc đang treo. Chân đánh nhịp đi theo kiểu thủ tục.
- **Khớp**: gối và khuỷu là bản lề (`revolute`) quanh trục ngang, có giới hạn: gối [0; 2,4] rad, khuỷu [−2,5; 0,5]. Phần dư 0,5 rad ở khuỷu là cần thiết để đu người qua mép. Vai, hông, cổ là khớp cầu. Đầu chỉ quay theo camera tối đa ±1,1 rad so với hướng thân.
- **Dáng đi**: tốc độ 2,8 m/s, tăng tốc vừa phải, phanh mềm nên dừng còn trượt nhẹ, quay người chậm. Hông lắc trái phải theo nhịp bước (ngực lắc ngược nhẹ), thân ngả trước theo tốc độ. Tay không bấm thì buông thõng: PD yếu kéo xuống và đung đưa ngược pha chân cùng bên. Các hằng số nằm ở đầu `stride.ts`, `balance.ts`, `arms.ts` để chỉnh tay.
- **Tay**: một lò xo kéo bàn tay về điểm trước vai theo hướng nhìn, phản lực dồn vào ngực. Khi đang bám, lò xo cứng hơn nên kéo chuột xuống sẽ nâng cả thân lên. Khi bấm W lúc đang đu lên, điểm đích của tay bị đảo ra sau để thân vượt qua mép.
- **Mạng**: chủ phòng chạy 60 bước/giây và gửi snapshot 20 lần/giây. View giống nhau cho mọi người (`publicView`). Mỗi khối gồm 7 số nguyên (vị trí theo cm, quaternion × 1000). Khách nội suy trễ 110 ms. Input của khách chỉ gửi khi thay đổi, tối đa khoảng 30 lần/giây.
- **Nhân vật**: búp bê khớp cầu, gồm mỗi khối vật lý một mesh cứng gắn vào "xương" chép đúng transform của khối đó (`characters/doll/parts.ts`). Không skinning nên tay chân không bao giờ giãn: mỗi đoạn chi là capsule có hai đầu tròn đặt tâm đúng tại tâm khớp, hai đoạn kề nhau cùng bán kính, nên gập góc nào cũng liền. Hình vẽ to hơn collider, còn `anatomy.ts` giữ nguyên. Màu theo "slot" (da, áo, tay áo, cẳng tay, quần, giày), mỗi slot một `clayMaterial` (Standard + viền sáng). Quần yếm, khăn, áo khoác là vỏ hình học riêng nên mép màu luôn sắc. Mặc định là búp bê màu kem, mắt chấm, không tóc. Mặt là decal canvas trên xương đầu, có chớp mắt và mặt "hoảng" khi rơi nhanh.
- **Ngoại hình**: chọn trong sảnh (`Options`): màu da/tóc/áo/quần, kiểu tóc, khuôn mặt, mũ, trang phục. Lưu ở localStorage khoá `lat-dat:look`, gửi cho chủ phòng bằng action `look` và hiển thị qua view. `face`, `hat`, `outfit` là khoá thêm sau: `parseLook` điền 0 khi thiếu nên look đã lưu từ bản cũ vẫn hợp lệ.
- **Cảnh và ánh sáng**: `RoomEnvironment` (PMREM), hemisphere kem/lilac, mặt trời đổ bóng mềm đi theo người chơi và đèn ngược sáng làm nổi viền búp bê. Bầu trời gradient, biển mây là một `InstancedMesh`, thêm hai lớp sương trôi dưới đảo. Hậu kỳ: GTAO → bloom ngưỡng cao → tone mapping Neutral → vignette nhẹ.
- **Chất lượng**: preset Thấp/Vừa/Cao trong menu tạm dừng (pixel ratio, cỡ shadow map, AO, bloom, mật độ trang trí). Mặc định là Vừa (không GTAO, pixel ratio 1,25); GTAO chỉ bật ở Cao. Bóng dùng PCF thường; hoa, sỏi, đèn lồng, đảo xa không đổ bóng. Bấm F3 trong trận để xem FPS, số draw call và tam giác. Nếu người chơi chưa tự chọn mà khung hình dưới 40 fps khoảng 3 giây, renderer tự hạ một bậc. Giá trị cũ `lat-dat:ao` = `off` được hiểu là Thấp.

## Phong cách đồ hoạ

Học *nguyên tắc* thẩm mỹ của dòng game ragdoll như Human: Fall Flat, không dùng lại nhân vật hay tài sản nào:

- **Không texture**: bề mặt tô màu phẳng (vertex color hoặc màu material), chi tiết thể hiện bằng hình khối và AO. Không thêm texture lốm đốm.
- **Màu có vai trò**: cảnh nền dùng `SCENERY` (pastel giảm bão hoà); thứ người chơi đẩy, kéo, nhấn, đu dùng `INTERACTIVE` (màu đậm), cả hai trong `arena/palette.ts`. Không hard-code mã màu rải rác.
- **Low-poly, flat-shaded** cho đá, cây, trang trí; búp bê giữ bề mặt mịn.
- **Trang trí chỉ để nhìn**: không có collider, phải qua `placement.ts` để không chắn lối đi, biển báo, cờ, câu đố. Kiến trúc (cổng xếp đá, khung xà buộc thừng) chỉ được nhô khỏi hộp va chạm vài cm.
- **Hiệu ứng chỉ suy ra từ view** (`effects/`): bụi khi chân tiếp đất mạnh, vòng sáng ở tay đang bám (`grip`), pháo giấy khi cắm cờ. Không ghi ngược vào state.

## Kiểm tra

- `npx vitest run src/games/lat-dat src/games/snapshot-budget.test.ts`: kiểm tra đứng vững 5 giây, đi theo hướng camera, nhảy, bám rồi leo lên gờ, kéo thùng, hồi sinh, nút nhấn mở/đóng cổng, kết thúc trận, kiểm tra input, và kích thước snapshot 4 người.
- Chơi thử bằng `pnpm dev` tại `/play/?game=lat-dat&mode=local`. Ở môi trường dev mọi chế độ đều mở; khi triển khai thật, admin cần bật game ở `/setting`.

## Giới hạn hiện tại

- Chưa hỗ trợ cảm ứng hay tay cầm.
- Khách thấy chính mình trễ khoảng một vòng mạng cộng 110 ms vì không có dự đoán phía client.
- Tham số điều khiển mới được tinh chỉnh qua test mô phỏng, cảm giác khi chơi thật (độ nhạy chuột, lực tay, đoạn đu xà) cần thử tay để điều chỉnh tiếp.
