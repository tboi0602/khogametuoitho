# Block Duel — chơi đơn và đấu online 2–10 người

Chơi đơn tại `/play/?game=block-duel&mode=local`; tạo/vào phòng online từ sảnh `/play/?game=block-duel`. Trang giới thiệu `/games/block-duel/`.

AI Lab nghiên cứu solo tại `/ai-lab/`: chơi mẫu có hold hoặc tạo nhãn từ tìm kiếm, train tuyến tính/neural nhỏ trong Web Worker, chọn checkpoint xem chơi và so sánh trên seed ngoài dữ liệu. Dữ liệu cũ được giữ; neural chỉ dùng mẫu đủ ngữ cảnh công khai. Xem [hướng dẫn theo giai đoạn](block-duel-ai.md). Đây là luồng riêng, không dùng trong phòng online.

## Chơi đơn

- Luyện tập không giới hạn; Sprint kết thúc khi xóa ít nhất 40 hàng.
- Bàn 10 × 20 ô hiển thị, 4 hàng ẩn; túi 7 khối dùng PRNG có seed, xoay SRS+ hai chiều và 180°, giữ khối một lần mỗi lượt và 5 khối tiếp theo.
- Gravity luyện tập 1 giây/ô; Sprint tăng mỗi 10 hàng, tối thiểu 100 ms/ô. Lock delay 500 ms, tối đa 15 lần reset bằng di chuyển/xoay khi chạm đất; đi xuống thấp hơn mốc trước đó cấp lại lượt reset.
- Điểm xóa 1/2/3/4 hàng: 100/300/500/800. Full Spin 0/1/2/3/4 hàng: 400/800/1200/1600/2600; Mini Spin: 100/200/400/800/1600. T-spin dùng ba góc, hai góc trước và nâng hạng ở kick thứ năm của xoay 90°. I/J/L/S/Z và T không đủ ba góc dùng immobility theo All-Mini+; O không nhận spin. Vì vậy L/J-double hiện Mini L/J-Spin Double. Combo cộng 50 × số combo; B2B nhân 1,5 cho lần xóa khó tiếp theo; Perfect Clear cộng 3500. Xuống mềm 1 điểm/ô, hard drop 2 điểm/ô.
- Enter bắt đầu/tiếp tục, Esc tạm dừng; tự tạm dừng khi tab ẩn hoặc cửa sổ mất focus. Chơi lại dùng cùng seed để luyện lại chuỗi khối; rời và vào ván mới nhận seed mới.
- ↓ xuống mềm mặc định SDF ∞: xuống đáy ngay nhưng chưa khóa, vẫn xoay được trong lock delay. Space thả chốt khóa ngay. Giữ ↓ tiếp tục áp dụng sau khi xoay; xuống mềm bị chặn không xóa dấu xoay và không làm mới lock delay. Có SDF hữu hạn 5×–60× trong cài đặt. A xoay 180° mặc định; phím này có thể đổi. ARR 0 trượt đến tường sau DAS.
- Tùy chỉnh phím, DAS, ARR, SDF và bài luyện lưu tại `kgt-block-duel-options`; kỷ lục Sprint trên thiết bị lưu tại `kgt-block-duel-sprint-best`. Storage bị chặn không ngăn chơi.
- Điều khiển cảm ứng hỗ trợ giữ trái/phải theo DAS/ARR và giữ xuống mềm theo SDF, dùng chung bộ lặp với bàn phím. Có thể giữ xuống mềm bằng một ngón và xoay bằng ngón khác. Xoay, giữ khối và thả chốt chỉ thực hiện một lần mỗi lần nhấn. Pointer capture theo dõi từng ngón; nhả, hủy/capture mất, blur hoặc tab ẩn giải phóng input. Bàn phím và ngón tay cùng giữ một hướng không nhả lẫn nhau.

## Cấu trúc

