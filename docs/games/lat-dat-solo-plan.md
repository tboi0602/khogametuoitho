# Lật Đật — Kế hoạch chế độ SOLO

**Kế hoạch đã được duyệt ngày 26/12/2026.** Phần 1 mô tả mã trước khi triển khai. Các con số là mốc cân bằng ban đầu. Xem [hướng dẫn và cấu trúc hiện tại](lat-dat.md#solo).

> Đây là kế hoạch ban đầu. Theo yêu cầu cập nhật, game chỉ còn SOLO online 2–10 người. Cả 3 đấu trường mở rộng theo số người. Chủ phòng chọn mức máu và số ván cần thắng. Mỗi map dùng một bộ 10 món riêng, bày ở nhiều điểm một lần đầu ván. Đồ hiếm ở cuối đường leo, tủ kính chỉ chứa đồ tốt tại hai điểm thấp. Các mục bên dưới về giữ màn cũ, giới hạn 4 người và thả đồ theo thời gian đã hết hiệu lực.

## 1. Những gì có thể dùng lại

| Phần đã kiểm tra | Hiện trạng | Hệ quả cho SOLO |
| --- | --- | --- |
| [Đăng ký game](../../src/games/lat-dat/index.ts) và [chọn màn](../../src/games/lat-dat/client/components/CoursePicker.tsx) | `CoursePicker` nhận quyền sửa từ sảnh. `freshCourse` chỉ giữ mã màn và `course()` trả về Đảo Mây khi không nhận ra mã. | Chọn chế độ trước khi gọi bộ chọn màn. Dữ liệu SOLO phải giữ được qua lưu cài đặt, chơi lại và về sảnh. |
| [Luật vượt chướng ngại vật](../../src/games/lat-dat/logic/rules.ts) và [dựng màn](../../src/games/lat-dat/logic/levels/build.ts) | Màn có cờ, đích, cửa, bàn đạp và xà. Rơi sẽ hồi sinh. Mọi người tới đích thì kết thúc. | Tạo luật và mô tả đấu trường riêng. Giữ nguyên Đảo Mây, Bến Gỗ, Trạm Kéo Mây, Đèo Băng và dữ liệu cờ của chúng. |
| [Nhân vật](../../src/games/lat-dat/logic/ragdoll/body.ts), [tay](../../src/games/lat-dat/logic/ragdoll/arms.ts), [điểm bám](../../src/games/lat-dat/logic/ragdoll/grab.ts) | 11 khối Rapier, hai tay bám bằng khớp cầu, có thể leo và kéo người. Lệnh hiện tại có bám, buông, thoát, hồi sinh và đổi ngoại hình. | Giữ dáng đi, ngoại hình, leo mép và phím E. Bổ sung điểm cầm cán, lực vung và ném riêng cho SOLO. Cần phân biệt cầm vũ khí với đang đu để tránh kích hoạt lực leo khi đánh. |
| [Búa Đảo Mây](../../src/games/lat-dat/logic/levels/cloud-hazards.ts) và [phục hồi](../../src/games/lat-dat/logic/ragdoll/recovery.ts) | Búa kiểm tra tiếp xúc, gỡ bám và đẩy toàn thân. Nhân vật đã biết chao, ngã và đứng dậy. | Dùng cùng cách xác nhận va chạm và truyền lực. Thời gian choáng, máu và nguồn đòn thuộc SOLO. |
| [Màn chơi](../../src/games/lat-dat/client/Game.tsx), [renderer](../../src/games/lat-dat/client/rendering/renderer.ts), [nhãn tên](../../src/games/lat-dat/client/rendering/nameplates.ts) | Three.js đã có camera, búp bê, bầu trời, ánh sáng và mức chất lượng. Đồ đạc theo thứ tự cố định. Nhãn tên tắt kiểm tra chiều sâu. | Ghép cảnh SOLO theo mã vật thể động. Kiểm tra che khuất cả tên và HP của địch để chỗ trốn có tác dụng. |
| [Phòng](../../src/app/play/PlayClient.tsx) và [runtime](../../src/core/game/runtime.ts) | Lật Đật đăng ký P2P, 2–4 người online và một người local. Chủ phòng chạy 60 bước/giây, gửi 20 bản trạng thái/giây. Khách gửi thao tác và nội suy. | Giữ mã game, kết nối, thông báo mạng và quyền của chủ phòng. Tận dụng `onMatchEnd`, `onNextRound`, `onOpenLounge` và `awayPlayerIds`. |

## 2. Lựa chọn bạn đã xác nhận

- Chơi online 2–4 người, mỗi người một phe. Chơi một mình vẫn là vượt chướng ngại vật.
- Giữ chuột trái hoặc phải để cầm bằng tay tương ứng, rê chuột để vung, nhấn **F** để ném và nhả chuột để thả. Giữ WASD, Space và E như hiện tại.
- Người đầu tiên thắng **3 ván** thắng cả trận. Tỷ số thuộc về từng người, số ván không cố định. Sau trận có thể chơi lại hoặc đổi map.
- Khi cầm hai món, F ném món vừa nhặt gần nhất và giữ món còn lại. Nếu hai tay cùng cầm một món, cả hai buông món đó để ném một lần.
- Khi những người cuối cùng cùng bị loại trong một bước vật lý, ván hòa, không cộng điểm và đấu lại ván đó.
- Khi khách mất mạng giữa ván, giữ nhân vật trên sân và vẫn tính sát thương. Nếu kết nối lại khi còn sống, người chơi điều khiển tiếp đúng nhân vật đó.

## 3. Tổ chức mã dự kiến

Các đường dẫn dưới đây tính từ `src/games/lat-dat/`. Viết kiểm thử cạnh từng module.

| Trách nhiệm | Nơi dự kiến | Hợp đồng |
| --- | --- | --- |
| ModeManager | `logic/mode.ts`, `client/components/ModePicker.tsx`, điểm vào game | Đọc chế độ và mã map, kiểm tra cấu hình trước khi chọn giao diện và luật. Cấu hình cũ chỉ có `map` tiếp tục chơi vượt chướng ngại vật. Chế độ SOLO chỉ nhận mã đấu trường hợp lệ, bỏ thông tin khôi phục cờ. |
| Vòng đấu | `logic/solo/rules.ts`, `logic/solo/round.ts` | Một bộ `RealtimeGameRules` riêng quản lý giai đoạn, người còn sống, lý do loại và kết quả. Dùng đồng hồ mô phỏng của chủ phòng. |
| HealthSystem và RingOutZone | `logic/solo/health.ts`, `logic/solo/ring-out.ts` | Quản lý HP, miễn sát thương, choáng, nguồn đòn và kiểm tra độ cao hông so với `killY` của đấu trường. |
| ItemWeaponData và cầm ném | `logic/solo/items.ts`, `logic/solo/handling.ts` | Thông số, hình va chạm, điểm cầm, chủ sở hữu, thao tác nhặt, vung, buông và ném. |
| MomentumCombatSystem | `logic/solo/combat.ts` | Đọc tiếp xúc Rapier, tính vận tốc tại điểm chạm, lọc đòn, tính sát thương và lực hất. |
| RandomItemSpawner | `logic/solo/spawner.ts` | Dùng nguồn ngẫu nhiên do runtime truyền vào. Chọn loại, vị trí, thời điểm báo trước và thu hồi vật thể. |
| Đấu trường | `logic/solo/maps/`, `logic/solo/build-arena.ts` | Mỗi map một cấu hình gồm mã, phiên bản, địa hình, chỗ khuất, vật chắn, cơ cấu động, điểm xuất phát, điểm rơi đồ và ngưỡng loại. Cùng một dữ liệu cho Rapier, camera và hình vẽ. |
| Đồng bộ | `logic/solo/actions.ts`, `logic/solo/snapshot.ts`, `client/rendering/solo-interpolation.ts` | Tái sử dụng đóng gói tư thế, nhịp gửi và bộ đệm chung. Thêm mã vật phẩm và sự kiện va chạm. |
| Trình bày | `client/SoloGame.tsx`, `client/components/`, `client/rendering/arena/solo/`, `client/rendering/weapons/`, `client/rendering/effects/` | Tách giao diện, môi trường, vũ khí và hiệu ứng. Tái sử dụng phần chung của camera, búp bê, ánh sáng, chất lượng và giải phóng tài nguyên. Renderer chỉ đọc trạng thái. |

Dùng bộ chọn màn hiện tại cho vượt chướng ngại vật. SOLO có thẻ chọn map riêng, hiển thị địa hình và điểm nguy hiểm. Khách xem lựa chọn của chủ phòng. Khi chuyển chế độ hoặc mở chơi một mình, kiểm tra lại cấu hình đã lưu để tránh vào sai màn. Đổi chữ “Solo” đang chỉ chơi một mình trong danh mục và trang giới thiệu thành “Chơi một mình” để dành “SOLO” cho đối kháng.

## 4. Luồng trận và đồng bộ

1. **Vào trận.** Chủ phòng chọn SOLO và một trong ba đấu trường. Người chơi xuất phát cách đều khu tranh chấp, quay về sân. Chờ các máy đang kết nối báo tải xong và vào điều khiển rồi đếm 3–2–1 theo đồng hồ của chủ phòng. Trước giờ đấu chỉ cho xoay nhìn. Cho phép chủ phòng về sảnh nếu có người kẹt lúc tải.
2. **Giao tranh.** Mỗi người có 100 HP đầu ván. Bám, kéo và thoát bằng E vẫn hoạt động. Người tay không có thể kéo đối thủ rơi vực. Sát thương HP đến từ vật phẩm. Menu SOLO bỏ nút hồi sinh và chủ phòng từ chối lệnh hồi sinh kể cả khi máy khách gửi trực tiếp.
3. **Loại người.** Sau mỗi bước vật lý, thu thập mọi va chạm hợp lệ rồi chốt tất cả người bị loại cùng lúc. Hông xuống dưới `killY` thì bị loại ngay dù còn đầy máu. Đề xuất đặt ngưỡng thấp hơn mặt sàn chơi thấp nhất 5 m, vẫn cho bám mép nếu tay còn với tới. HP về 0 cũng bị loại ngay. Nếu hai điều kiện trùng bước, ghi nhận rơi vực. Gỡ khớp bám, thả đồ, loại thân khỏi va chạm và chuyển sang xem người còn sống.
4. **Kết quả ván.** Còn một người thì cộng 1 điểm cho người đó. Nếu không còn ai thì hòa, giữ nguyên tỷ số và đấu lại. Hiển thị người thắng, tỷ số và nguyên nhân của lần loại cuối. Phân biệt “An hạ Bình bằng ống sắt”, “An hất Bình khỏi đảo” và “Bình tự rơi khỏi đảo”. Chỉ ghi công đẩy khi có lực tác động từ đối thủ trong 3 giây trước khi rơi, kể cả kéo rồi buông. Hủy ghi công nếu nạn nhân đã đứng vững trở lại. Trong ván đông người, người sống cuối và người tung đòn cuối có thể khác nhau.
5. **Ván tiếp.** Sau 4 giây xem kết quả, đặt lại nhân vật, máu, đồ, đồng hồ và vật lý trên cùng map. Duy trì tỷ số theo mã người chơi và cùng `matchId`. Đổi số lượt nội bộ kể cả khi đấu lại ván hòa để loại lệnh và hình ảnh cũ. Ví dụ tỷ số 2–2–1, ván hòa vẫn là 2–2–1, người đang có 1 điểm thắng tiếp thì thành 2–2–2.
6. **Kết trận.** Chỉ khi một người đạt 3 điểm mới đóng băng kết quả, báo `onMatchEnd` đúng một lần và hiện bảng xếp hạng. Chủ phòng chọn **Chơi lại** qua `onNextRound` để mở trận mới cùng map, tỷ số về 0, hoặc **Đổi map** qua `onOpenLounge` để về sảnh cùng mã phòng. Khách xem kết quả và chờ chủ phòng.

### Kết nối và hiệu năng

- Vắng giữa ván thì chủ phòng ngừng áp dụng lệnh cũ, đưa điều khiển về trung tính, giữ nguyên vị trí vật lý, HP và điểm. Người đã bị loại chỉ xem khi nối lại. Dùng tín hiệu vắng mặt của phòng, tránh dựa riêng vào danh sách ghế còn giữ. Nối lại nhận trạng thái đầy đủ và đồng bộ lại số thứ tự lệnh.
- Đề xuất chỉ xếp người đang kết nối vào ván mới, giữ điểm người vắng. Nếu còn dưới hai người, chờ nối lại hoặc chủ phòng đưa nhóm về sảnh, tránh tự cộng điểm. Chủ phòng rời hẳn thì phòng P2P đóng theo cơ chế hiện tại.
- Chủ phòng quyết định va chạm, vận tốc, sinh đồ, HP, thắng thua. Máy khách chỉ gửi thao tác. Dùng `createSendGate` cho thay đổi điều khiển, gửi F ngay, có số thứ tự để giữ phím hoặc gửi lại không ném món thứ hai. Không thêm dự đoán vật lý riêng.
- Bản trạng thái chứa mã và phiên bản map, lượt, giai đoạn, đồng hồ, tỷ số, tư thế, HP, tay cầm, vật phẩm, cầu chuyển động, vòng báo đồ và kết quả. Dùng `createSnapshotBuffer`, nội suy theo mã vật phẩm, bỏ nội suy qua lượt mới, khi biến mất hoặc tái xuất hiện. Giữ kết quả trong các bản cập nhật tiếp theo. Lặp sự kiện ngắn có mã riêng để chịu được mất gói, mỗi máy chỉ phát hiệu ứng một lần.
- Kiểm tra gói gửi thực tế lúc 4 người, đủ đồ và nhiều hiệu ứng nằm trong giới hạn 16.000 byte của kênh nhanh. Giữ bài kiểm tra dưới 4.500 byte hiện có cho màn vượt chướng ngại vật. Dọn vật thể, khớp, tài nguyên WebGL, bộ nghe phím và vòng lặp khi đổi trận hoặc thoát.

## 5. Thông số chiến đấu đề xuất

**100 HP** mỗi ván. Ngưỡng `minImpactVelocity` là **3,2 m/s**. Miễn trúng đòn `hitCooldown` **0,35 giây** mỗi nạn nhân. Một cú đánh trúng nhiều bộ phận chỉ tính một lần. Không tính tiếp khi vũ khí vẫn đang tì vào người, kể cả khi hết thời gian miễn đòn.

- Trước bước vật lý, lưu vận tốc tịnh tiến và góc của vũ khí và các phần cơ thể. Sau bước vật lý, dùng điểm tiếp xúc Rapier để tính tốc độ tương đối theo hướng hai bề mặt đang tiến vào nhau, kể cả chuyển động quay ở đầu gậy. Chỉ xét vật được vung hoặc ném, bỏ qua chạm người cầm, vật mới sinh và va quệt nhẹ. Dùng phát hiện va chạm liên tục cho đồ ném.
- Với tốc độ va chạm hợp lệ `v`, động lượng `p = v × mass`. Sát thương làm tròn từ `min(maxDamage, baseDamage + p × momentumMultiplier)`. Mục tiêu tăng tốc hất ngang theo hướng đánh là `min(12, knockbackForce × (0,45 + p / 20))` m/s. Tính phần lực Rapier đã truyền để tránh cộng hai lần. Phân bổ xung lực theo khối lượng từng phần cơ thể, có lực nâng nhỏ cho cú hất mạnh.
- Khi lực hất đạt 6 m/s, đề xuất choáng 0,25–0,45 giây theo lực đánh, giảm lực giữ thăng bằng, ngắt bám và dùng lại quá trình đứng dậy. Thanh HP bản thân trên HUD, HP đối thủ trên đầu khi nhìn thấy. Số sát thương nảy, hạt tại điểm chạm và rung camera nhẹ theo lực đánh. Chỉ làm mượt phần hiển thị HP.
- Khi vung, giới hạn mô-men xoay theo món để búa nặng lấy đà chậm hơn gậy. Khi ném, gỡ khớp của đúng món, giữ quán tính tay và cộng tốc độ theo hướng nhìn với mốc 10 m/s nhân hệ số ném. Giới hạn vận tốc cuối và chặn tay vừa ném bám lại tới khi nhả chuột. Đánh dấu tay sẽ ném trên HUD.

| Vật phẩm | Vai trò | Sát thương gốc | Khối lượng (kg) | Hệ số quán tính | Lực hất | Hệ số ném | Sát thương tối đa | Tỷ lệ |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Đá nhỏ | Ném nhanh | 6 | 0,8 | 1,10 | 1,6 | 1,45 | 22 | 20% |
| Gạch | Ném vừa | 9 | 1,5 | 1,00 | 2,2 | 1,15 | 29 | 15% |
| Thùng gỗ | Đồ cồng kềnh | 7 | 3,0 | 0,65 | 3,8 | 0,80 | 28 | 9% |
| Tảng đá lớn | Ném nặng | 14 | 5,0 | 0,80 | 3,5 | 0,65 | 42 | 6% |
| Gậy gỗ | Cận chiến | 8 | 1,3 | 1,00 | 2,8 | 1,00 | 24 | 17% |
| Ống sắt | Cận chiến | 12 | 2,5 | 1,10 | 3,2 | 0,90 | 36 | 11% |
| Chảo | Cận chiến | 10 | 2,0 | 1,00 | 3,8 | 0,95 | 30 | 7% |
| Gậy bóng chày | Hất ngang nhanh | 6 | 1,5 | 0,55 | 9,0 | 1,05 | 18 | 7% |
| Búa tạ | Hất mạnh, vung chậm | 9 | 6,0 | 0,35 | 8,0 | 0,55 | 24 | 5% |
| Khiên húc | Đẩy thẳng khi áp sát | 4 | 4,0 | 0,25 | 9,5 | 0,60 | 14 | 3% |

Các cột cấu hình lần lượt là `baseDamage`, `mass`, `momentumMultiplier`, `knockbackForce`, `throwSpeedMultiplier`, `maxDamage` và tỷ lệ sinh. Cùng va chạm 6 m/s, ống sắt gây **29 HP** với mức hất **3,84 m/s**, gậy bóng chày gây **11 HP** và hất **8,1 m/s**. Đây là mục tiêu để thử hai cách thắng trên cùng địa hình.

## 6. Sinh đồ và thiết kế đấu trường

Đề xuất mỗi người có một món thường cách điểm xuất phát khoảng 3 m, ở vị trí dễ thấy và mất thời gian tiếp cận tương đương. Sau đó mỗi 6 giây chọn một món theo bảng (tổng 100%), rồi chọn điểm hợp lệ. Vũ khí chuyên đẩy chiếm 15% lượt sinh. Với nhóm này và tảng đá lớn, ưu tiên trung tâm hoặc sát vực trong 80% lượt có điểm phù hợp. Đồ thường phân bổ đều khắp sân.

Vòng sáng hiện trước 1,5 giây rồi vật phẩm rơi xuống. Tránh thả trúng người, trong vật chắn hoặc ở chỗ đã có đồ. Giới hạn **12 món** tính cả món đang cầm và chỗ đã đặt trước. Gỡ vật rơi xuống vực, thu hồi vật nằm yên không ai chạm trong 30 giây để tránh đầy sân. Không thu hồi món đang cầm. Cùng hạt giống thử nghiệm phải cho cùng chuỗi lựa chọn.

| Đấu trường | Bố cục dự kiến | Trốn, núp và mai phục | Điểm tranh chấp |
| --- | --- | --- | --- |
| **Phế Tích Trên Mây** · `sky-ruins` | Khoảng 40 × 36 m. Sân đá trung tâm, hai đường vòng qua cụm cột đổ, bậc thang lên tầng cao 3 m và lối đá hẹp ra rìa. | Bụi cây che người. Tường vỡ và cột đá chặn đồ ném. Bậc cao nhìn xuống lối hẹp. | Bệ giữa sân và hai đầu lối đá không có lan can. Đây là map thử đầu tiên. |
| **Công Trường Lơ Lửng** · `floating-construction` | Khoảng 44 × 38 m. Ba tầng giàn giáo có lối lên xuống, sàn công tác nối bằng dầm hẹp. | Container rỗng có lối vào. Chồng vật liệu chắn đồ ném. Giàn giáo cao cho góc đánh xuống dầm. | Nút giao dầm và sàn cao phía ngoài, có đường vòng trên tầng thấp. |
| **Quần Đảo Cầu Treo** · `sky-archipelago` | Khoảng 48 × 48 m. Một đảo giữa, bốn đảo nhỏ, cầu ván hẹp lắc lư và bệ nhảy nối các hướng. | Bụi rậm sát đầu cầu. Chòi và đá lớn chắn vật ném. Người chơi có thể phục kích ở đầu cầu hoặc dùng bệ nhảy đi vòng. | Đảo giữa và mỏm đá cạnh cầu. Mặt cầu chuyển động cùng khối va chạm, truyền vận tốc cho người đứng trên cầu. |

Giữ mép vực mở và đường thoát khỏi mỗi điểm xuất phát. Bụi cây che tầm nhìn nhưng cho đồ ném đi qua. Tường, đá, cột và container có khối va chạm thật. Kiểm tra nhãn tên, HP, camera và vật chắn ở cả ba mức đồ họa. Dùng bảng màu và mô hình ít đa giác hiện có của Lật Đật.

## 7. Các mốc triển khai và nghiệm thu

| Mốc | Phạm vi | Cách kiểm tra trước khi đi tiếp |
| --- | --- | --- |
| 1. Tách chế độ | Bộ chọn chế độ, thẻ Phế Tích Trên Mây, cấu hình phòng, đường vào luật SOLO | Khách chỉ xem, chủ phòng đổi chế độ. Mở cài đặt cũ, chơi một mình, đổi qua lại vẫn chọn đúng màn và giữ cờ cũ. |
| 2. Vòng đấu trên Phế Tích | Sân mẫu, đếm ngược, 100 HP, rơi vực, xem tiếp, bảng điểm và thắng 3 ván | 2–4 người. Rơi khi đầy máu bị loại ngay. HP 0, loại cùng bước, hòa ở 2–2, mất mạng rồi trở lại, chơi lại và về sảnh đều đúng. Dùng mô phỏng cho tình huống HP trước khi nối vũ khí. |
| 3. Combat quán tính | Đá nhỏ, ống sắt, gậy bóng chày, cầm hai tay, F, thả đồ, choáng và phản hồi | Kiểm tra tay cầm gần nhất, cùng món hai tay, F lặp, vung chậm/nhanh, đầu gậy quay, trúng nhiều chi, chống sát thương lặp, vật chắn và cú hất rơi vực có ghi công. |
| 4. Hoàn thiện map thử | Đủ 10 món, sinh ngẫu nhiên, địa hình và hiệu ứng Phế Tích, đồng bộ nhiều máy | Chơi trọn trận bằng cả hai cách loại. Kiểm tra 12 món, cảnh báo, xác suất, chỗ ẩn, tỷ số khi mất gói, hiệu năng F3 và gói mạng bốn người. Chỉ dựng hai map còn lại sau khi mốc này đạt. |
| 5. Công Trường | Giàn giáo, container, vật liệu và dầm | Di chuyển giữa các tầng, núp trong container, ném từ trên cao và hất khỏi dầm. |
| 6. Quần Đảo | Đảo vệ tinh, cầu động, chòi, bệ nhảy | Cầu và hình vẽ khớp nhau trên chủ phòng và khách. Kiểm tra nhảy, bám mép, phục kích và rơi ở mọi hướng. |
| 7. Kiểm tra phát hành | Đủ ba thẻ map, hướng dẫn, tài liệu kiến trúc và kiểm tra hồi quy | Chạy Vitest, kiểm tra kiểu, lint và build. Thử đổi map, chơi lại nhiều trận, thoát giữa trận và cả bốn màn vượt chướng ngại vật. Kiểm tra giải phóng WebGL và Rapier. |

**Mốc kiểm thử trước khi sửa mã.** Ngày 26/12/2026, chạy `node node_modules/vitest/vitest.mjs run src/games/lat-dat src/games/snapshot-budget.test.ts --maxWorkers=1` với thời gian chờ mặc định đạt 107/107 bài trong 19 tệp. Khi chạy song song, lần đầu có 11 bài quá thời gian và một bài dựng hình quá ngưỡng. Lần chạy song song tiếp theo đạt 106/107, còn `sculpt.test.ts` đo 3,54 giây so với ngưỡng 3 giây. Giữ nguyên tiêu chí kiểm thử khi đối chiếu sau triển khai.