`logic/pieces.ts`: hình và bảng SRS+; `logic/types.ts`: state/action; `logic/collision.ts`: va chạm và bóng đáp; `logic/spins.ts`: nhận diện spin; `logic/scoring.ts`: điểm và nhãn clear; `logic/drills.ts`: thế luyện T/L/J-double; `logic/engine.ts`: điều phối luật xác định; `logic/rules.ts`: adapter GameRules cho runtime chung. `client/controls.ts`: lifecycle bàn phím; `client/input-repeater.ts`: giữ phím đồng thời, DAS/ARR/SDF; `client/input-sources.ts`: quyền giữ input theo phím/từng pointer; `client/rendering/board.ts`: vẽ Canvas; `client/components/PiecePreview.tsx`: preview; màn chơi và tùy chọn ở client.

Catalog dùng `online: true`; chế độ local giữ nguyên runtime và hành vi solo. Online dùng `logic/versus/types.ts` cho hợp đồng state/action/view, `logic/versus/rules.ts` điều phối authority, `match-flow.ts` quản lý vòng đấu/loại người/tái đấu, `targeting.ts` chọn mục tiêu, `actions.ts` kiểm tra action và `garbage.ts` tính tấn công/rác. `client/versus/useDuel.ts` nối runtime, input, roster và Canvas; `prediction.ts` dự đoán input của bàn mình; `DuelGame.tsx` hiển thị tỷ số, bàn đối thủ, hàng rác chờ và kết quả.

## Kiểm tra

`npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build`.

Test luật bao gồm cùng seed/cùng kết quả, túi 7 khối, pause, hold, ghost/drop, xóa 4 hàng và thắng Sprint, I wall kick, lock delay, lock out/restart và quyền điều khiển. Chơi thử trình duyệt cần kiểm tra thêm đổi phím, giữ phím, mất focus, rời sảnh và mở lại.

## Quy ước giao diện

- Giữ nền giấy kem kẻ ô, bảng màu arcade và các font chung của website: tiêu đề dùng `--font-display`, nhãn dùng `--font-body`, số liệu dùng `--font-pixel`. Nút hành động chính màu vàng, viền mực đậm và bóng lệch cứng nối màn chơi với sảnh hiện có.
- Bàn Canvas nền tối (`#151725`), lưới mảnh và khối nhiều màu giúp đọc nhanh vị trí; bóng đáp chỉ vẽ viền để phân biệt với khối thật. Màu khối trong preview dùng cùng bảng màu với bàn chơi.
- Bố cục solo ba cột: giữ khối và thống kê bên trái, bàn 10 × 20 ở giữa, năm khối tiếp theo bên phải. Bàn giữ tỷ lệ 1:2 và co theo chiều cao cửa sổ; lớp phủ bắt đầu, tạm dừng và kết quả nằm trong bàn.
- Phản hồi dưới thống kê ghi tên lần xóa/spin, điểm cộng và combo/B2B/Perfect Clear khi có. Phản hồi tồn tại tối đa ba giây thời gian chơi hoặc đến lần chốt tiếp theo; bài luyện có hướng dẫn chuỗi phím dưới bàn, lấy đúng phím đang cấu hình.
- Desktop ưu tiên bàn phím, kèm gợi ý phím dưới bàn. Ở chiều rộng tối đa 600 px, ba cột thu gọn, preview và chữ nhỏ lại, hiện các nút cảm ứng từng bước bên dưới; các nút tự xuống dòng khi hẹp. Không chuyển hai cột thông tin thành bảng phụ che bàn.

## Phạm vi xác minh giao diện

Bản solo ban đầu đã qua 149 test, lint và build. Trên trình duyệt đã kiểm tra bắt đầu, thả khối, giữ khối, tạm dừng/tiếp tục và bố cục ở chiều rộng 390 px, 320 px. Ảnh đối chiếu: [desktop đang chơi](../.impeccable/review/block-duel-desktop-active.png), [màn 320 px](../.impeccable/review/block-duel-320.png).

Kết thúc Sprint đã được kiểm tra ở tầng luật; chưa chơi trọn một lượt Sprint đến thắng bằng thao tác người dùng trên trình duyệt. Các mục chơi thử bổ sung trong phần Kiểm tra vẫn cần xác minh riêng.


## Đối chiếu cơ chế xoay với TETR.IO

Ở mốc đối chiếu spin trước khi có online: toàn bộ 178 test qua; typecheck, lint và production build qua. Bộ rà soát giao diện không phát hiện lỗi trong phạm vi thay đổi.

- [FAQ chính thức: SDF / sonic drop](https://tetrio.github.io/faq/mechanics.html#sonicdrop): xuống tức thì nhưng không chốt. Đây là lựa chọn mặc định mới, tách hẳn với hard drop.
- [SRS+ và bảng I](https://harddrop.com/wiki/SRS#SRS.2B): J/L/S/T/Z giữ bảng SRS 90°, I dùng thứ tự kick đối xứng của SRS+.
- [Xoay trong TETR.IO](https://harddrop.com/wiki/Rotation_System_in_TETR.IO): 180° trực tiếp, không giả lập hai lần 90°. T/J/L có sáu ứng viên, I/S/Z có hai; O không kick.
- [Spin / điểm solo và All-Mini+](https://tetris.wiki/TETR.IO), [quy tắc T-spin](https://www.tetris.wiki/T-spin): nhận diện trước khi ghép khối vào bàn và trước khi xóa hàng. Tịnh tiến thành công hủy dấu xoay; thao tác bị chặn giữ nguyên.

Trong sảnh chọn **Luyện tập → Bài luyện xoay khối** để mở T-Spin Double, L-Spin Double 180° hoặc J-Spin Double 180°. Bài luyện là bàn được điền sẵn, không có đường tắt tự trao kết quả. Dùng cùng input, luật và chấm điểm với ván thường; Chơi lại khôi phục bàn luyện.

Đã thêm test xuống mềm hữu hạn / sonic rồi xoay cài khối, T-double hai chiều, L/J-double 90° dùng kick thứ năm, T-triple, direct 180, giữ ↓ đồng thời xoay, ARR 0, timeout khóa, mini/full và combo/B2B. Trên trình duyệt đã xác nhận ↓ → ↑ → Space xóa 2 hàng và báo T-Spin Double +1200; ↓ → A → Space xóa 2 hàng và báo Mini L-Spin Double +400. Điểm tổng còn bao gồm điểm xuống mềm. Ảnh: [T-double](../.impeccable/review/spin-t-double.png), [L-double](../.impeccable/review/spin-l-double.png), [mobile](../.impeccable/review/spin-mobile.png).

Phạm vi đối chiếu là cơ chế xoay, drop, xử lý giữ phím và nhận diện spin; không tuyên bố toàn bộ ruleset giống TETR.IO. Online 2–10 người và garbage được mô tả bên dưới; chưa có B2B surge, IRS/IHS, DAS cut delay hoặc các kickset tùy chọn. Cảm ứng hiện dùng chung bộ lập lịch giữ input với bàn phím; xem mục cập nhật điều khiển bên dưới.


## Đấu online 2–10 người

- Phòng hỗ trợ 2–10 người qua WebRTC và ready của sảnh chung. Sau khi vào màn chơi, các client phải gửi handshake `ready` báo tải xong trước countdown đồng bộ 3 giây. Không vào giữa trận; chưa có chuyển host.
- Trận cố định chạm 3 ván thắng. Top-out chỉ loại khỏi ván hiện tại: người đã bị loại tiếp tục xem và trở lại ở ván sau. Người sống cuối cùng được một ván thắng; nếu không còn ai sống trong cùng tick thì hòa, không cộng điểm. Hết ván nghỉ 2 giây rồi countdown 3 giây cho ván mới. Bỏ cuộc hoặc mất kết nối quá hạn rút người đó khỏi cả lượt đấu; nếu còn ít nhất hai người đủ điều kiện, trận vẫn tiếp tục. Khi chỉ còn một người đủ điều kiện, trận kết thúc.
- Host chạy luật qua runtime chung ở 60 Hz, phát snapshot 20 Hz với 2–4 người và 10 Hz với 5–10 người. Host quyết định trọng lực, garbage, top-out, tỷ số và kết quả. Mỗi vòng mọi người có cùng seed/chuỗi túi khối; seed đổi theo vòng và lượt tái đấu. RNG lỗ garbage tách khỏi RNG túi nên nhận rác không đổi chuỗi khối.
- Client dự đoán ngay input của bàn mình. Mỗi snapshot thay state dự đoán bằng state authority, bỏ các input có `seq` đã được `ack` và phát lại input còn chờ. `series`/`round` tách các lượt; authority từ chối input trùng, cũ hoặc người lạ. Mỗi client thấy tối đa chín bàn đối thủ với board/khối đang rơi, trạng thái, tỷ số, số rác chờ và đã gửi; không nhận queue, hold hoặc RNG riêng của đối thủ.
- Tự động phân rác tại authority, không nhận action chọn mục tiêu. Sau triệt tiêu FIFO, chia đòn thành các gói tối đa 4 hàng; mỗi gói tính lại người nhận. Loại bản thân, người đã bị loại/bỏ cuộc/mất kết nối hoặc đầy 40 hàng chờ. Ưu tiên người không nhận rác trong 2 giây; nếu tất cả đang trong grace vẫn gửi theo áp lực thấp nhất để 1v1 không bị ngừng tấn công. Áp lực = tổng rác đã nhận gần đây suy giảm theo exp(-thời gian/8 giây) + hàng rác đang chờ. Hòa điểm chọn bằng RNG có seed. Mỗi gói được chấp nhận cập nhật áp lực ngay, dùng chung cho mọi người tấn công; triệt tiêu rác không xóa grace. Giữ nguyên tổng sát thương, không nhân bản cho nhiều người. Áp lực được reset mỗi ván.
- Desktop online có bốn cột: giữ khối/thống kê, bàn chính, NEXT, rồi cụm bàn đối thủ bên cạnh NEXT. Bàn đối thủ chỉ để quan sát, không có nút chọn mục tiêu; cụm đối thủ cuộn khi cần ở màn hẹp, không che bàn chính. Người bị loại được báo đang xem và chờ ván tiếp theo; người bỏ cuộc không tự trở lại trong lượt đấu hiện tại.
- Không tạm dừng online khi mất focus hoặc đổi tab. Host phải giữ trang mở để chạy trận; chưa có nối lại phiên liền mạch. Guest không nhận snapshot hơn 5 giây sẽ khóa điều khiển và báo chờ chủ phòng.
- Authority quan sát roster kết nối do sảnh cung cấp qua `GameViewProps.getConnectedPlayers`, không nhận khai báo mất kết nối từ action của guest. Mỗi người có grace mất kết nối riêng 5 giây theo đồng hồ game, sau đó bị loại và rút khỏi lượt đấu. Nếu roster trở lại trước hạn thì xóa cờ mất kết nối; điều này không bảo đảm tự kết nối lại transport.
- Sau kết quả cuối, mọi người còn kết nối phải chọn tái đấu và phải còn ít nhất hai người. Hiển thị số phiếu trên số người cần bỏ phiếu. Nếu người chưa bỏ phiếu rời phòng, authority tính lại tập người kết nối và tự bắt đầu khi số phiếu còn lại đã đủ. Lượt tái đấu xóa tỷ số về 0, tạo chuỗi mới và countdown lại; người đã bỏ cuộc nhưng còn kết nối có thể tham gia bằng phiếu tái đấu.

### Tấn công và garbage

Điểm solo/spin vẫn như trên; số hàng tấn công tính riêng theo bảng phát hành đầu, không tuyên bố giống toàn bộ TETR.IO.

| Loại clear | Hàng gửi cơ bản (1 / 2 / 3 / 4 hàng) |
| --- | --- |
| Thường | 0 / 1 / 2 / 4 |
| Mini Spin (gồm Mini L/J Double) | 0 / 1 / 2 / 4 |
| Full Spin (gồm Full T Double) | 2 / 4 / 6 / 8 |

Xóa 0 hàng không tấn công. Combo cộng `min(4, floor(max(0, combo) / 2))`; lần clear được bonus B2B cộng 1. Perfect Clear gửi tổng 10 hàng, thay cho base/combo/B2B.

Tấn công triệt tiêu hàng rác đang chờ theo FIFO trước, phần dư mới chia thành gói và tự động phân tới mục tiêu hợp lệ. Mỗi gói có một lỗ và chờ 1 giây theo đồng hồ game; tối đa 40 hàng chờ mỗi người, phần vượt giới hạn không được xếp vào hàng đợi. Thời gian trôi qua không tự nâng rác. Sau khi chốt khối, mọi lần xóa ít nhất một hàng đều chặn rác lên ở lần chốt đó; nếu không xóa hàng, rác đã đủ hạn lên tối đa 8 hàng trước khi sinh khối tiếp theo. Rác đẩy ô đã chiếm vượt mép trên gây top-out.

### Xác minh online và giới hạn

Mốc mở rộng 2–10 người: 211 test, typecheck, lint và production build đã qua. Trình duyệt đã chạy WebRTC thật với 10 tab: tất cả vào phòng/ready/bắt đầu, hiển thị đủ chín đối thủ, chọn mục tiêu Bạn 7 rồi Bạn 2, một guest hard drop 14 lần bị loại ở vị trí 10 trong khi host vẫn thấy 9/10 người sống và trận tiếp tục. Sau đó đã quan sát ván 2 với các người top-out trở lại. Phòng thử đã đóng. Ảnh: [desktop nhiều người](../.impeccable/review/multi-desktop.png), [mobile nhiều người](../.impeccable/review/multi-mobile.png).

Các kết quả 1v1 sau đây là lịch sử trước khi mở rộng số người:

Ở mốc hoàn tất 1v1 trước đây, 198 test, typecheck, lint và production build đã qua. Test gồm luật vòng/chuỗi khối, attack/cancellation/blocking/cap/top-out, input cũ/trùng, grace mất kết nối, tái đấu, predictor và tích hợp hai runtime host/guest. Sau chỉnh copy kết quả, lint và build đã qua lại; trình duyệt xác nhận “Bạn thua trận”, ẩn cảnh báo chờ ở kết quả cuối và hướng dẫn rời phòng khi đối thủ đã ngắt kết nối. Rà soát ba sửa đổi này đã qua.

Trên trình duyệt, hai tab đã kết nối WebRTC thật: tạo/vào phòng, cả hai ready, countdown, guest di chuyển/thả/giữ khối, top-out đưa tỷ số về 1:0, bỏ cuộc ra kết quả cuối trận, hai bên tái đấu về 0:0, và guest rời phòng dẫn tới host thắng sau grace 5 giây. Ảnh: [desktop](../.impeccable/review/duel-desktop.png), [mobile](../.impeccable/review/duel-mobile.png), [mất kết nối](../.impeccable/review/duel-disconnect.png).

Chưa kiểm tra hai thiết bị, hai mạng khác nhau hoặc ép relay (`relay=1`). Các giới hạn kiểm chứng Sprint, cảm ứng và phạm vi đối chiếu spin ở trên vẫn còn; solo không đổi. Chưa triển khai lên môi trường công khai.

### Cập nhật phân rác tự động

Tham khảo [QUICK PLAY](https://tetrio.wiki.gg/wiki/QUICK_PLAY): tự động targeting, Targeting Factor tăng theo thời gian chạy và Targeting Grace giảm xác suất khi vừa nhận rác; đòn trên 4 hàng chia gói tối đa 4. Công thức targeting đầy đủ không có trong tài liệu tham khảo. Bản phòng sinh tồn này triển khai biến thể cân bằng áp lực nêu trên, không khẳng định sao chép chính xác công thức ẩn của TETR.IO hoặc toàn bộ Zenith Tower (floor/mod/height multiplier). Grace giảm việc dồn nhiều nguồn, không bảo đảm miễn nhiễm: khi mọi đối thủ đều vừa nhận rác hoặc chỉ còn 1v1, rác vẫn được gửi.

216 test, typecheck, lint và production build đã qua, gồm tích hợp 10 runtime với phân rác tự động và các ca chống dồn, bảo toàn sát thương, grace qua cancellation, suy giảm áp lực/reset ván. Kết quả thử chọn thủ công và ảnh chụp tại mốc 211 test ở trên là lịch sử trước thay đổi này.

### Cập nhật điều khiển cảm ứng

Giữ nguyên cơ chế chia rác tự động. Cả solo và online nối pointer vào bộ DAS/ARR/SDF đang có; không dùng lệnh click cũ vốn xóa toàn bộ phím đang giữ. Click tổng hợp từ pointer không phát thêm input; kích hoạt bằng bàn phím/assistive click vẫn hoạt động. Update khi không còn chơi xóa cả nguồn giữ lẫn bộ lặp, tránh input còn sót sang ván sau.

220 test, typecheck, lint và production build đã qua; gồm nhiều nguồn cùng hướng, đa ngón xuống mềm + xoay + chốt T/L/J-double, giữ hữu hạn, hủy nguồn và không làm mất DAS khi xoay. Trình duyệt 390 px đã thử giữ trái 380 ms tới tường rồi giữ phải 380 ms sang tường còn lại. Chưa thử trên thiết bị cảm ứng vật lý; đa ngón được kiểm chứng qua bộ điều phối input.

### Hiệu ứng và âm thanh

Cả solo và online dùng `client/feedback/events.ts` lấy snapshot nhỏ của bàn mình và nhận diện thay đổi; `useGameFeedback.ts` quản lý lifecycle âm thanh/Canvas. Đối thủ không tạo âm thanh. Presentation chỉ đọc state, không quyết định sát thương hay thay đổi RNG của game; snapshot lặp, đổi ván hoặc restart không phát lại clear cũ. Sự kiện theo view authority nên online chịu nhịp cập nhật view hiện có.

- `client/audio/synth.ts`: âm arcade tự tổng hợp bằng Web Audio cho di chuyển, xoay, giữ, chốt, clear/spin/quad/Perfect Clear, rác, countdown, bắt đầu và thắng/thua. AudioContext chỉ tạo/resume sau pointer hoặc phím trong màn game. Âm lượng master 0.39551, giới hạn 24 oscillator và cooldown theo sự kiện; không có nhạc nền hoặc tài nguyên bên ngoài. Trình duyệt không hỗ trợ/chặn audio không ảnh hưởng luật chơi.
- Nút Âm thanh dưới bàn (online ở footer), có nhãn bật/tắt và aria-pressed. Lưu riêng `kgt-block-duel-sound`; tắt dừng ngay các âm đang phát và giữ lựa chọn sau tải lại. Storage bị chặn vẫn dùng được.
- `client/rendering/board-effects.ts`: Canvas trong suốt phủ đúng bàn, không bắt pointer. Chốt có vệt rơi và đường tiếp đất; clear/spin/quad/Perfect Clear có mảnh sáng cùng màu; rác/thua màu đỏ, thắng/Perfect Clear màu vàng. Mỗi burst dưới 420 ms, tối đa 6 burst, chỉ chạy RAF khi có hiệu ứng. Nội dung bàn không rung hoặc bị phủ nền trắng.
- `prefers-reduced-motion: reduce`: bỏ hạt di chuyển/vệt rơi và animation nhãn; giữ phản hồi viền màu ngắn. Tab ẩn hoặc blur dừng âm đang phát và xóa hiệu ứng. Unmount hủy RAF, listener, oscillator, AudioContext. Không thêm dependency.

229 test, lint và production build (gồm TypeScript) đã qua. Test mới gồm nhận diện sự kiện thật T-double, chống phát lặp khi mount/resync/đổi ván, giữ nguyên state, counter rác, countdown, autoplay/mute/dispose, giới hạn giọng và giảm chuyển động. Trình duyệt đã thử T-double trên desktop và 390 px, toggle âm thanh và lưu lựa chọn qua reload. Ảnh: [desktop](../.impeccable/review/feedback-desktop.png), [mobile](../.impeccable/review/feedback-mobile.png). Chưa nghe kiểm chứng qua loa thiết bị vật lý hoặc thử lại phòng WebRTC 10 tab ở mốc hiệu ứng này; test runtime/phân rác vẫn qua. Chưa deploy.

Tinh chỉnh lực âm xóa hàng: clear/spin/quad/Perfect Clear có ba lớp vào âm đồng thời (crack ngắn, mid punch nghe được trên loa nhỏ và sub hạ tần), nốt thưởng đến sau 25 ms. Spin/quad mạnh hơn clear thường; Perfect Clear có nhịp impact thứ hai nhẹ hơn. Compressor ở đầu ra bắt đỉnh khi nhiều âm chồng nhau, master vẫn 0.22 và input di chuyển không tăng volume. 229 test và production build qua; âm sắc/cảm giác lực cần người chơi nghe trực tiếp trên thiết bị của mình.

### Thống kê và kết quả phòng nhiều người

`logic/versus/statistics.ts` cộng số liệu ván hiện tại với `completedStats` tại authority; đầu ván mới lưu tổng đúng một lần trước khi reset board. Tái đấu xóa cả tổng cũ lẫn số liệu ván hiện tại. View có `standings` gồm thông tin công khai của tối đa 10 người: ván thắng, tổng rác gửi thực tế/nhận thực tế/triệt tiêu, khối chốt, hàng xóa và thời gian chơi. Không gửi queue/hold/RNG đối thủ.

`client/versus/MatchStandings.tsx` hiển thị bảng thu gọn trong lúc chơi và tự mở khi hết trận; đánh dấu hàng của bạn, trạng thái bỏ cuộc/mất kết nối/chờ ván sau. Màn nhỏ cuộn ngang trong vùng bảng có focus, hỗ trợ trái/phải 80 px và Home/End. Vùng này dùng `data-native-keys` để bàn phím game không chặn điều khiển bảng; bàn chính không bị tràn ngang theo bảng.

Thứ hạng chính thức luôn đưa người thắng trận lên hạng 1 (kể cả thắng do những người khác bỏ cuộc khi họ có nhiều ván thắng hơn); các người còn lại xếp theo ván thắng, đồng điểm đồng hạng kiểu 1/2/2/4. Seat chỉ ổn định thứ tự hiển thị khi bằng điểm; APM/PPS không phá đồng hạng. Trận hòa toàn bộ không gán hạng cuối. `getResult` và bảng UI dùng cùng bộ xếp hạng, giữ thứ tự roster trong payload kết quả cho tương thích.

APM = tổng hàng rác gửi thực tế × 60 / tổng giây chơi, không cộng phần đã triệt tiêu. PPS = tổng khối chốt / tổng giây chơi. Thời gian lấy từ engine: không tính loading/countdown/nghỉ ván hoặc sau khi bị loại. Chưa có thời gian chơi hiển thị “–”, tránh NaN/Infinity. Số liệu là của lượt đấu hiện tại, không lưu lịch sử hoặc bảng xếp hạng toàn cầu.

234 test, typecheck, lint và production build đã qua; build đã chạy lại sau sửa phím bảng. Test gồm cộng dồn qua ván, thời gian khán giả, reset tái đấu, thắng do bỏ cuộc, đồng hạng, hòa, dữ liệu công khai và đồng bộ bảng cho cả 10 runtime. Hai tab WebRTC thật đã chơi, bỏ cuộc ra kết quả cùng PPS khớp, tái đấu về 0 và bảng tự thu gọn; xác nhận lại phím cuộn ngang tăng scrollLeft từ 0 lên 80 ở 390 px. Ảnh [desktop](../.impeccable/review/standings-desktop.png), [mobile](../.impeccable/review/standings-mobile.png). Phòng thử đã đóng; chưa deploy.

### Bổ sung Z-Spin Double

Sảnh Luyện tập có thêm “Z-Spin Double · xoay trái”. Thế luyện dùng khối Z ở hướng 3, hai hàng rỗng so le; ↓ xuống mềm, Z (xoay trái mặc định), rồi Space chốt. SRS 3→2 dùng kick thứ ba (-1,+1 theo tọa độ board) để cài khối. Luật immobility All-Mini+ nhận Mini Z-Spin Double: xóa 2 hàng, +400 điểm clear; điểm xuống mềm cộng riêng. Không thay bảng điểm/rác hoặc giả lập kết quả.

245 test qua, gồm Z-double với sonic/down hữu hạn, bộ giữ phím và nguồn đa ngón. Trình duyệt xác nhận ↓ → Z → Space xóa 2 hàng, báo Mini Z-Spin Double +400, tổng 416 gồm điểm xuống mềm. Lint và production build (gồm TypeScript) qua. Loại thư mục sinh tự động out/.research-cache/research-runs khỏi TypeScript source scan để build lặp không đọc lại asset worker đã xuất. Ở mốc này AI Lab được tạm dừng để ưu tiên Z-double. Phần Z-double và âm lượng đã phát hành riêng ở d991aaa; AI Lab được tiếp tục và kiểm chứng ở mục dưới.

Theo yêu cầu tăng nhẹ âm lượng, master gain đổi từ 0.22 lên 0.28 (khoảng +2,1 dB), áp dụng cả lúc khởi tạo và bật tiếng trở lại; giữ nguyên âm sắc và compressor.

Tăng tiếp master gain thêm 3 dB: 0.28 × 10^(3/20) ≈ 0.39551; giữ nguyên compressor và nút bật/tắt.

### Hoàn thiện AI Lab trên web

Route `/ai-lab/` có ba bước tạo nhãn thủ công, train model tuyến tính trong Worker và xem/benchmark model solo; hướng dẫn bốn giai đoạn tại [block-duel-ai.md](block-duel-ai.md). JSON và IndexedDB giữ mẫu/checkpoint; checkpoint ghi cấu hình train và mã bộ dữ liệu. Mẫu nhận gợi ý bot được ghi assisted. Đánh giá từ chối seed trong dữ liệu/model; xuất lượt chưa đủ ván có trạng thái stopped/error. Không đổi âm thanh, Z-double hoặc luật online.

246 test/43 file, lint và production build (gồm TypeScript) qua. Đã phục vụ trực tiếp thư mục out và dùng trình duyệt kiểm tra tạo/ghi đè mẫu, train 3 epoch bằng Worker, xem checkpoint đặt khối, đối chiếu 3 seed, từ chối seed trùng, dừng benchmark dài, khôi phục IndexedDB qua reload, xuất/nhập lại dữ liệu và dọn/hoàn tác. QA đã dọn về 0 mẫu/0 checkpoint cho người dùng tự bắt đầu. Mobile 390 px không tràn trang. Ảnh: [tạo dữ liệu desktop](../.impeccable/review/ai-lab-collect-desktop.png), [mobile](../.impeccable/review/ai-lab-collect-mobile.png), [train](../.impeccable/review/ai-lab-training-desktop.png), [xem model](../.impeccable/review/ai-lab-play-desktop.png). Model import được kiểm tra parser/round-trip tự động; chưa thực hiện một thí nghiệm đủ lớn hoặc chứng minh model mạnh. AI Lab chưa deploy public.

AI Lab bổ sung sửa cách đặt từ replay: chọn khối N, mở trạng thái trước N, lưu phương án thay thế làm dữ liệu correction rồi train lại. Replay và dữ liệu người dùng tại origin chính được giữ; QA dùng cổng riêng. 250 test, lint và build qua; xem hướng dẫn block-duel-ai.md. Chưa deploy.
