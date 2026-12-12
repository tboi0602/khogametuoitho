# AI Lab — tự tạo dữ liệu, train và xem model chơi

Mở `/ai-lab/`, hoặc vào trang giới thiệu Block Duel và chọn **AI Lab · Tạo dữ liệu & train**. Toàn bộ luồng dưới đây làm trên web; không cần terminal, Python, tài khoản AI hay GPU. Có model tuyến tính và neural nhỏ chạy trên CPU, học có giám sát từ mẫu chơi và tìm kiếm; chưa có học tăng cường. Quy trình cũ dưới đây vẫn dùng được khi chọn loại tuyến tính. Phần **Neural nhỏ xếp hạng nước đặt trên web** có hướng dẫn train và so sánh mới.

## Giai đoạn 1 — tự tạo dữ liệu

**Mục tiêu:** biết một mẫu là gì và tự quyết định AI nên học cách đặt nào.

1. Chọn **Tạo dữ liệu**, nhập seed **101**, bấm **Mở ván theo seed**. Seed là mã để tạo lại cùng chuỗi khối.
2. Bàn trái là trạng thái hiện tại; bàn phải cho thấy kết quả **sau khi đặt và xóa hàng**. Bóng viền ở bàn trái là vị trí đáp theo hướng hiện tại, không phải lựa chọn bạn đang duyệt ở bàn phải.
3. Kéo thanh **Vị trí**, hoặc dùng **Vị trí trước / sau**, để so sánh các cách đặt hợp lệ. Nhìn số lỗ trống, chiều cao và độ gồ ghề; tự chọn cách bạn cho là tốt.
4. Bấm **Lưu lựa chọn & đặt khối**. Một mẫu gồm tập các cách đặt và nhãn là cách bạn chọn. Game đặt khối và cho bạn chọn khối kế tiếp.
5. Tạo khoảng **30 mẫu train** để làm quen. Nếu top-out sớm, mở seed 102, 103, 104 để tiếp tục. Không cần cố kéo dài một ván xấu.
6. Đổi sang seed **105**, tạo khoảng **10 mẫu validation**. Seed 110, 115 cũng thuộc validation.
7. Bấm **Xuất dữ liệu JSON**, đặt tên tệp theo thí nghiệm, ví dụ `du-lieu-tu-chon-01.json`.

Quy tắc chia tập cố định: seed chia hết cho 5 vào validation, các seed còn lại vào train. Cả ván nằm trong một tập. Cùng một thế được ghi lại sẽ thay nhãn cũ, không làm tăng số mẫu trùng.

Nút **Xem gợi ý của bot quy tắc** chỉ chọn một phương án để bạn duyệt, không tự lưu. Nếu chấp nhận rồi lưu, mẫu có `source: assisted`; nếu bạn tự chuyển vị trí sau đó thì được ghi `human`. Model học cả hai loại. Muốn thí nghiệm hoàn toàn do bạn gán nhãn, không dùng gợi ý; nếu dùng, ghi tỷ lệ có hỗ trợ vào nhật ký.

**Mốc hoàn thành:** có cả train và validation, hiểu vì sao mình chọn các vị trí, đã xuất tệp sao lưu. 30/10 mẫu chỉ để học quy trình, chưa đủ chứng minh model tốt. Sau đó có thể tăng lên hàng trăm mẫu ở nhiều seed và nhiều thế bàn khác nhau.

## Giai đoạn 2 — train trên trình duyệt

**Mục tiêu:** quan sát cách dữ liệu và tham số ảnh hưởng quá trình học.

1. Chọn **Train model**. Kiểm tra số mẫu train, validation và số mẫu có gợi ý bot.
2. Lượt đầu giữ **Epoch = 30**, **Learning rate = 0,05**, **Seed huấn luyện = 42**.
3. Ghi giả thuyết trước khi bấm train, chẳng hạn “mẫu tránh lỗ trống giúp model sống lâu hơn”.
4. Bấm **Bắt đầu train**. Worker tính ở nền; bạn vẫn có thể dùng giao diện. **Dừng tác vụ** chấm dứt worker, giữ các checkpoint đã hoàn tất. Train lại bắt đầu trọng số mới từ đầu, không phải resume.
5. Theo dõi đồ thị: đường liền là train loss, đường đứt là validation loss. Loss đo mức không khớp nhãn; thấp hơn thường là khớp nhãn tốt hơn. Nếu train loss tiếp tục giảm còn validation loss tăng, cân nhắc checkpoint sớm hơn và thêm dữ liệu đa dạng.
6. Mỗi epoch hoàn tất tạo một checkpoint. Khi train xong, Lab chọn checkpoint có validation loss thấp nhất trong lượt đó. Bạn vẫn có thể chọn checkpoint khác trong bảng hoặc danh sách ở bước 3.
7. Bấm **Xuất model đang chọn** để giữ lại checkpoint. Tệp chứa trọng số, số mẫu, seed dữ liệu, loss/độ khớp, learning rate, số epoch yêu cầu, seed train và mã nhận diện bộ dữ liệu.

Epoch là một lượt đi qua tập train. Learning rate là độ lớn mỗi lần cập nhật trọng số. Seed train điều khiển thứ tự xáo mẫu. Giữ nguyên cả dữ liệu, thứ tự mẫu và cấu hình khi muốn tái lập thí nghiệm.

Độ khớp validation 80% nghĩa là model chọn đúng nhãn ở 80% thế validation, **không phải** thắng 80% số ván. Nhãn con người có thể sai; nhiều cách đặt cũng có thể tốt ngang nhau. Hãy xem model chơi trước khi kết luận.

## Giai đoạn 3 — xem model chơi

1. Bấm **Xem model chơi** ở một checkpoint, hoặc vào **Xem & đánh giá** rồi chọn model trong **Người chơi**.
2. Chọn seed xem thử, ví dụ **9011**, bấm **Mở lại ván**.
3. Bấm **Đặt một khối** để xem từng quyết định, hoặc **Chạy tự động**. Có ba tốc độ. Mất focus hoặc ẩn tab sẽ dừng chạy tự động.
4. Quan sát ba phương án có điểm cao nhất. Điểm chỉ để so sánh các phương án trong lượt hiện tại, không phải xác suất thắng hay điểm game.
5. Tạm dừng và kéo **Xem lại khối** để xem lại lịch sử ván đang mở. Đi tiếp luôn tiếp tục ở khối mới nhất, không tạo nhánh từ điểm tua lại. Đổi giai đoạn, mở lại ván hoặc đổi model sẽ làm mới phiên xem; dữ liệu và checkpoint vẫn được giữ.
6. Chọn **Bot quy tắc · làm mốc** và chạy cùng seed để có một đối chiếu dễ quan sát.

Một lượt xem giới hạn 500 khối để tránh chạy mãi. Xem model chơi không tự tạo nhãn và không thêm dữ liệu train.

## Sửa cách đặt sai từ replay để train lại

1. Ở **Xem & đánh giá**, tạm dừng và kéo **Xem lại khối** đến khối N đã đặt sai. Khối 0 là trước khi chơi nên chưa có quyết định để sửa.
2. Bấm **Sửa cách đặt khối N**. Lab mở bàn **ngay trước lần đặt N**, kể cả khi lần đặt N gây top-out. Replay gốc vẫn được giữ.
3. Xem phương án gốc, rồi kéo **Vị trí sửa** hoặc bấm **Cách sửa trước / sau** để chọn phương án thay thế. Bàn phải cho biết kết quả sau cách đặt mới. Nút lưu chỉ bật khi đã đổi lựa chọn.
4. Bấm **Lưu cách sửa làm dữ liệu**. Mẫu có nguồn `correction` và ghi policy/checkpoint gốc, số khối, lựa chọn gốc và nhãn mới. Ghi lại cùng một thế sẽ thay nhãn, không nhân bản mẫu.
5. Bấm **Đóng chỉnh sửa, về replay**, chọn các khối sai khác và lặp lại. Replay không bị rẽ nhánh; nhãn mới chỉ thay đổi hành vi sau khi train model mới.
6. Xuất bộ dữ liệu cập nhật, vào **Train model** và bấm **Bắt đầu train**. Chọn checkpoint mới để xem nó đã cải thiện hay chưa.

Seed không chia hết cho 5 (ví dụ 9011, 101) tạo mẫu **train**, được dùng cập nhật trọng số. Seed chia hết cho 5 (ví dụ 105, 9010) vẫn tạo mẫu **validation**, chỉ dùng đánh giá độ khớp; trình sửa hiện rõ tập đích. Không chuyển nhãn validation sang train để lấy kết quả đẹp hơn.

Sau khi lưu cách sửa, seed đó đã thuộc bộ dữ liệu; không dùng lại làm bài đánh giá độc lập. Dành seed khác cho đánh giá sau train. Model và dữ liệu hiện có của người dùng không tự bị xóa hoặc tự train khi lưu nhãn.

## Giai đoạn 4 — đánh giá rồi cải thiện

1. Chọn model cần đánh giá. Nhập **9001,9002,9003**, giới hạn **100 khối mỗi ván** cho lần đầu.
2. Bấm **Đánh giá model đang chọn**. Model và bot quy tắc đều chơi từng seed với cùng giới hạn.
3. Lab từ chối seed thuộc bộ dữ liệu đang mở hoặc các seed train/validation được ghi trong model đã chọn. Đây là kiểm tra tách dữ liệu; bạn vẫn cần tự giữ một bộ seed cuối chưa dùng để quan sát hoặc tinh chỉnh model.
4. So sánh số hàng, số khối trước top-out và số ván chạm giới hạn. “Chạm giới hạn” là ván bị cắt theo ngân sách, không phải model không thể thua.
5. Bấm **Xuất kết quả đánh giá**. Tệp giữ cả checkpoint, seed, giới hạn và từng ván. Nếu dừng giữa chừng, trạng thái là `stopped`, không gộp như một lượt đánh giá hoàn tất.
6. Lượt sau chỉ đổi **một yếu tố**: thêm một nhóm dữ liệu, đổi learning rate, hoặc số epoch. Giữ cùng seed và ngân sách để so sánh công bằng. Khi muốn báo cáo kết quả cuối, dùng một bộ seed mới đã giữ riêng.

Nhật ký gợi ý: tên lượt, giả thuyết, tên tệp dữ liệu, số mẫu/tỷ lệ có hỗ trợ, tham số train, checkpoint, seed đánh giá, số hàng mỗi seed, số ván bị cắt và kết luận. Có mẫu CSV tại `research/block-duel/experiment-log.example.csv`.

## Lưu, chuyển máy và bắt đầu lại

- Dữ liệu và tối đa 200 checkpoint tự lưu bằng IndexedDB trên **đúng trình duyệt và origin** hiện tại. Localhost và trang public là hai kho khác nhau; khác cổng localhost cũng là kho khác.
- Xuất dữ liệu và model trước khi đổi máy/trình duyệt, xóa dữ liệu trang hoặc train nhiều lượt. Mẫu tối đa 5.000; tệp nhập tối đa 64 MB. JSON xuất ở dạng gọn để giảm kích thước. Lab giữ 200 checkpoint mới nhất; bước train từ chối lượt vượt giới hạn này để tránh đẩy model cũ khỏi danh sách.
- **Nhập thêm dữ liệu** gộp theo mã thế, nhãn trong tệp thay nhãn trùng. **Nhập model** đưa checkpoint vào danh sách để chọn xem chơi. Tệp sai phiên bản hoặc có số liệu không hợp lệ bị từ chối trước khi thay đổi dữ liệu.
- **Dọn dữ liệu Lab** bắt đầu một bộ dữ liệu/model trống. **Hoàn tác dọn dữ liệu** khôi phục trong tab hiện tại; khả năng hoàn tác này không tồn tại qua reload. Nên xuất tệp trước khi dọn.
- Nếu trình duyệt chặn lưu trữ hoặc không mở được kho cũ, Lab vẫn cho làm việc và xuất tệp, không ghi đè dữ liệu cũ. Làm một thí nghiệm trên một tab để tránh hai tab cùng ghi kho.
- Tệp web mang định dạng `block-duel-dataset`/`block-duel-model`. Công cụ CLI nghiên cứu trước đó có schema riêng; không nhập lẫn hai định dạng.

## Phạm vi và bước sau

AI Lab chỉ dùng engine practice, không nối transport/room/PvP. Model liệt kê hai nhánh: đặt khối hiện tại hoặc hold trước, rồi xoay ở vùng sinh → dịch trái/phải → hard drop, áp dụng qua chính engine; không đặt xuyên khối. Mỗi lựa chọn có tối đa một hold theo luật engine. Model chưa mô phỏng thời gian trọng lực/DAS/lock delay, xoay cài khe, T/Z-spin hoặc lập kế hoạch nhiều khối. Chế độ người chơi ghi mẫu chạy trọng lực và điều khiển thật; chỉ nhận những nước có kết quả khớp với lựa chọn model thực hiện được.

Model dùng mười đặc trưng chuẩn hóa cố định: tổng độ cao, lỗ trống, độ gồ ghề, cột cao nhất, hàng xóa, top-out, ô chặn giếng phải, xóa 4 hàng, giữ sẵn I và dùng hold. Nó không nhìn RNG hoặc túi khối ẩn. Đây là bước học quy trình dữ liệu/huấn luyện/đánh giá; không kỳ vọng nó mạnh ngay. Sau khi bạn có nhật ký và replay lỗi đủ rõ, bước tiếp theo mới là mở rộng không gian hành động và model, rồi thiết kế thí nghiệm học tăng cường.

## Kiểm chứng triển khai

Đã thử bằng giao diện trên bản static production local: tạo/ghi lại mẫu train và validation, train Worker, chọn checkpoint chơi từng khối, benchmark đối chiếu trên seed ngoài dữ liệu và từ chối seed trùng dữ liệu. Đã xác nhận lưu dữ liệu qua mở lại, xuất và nhập lại bộ JSON (không nhân mẫu trùng), và bố cục 390 px không tràn trang. Model import được kiểm tra bằng parser/round-trip test; chưa chạy một nghiên cứu đủ lớn để khẳng định chất lượng chơi. Các mẫu QA chỉ dùng để kiểm tra công cụ, không phải một model đã được huấn luyện đủ cho bạn sử dụng.

Bổ sung sửa replay: 250 test/44 file, lint và production build qua. Browser production local tại cổng QA riêng đã sửa khối 2 từ frame trước khối 2, lưu/cập nhật nhãn không trùng, tạo nhãn validation riêng và train Worker 2 epoch thành công. Kiểm thử tự động bao gồm top-out, sai chỉ số, nhãn chưa thay đổi, round-trip metadata và không làm đổi trace gốc. Ảnh [desktop](../.impeccable/review/ai-lab-correction-desktop.png), [mobile](../.impeccable/review/ai-lab-correction-mobile.png); màn 390 px không tràn trang.
# Lộ trình nhanh: học lối chừa giếng phải

## Neural nhỏ xếp hạng nước đặt trên web

Phần dưới mô tả bản v1 lịch sử; bản mặc định hiện tại là v2 ở mục tiếp theo. **Neural v1** dùng MLP `300 → 24 tanh → 1`, 7.248 tham số. Mỗi cách đặt có một điểm; softmax trên các cách hợp lệ dùng cross-entropy để học lựa chọn của người chơi hoặc tìm kiếm. Input gồm 240 ô chiếm chỗ trên bàn sau đặt/xóa hàng, one-hot khối hiện tại, hold (có trạng thái trống), 5 khối tiếp theo và 10 đặc trưng hiện có. Không đọc RNG hoặc túi khối ẩn. Train và đánh giá chạy trên CPU trong Worker, không cài thêm thư viện ML hoặc tải dữ liệu lên server.

Mẫu mới lưu thêm `observation` công khai. Mẫu cũ có ID chứa đủ bàn/current/hold/next được khôi phục chính xác từ ID và tọa độ các ô đặt; bàn sau đặt được tạo bằng chèn bốn ô rồi xóa hàng đầy. Mẫu thiếu thông tin hoặc không khôi phục được mọi phương án bị loại **khỏi lượt neural**, không bị xóa khỏi dataset, không đổi nhãn hoặc nguồn. Tuyến tính vẫn đọc được dữ liệu cũ. UI hiện số mẫu có ngữ cảnh; Worker kiểm tra đầy đủ lại khi train.

Quy trình đầu tiên:

1. Dùng cả mẫu **played** và **search**; bỏ chọn lọc chỉ mẫu cá nhân. Thêm mẫu validation cá nhân ở seed 205/210 nếu muốn validation phản ánh phong cách bạn chơi.
2. Chọn neural, 30 epoch, Adam learning rate **0,003**, seed 42, ưu tiên mẫu cá nhân **2×**. Có gradient clipping và L2 nhỏ. Không dùng validation để cập nhật trọng số.
3. Mỗi epoch tạo checkpoint neural và tuyến tính đối chiếu trên **cùng tập mẫu đủ ngữ cảnh**, cùng seed chia tập và trọng số mẫu cá nhân. Tuyến tính đối chiếu dùng SGD 0,05. Checkpoint neural có `baselineId`, `excludedCount`, dataset ID, seed dữ liệu và cấu hình train. Lượt train tuyến tính riêng có thể dùng toàn bộ dữ liệu đã chọn như trước.
4. Lab chọn neural có validation loss thấp nhất trong lượt, không mặc định lấy epoch cuối. Có thể dừng Worker và giữ checkpoint hoàn tất; train lại hiện bắt đầu từ đầu, không tiếp tục optimizer của lượt cũ.
5. Ở bước xem, chọn **Model tự chọn · không tìm kiếm** để xem neural đứng một mình; chọn tìm kiếm để xem hybrid. Hybrid chỉ dùng điểm neural ở các phương án nước đầu, có chặn biên độ; các nước tương lai vẫn được tìm bằng bộ đánh giá giếng phải. Không cho neural nhìn các khối ẩn trong mô phỏng.
6. Bấm đánh giá checkpoint neural để chạy **4 chế độ** cùng seed/budget: neural tự chơi, tuyến tính cùng dữ liệu, tìm kiếm thuần và neural + tìm kiếm. Nếu chọn không tìm kiếm khi xem, phần so sánh vẫn có tìm kiếm mặc định 3 khối. Tệp kết quả ghi đúng độ sâu/độ rộng, cả checkpoint neural và baseline. Đo số khối, hàng, xóa 4 hàng, hold, tỷ lệ giếng trống và ms/khối (gồm liệt kê cách đặt và quyết định, không gồm tốc độ phát hoạt họa).
7. Xuất checkpoint neural **và** checkpoint tuyến tính tương ứng. Khi chuyển máy, nhập cả hai file để chạy so sánh lại. Nhập neural không tự xóa/đổi model hoặc dữ liệu cũ; nếu thiếu baseline, vẫn xem được neural nhưng chưa chạy so sánh bốn chế độ.

Độ khớp nhãn và validation loss không chứng minh neural chơi tốt ở các thế nó tự tạo ra. Giữ tìm kiếm làm mốc, kiểm tra top-out và xóa 4 hàng trên seed ngoài dữ liệu trước khi chọn chế độ chơi. Chưa có học tăng cường hoặc xoay cài khe trong action space.

Chạy lại thí nghiệm bằng Node dùng cùng module với web: `node scripts/block-neural-check.mjs research-runs/NEW_DIR path/to/exported-dataset.json`. Script chỉ đọc tệp nguồn, tạo thư mục kết quả mới, chọn neural theo validation loss và lưu `neural.json`, `linear.json`, `comparison.json`. Không có tham số dataset thì dùng bộ tìm kiếm kiểm tra riêng, không giả làm dữ liệu cá nhân.

Kiểm tra trước deploy ngày 2026-12-07 trên bản sao 1.201 mẫu: dùng 142 played + 500 search, giữ 559 mẫu thiếu ngữ cảnh; 542 train / 100 validation. Chọn epoch 2 theo validation loss sau 30 epoch. Ba seed mới 18001/18002/18003, mỗi ván tối đa 100 khối:

| Chế độ | Tổng khối | Tổng hàng | Xóa 4 hàng | Giếng trống |
| --- | ---: | ---: | ---: | ---: |
| Neural tự chơi | 87 | 5 | 0 | 78,2% |
| Tuyến tính tự chơi, cùng tập và epoch | 300 | 96 | 0 | 8,3% |
| Tìm kiếm thuần | 300 | 113 | 12 | 96,3% |
| Neural + tìm kiếm | 300 | 116 | 10 | 96,0% |

Neural tự chơi top-out cả ba ván, chưa đủ tốt để thay tìm kiếm. Đây là thử nghiệm nhỏ, chưa tối ưu siêu tham số; không lấy số hàng cao hơn của hybrid làm bằng chứng học phong cách tốt hơn khi số pha xóa 4 hàng chưa tăng. Báo cáo/checkpoint cục bộ nằm trong `research-runs/neural-user-check-2026-12-07/` (không commit dữ liệu cá nhân).

## Tìm kiếm nhiều nước với hold

Trong **Xem & đánh giá**, giữ **Cách quyết định → Tìm kiếm nhiều nước · ưu tiên giếng phải**. Mặc định tính trước tối đa **3 khối**, giữ **8 nhánh**; có thể chọn 4 khối nếu chấp nhận tính lâu hơn. Chọn **Bot giếng phải** để chơi bằng tìm kiếm thuần hoặc checkpoint của bạn để kết hợp với điểm ưu tiên đã học. Bấm **Đặt một khối** hoặc **Chạy tự động**. Đây là quy tắc + tìm kiếm hỗ trợ model; không phải model bỗng được train thêm.

Mỗi nhánh thử đặt khối hiện tại hoặc hold rồi đặt, tiếp tục tìm các nước sau bằng engine thật. Bộ đánh giá xét nền 9 cột, lỗ trống, chênh độ cao, khe sâu khó lấp, ô chặn giếng phải và các hàng đã chuẩn bị để xóa 4 hàng. Tính thưởng tích lũy các lần xóa 4 hàng dự kiến, trừ top-out; khi cần có thể lấp giếng để cứu bàn. Điểm model được giới hạn để góp sở thích mà không lấn át các tiêu chí này. Chỉ thực hiện nước đầu rồi tính lại sau mỗi khối; không ép thực hiện cả kế hoạch cũ.

Phần mô phỏng chỉ được thấy khối hiện tại, ô hold và tối đa 5 khối tiếp theo đang hiện. Mọi phần hàng đợi ẩn và RNG đều được che trước tìm kiếm, kể cả khi gộp các trạng thái trùng. Tìm kiếm chạy trong Worker riêng; dừng, đổi model, mở lại ván hoặc rời màn sẽ hủy kết quả đang tính. Thời gian tính cộng thêm vào nhịp phát lại, nên tốc độ chọn trên màn hình không phải cam kết thời gian thực.

Kết quả từng nước có số phương án, thời gian tính, có hold không và số lần xóa 4 hàng dự kiến trong kế hoạch. Tua lại để xem kết quả đúng nước đó; sửa nhãn vẫn dùng bộ dữ liệu bạn đã có. **Không đổi phiên bản dữ liệu, trọng số, nhãn hay cách lưu IndexedDB.** Nhận những nước mẫu còn nằm tạm trong tab trước khi tải lại trang.

Đánh giá dùng cùng độ sâu/độ rộng cho model và bot mốc; ở chế độ tìm kiếm, bot mốc không có điểm model. Ở chế độ một nước, bot mốc vẫn là bot quy tắc cũ. Tệp JSON đánh giá ghi `search` và checkpoint để tái lập. Các cột mới: **Xóa 4 hàng**, **Giếng trống** (tỷ lệ bàn sau mỗi lần chốt có cột phải hoàn toàn trống), **Hold** và số khối sống được. Nên thử 10–30 khối/seed trước. Tìm kiếm có cắt nhánh nên không bảo đảm tối ưu; không gian hành động vẫn chưa có xoay cài khe.

Tạo mẫu nhanh bằng bot ở bước 1 vẫn dùng bot một nước cũ. Xem model với tìm kiếm không tự thêm nhãn; dùng nút **Tạo dữ liệu từ tìm kiếm** khi muốn thu mẫu từ bộ tìm kiếm. Các mẫu bạn chơi vẫn được giữ riêng.

## Tạo dữ liệu từ tìm kiếm, có dừng và tiếp tục

Ở bước **Tạo dữ liệu**, phần **Tạo dữ liệu từ tìm kiếm** nằm đầu tiên. Bắt đầu thử **100–500 mẫu**, seed **2001**, nhìn trước **3 khối** (8 nhánh). Có thể chọn 4 khối nhưng thời gian tính lâu hơn. Bấm nút cùng tên để bắt đầu. Mẫu dùng tìm kiếm thuần giếng phải có hold, không dùng trọng số model cá nhân.

- Thanh tiến độ hiện số mẫu hoàn tất/tổng, train/validation, số lần xóa 4 hàng, số lần hold và seed/khối đang tạo. Mỗi ván tối đa 100 khối, sau đó chuyển seed.
- **Dừng tạo mẫu tìm kiếm** hủy Worker, giữ tất cả mẫu và bàn của lần hoàn tất gần nhất. Nước đang tính dở có thể phải tính lại, không tạo nhãn nửa chừng.
- **Tiếp tục tạo mẫu tìm kiếm** nối lại từ bàn/hold/hàng đợi đã lưu, không bắt đầu lại từ seed đầu. Cấu hình trong tiến độ được giữ nguyên; các ô nhập phía trên chỉ dành cho lượt mới.
- Mẫu và tiến độ được tự lưu trong cùng bản ghi IndexedDB, ghi theo thứ tự, khoảng 400 ms một đợt. Đợi ít nhất một giây sau khi dừng trước khi tải lại trang. Khi mở lại Lab trên cùng trình duyệt, lượt dở hiện ở trạng thái dừng để bạn chủ động tiếp tục. Nếu có cảnh báo lưu trữ, hãy xuất JSON để giữ mẫu; không hứa khôi phục tiến độ khi trình duyệt đã báo lỗi lưu.
- **Tạo lượt mới · giữ mẫu đã có** thay checkpoint tiến độ đang dở, không xóa mẫu đã hoàn tất. Xuất dữ liệu nếu muốn giữ phiên bản thí nghiệm trước đó. Tệp dataset JSON chứa mẫu, không chứa bàn đang dở; tiến độ tiếp tục hiện chỉ giữ trên trình duyệt đó.

Mỗi mẫu có `source: search` và `search: {runId, depth, width}`. Bộ nhập/xuất và train giữ thông tin này. Không dùng nguồn `played`, `human` hoặc `correction` cho nhãn tự động. Tất cả mẫu cùng seed vào đúng một tập; tổng lượt mới chia 80% train/20% validation. Bỏ qua seed đã có trong dữ liệu khi tạo lượt mới. Khi tiếp tục, bỏ qua cả seed có mẫu từ nguồn/lượt khác được thêm trong lúc dừng, kể cả seed hiện tại nếu bạn đã chơi trên đó. Khi trùng ID, mẫu tự động không được ghi đè nhãn có sẵn.

Sau khi có mẫu, sang **Train model**, **bỏ chọn “Chỉ học mẫu tôi chơi, tự đặt và sửa”** để dùng cả nhãn tìm kiếm. Số mẫu theo nguồn hiện rõ trước khi train. Tạo dữ liệu không tự train hay thay model; bạn vẫn chủ động chọn lượt train và checkpoint. Tập dữ liệu, model và nhãn cá nhân cũ được khôi phục như trước; checkpoint tìm kiếm lỗi không chặn mở dữ liệu cá nhân.

Kiểm tra cục bộ trên seed 9001/9002/9003, cùng giới hạn 100 khối/ván, không dùng trọng số model cá nhân:

| Seed | Bot giếng phải cũ: khối / hàng / xóa 4 hàng | Tìm kiếm 3 khối, 8 nhánh: khối / hàng / xóa 4 hàng | Giếng trống của tìm kiếm |
| --- | --- | --- | --- |
| 9001 | 68 / 12 / 1 (top-out) | 100 / 37 / 2 | 90% |
| 9002 | 100 / 36 / 2 | 100 / 37 / 2 | 96% |
| 9003 | 100 / 32 / 0 | 100 / 39 / 5 | 92% |

Đây là kiểm tra hồi quy trên ba seed, không phải chứng minh mạnh trên mọi ván. Bot mới chạm giới hạn ở cả ba ván; chưa đo độ sống dài hạn. Thời gian tính thay đổi theo máy và tác vụ đang chạy. Những seed này đã được dùng kiểm tra cách triển khai, nên cần bộ seed mới khi đánh giá tổng quát.

Ở **Tạo dữ liệu → Tạo nhanh · chừa giếng bên phải**, giữ 500 mẫu và seed 1001 rồi bấm **Tạo mẫu theo giếng phải**. Worker tạo nhãn bằng bot ưu tiên giữ cột ngoài cùng bên phải trống và dùng I xóa 4 hàng. 80% mẫu train / 20% validation được tách theo toàn bộ seed; seed đã có trong dữ liệu được bỏ qua. Dừng tác vụ vẫn giữ các đợt mẫu đã hoàn tất. Mẫu tự tạo được ghi rõ nguồn bot, không được tính là nhãn do người chơi tự đặt.

Tiếp theo train 30 epoch, learning rate 0,05, seed 42. Chọn checkpoint, xem trên seed mới; danh sách người chơi cũng có **Bot giếng phải** để bạn xem cách bot tạo nhãn chơi. Khi model đặt sai, dừng replay, chọn khối, sửa và lưu như trước rồi train lại. Nên sửa nhiều thế khác nhau; một số mẫu sửa ít ỏi có thể bị lấn át bởi hàng trăm nhãn bot. Xuất JSON để giữ các phiên bản dữ liệu trước khi bổ sung mẫu.

Nhãn cũ được nâng cấp từ bàn và ô đặt đã lưu; dữ liệu trước bản hold có hai đặc trưng hold bằng 0. Model cũ giữ nguyên các trọng số có sẵn và thêm trọng số 0 cho đặc trưng mới; cần train lại bằng dữ liệu có hold để học quyết định này. Bot giếng phải cũng có thể hold, nhưng vẫn là quy tắc một nước; ưu tiên giếng phải không bảo đảm luôn giữ được giếng hoặc luôn xóa 4 hàng.

## Bạn chơi mẫu trực tiếp, gồm cả hold

1. Mở `/ai-lab/` → **Tạo dữ liệu**. Chế độ **Bạn chơi mẫu. AI học cả hold.** nằm đầu tiên. Seed mặc định **201** thuộc train. Bấm **Chơi & ghi** để bàn nhận phím.
2. Dùng ←/→ để di chuyển, ↑ xoay phải, Z xoay trái, A xoay 180°, ↓ hạ nhanh, Space chốt, C hold. Có nút tương ứng cho cảm ứng. Hold chỉ dùng một lần trước mỗi lần chốt; ô giữ và năm khối tiếp theo luôn hiện bên cạnh bàn.
3. Bấm Esc hoặc **Tạm dừng ghi**. Rời bàn, đổi bước hoặc chuyển tab cũng dừng. Thanh **Xem nước mẫu** cho xem từng kết quả; **Bỏ qua nước đang xem** loại nước bấm nhầm và có thể giữ lại. **Đi lại nước cuối** khôi phục toàn bộ bàn, hold và hàng đợi của nước cuối chưa nhận.
4. Bấm **Nhận N mẫu vào dữ liệu**. Các mẫu được đánh dấu `source: played`, tự lưu như dữ liệu khác. Mỗi mẫu lấy bàn trước quyết định hold/đặt, không lấy bàn sau hold để làm nhãn. Nhận nhiều lần không nhân đôi mẫu trong phiên. Mỗi ván giới hạn 500 khối; các nước chưa nhận chỉ nằm trong tab, cần nhận trước khi tải lại trang.
5. Mở seed **205**, chơi thêm mẫu validation rồi nhận. Có thể dùng 202/203/204 cho train, 210 cho validation. Tập vẫn chia theo seed, không chia ngẫu nhiên các nước trong cùng ván.
6. Sang **Train model**, bật **Chỉ học mẫu tôi chơi, tự đặt và sửa** nếu muốn bỏ toàn bộ mẫu bot/gợi ý. Kiểm tra số train/validation đang dùng; bắt đầu thử 30 epoch, learning rate 0,05, seed 42. Mã bộ dữ liệu và danh sách seed trong checkpoint chỉ ghi tập mẫu thực sự dùng.
7. Sang **Xem & đánh giá**, chọn checkpoint. Model có thể hold thật rồi đặt khối; ô giữ/hàng đợi hiển thị cả khi tua replay. Việc sửa quyết định trong replay cũng bao gồm phương án hold. Xuất dữ liệu và checkpoint để sao lưu.

Nước xoay cài khe hoặc kết quả khác không gian hành động được ghi rõ là **chưa hỗ trợ**, không đưa vào train. Những nước tiếp theo vẫn có thể ghi từ bàn thật sau nước đó. Chọn mẫu hợp lệ rồi nhận; không có chuyện đổi nhãn của nước khó thành nước gần giống. Tính năng này học vị trí đặt và hold, không học tốc độ bấm của người chơi.



## Neural v2: học cấu trúc và các thế tự đi sai

Nguyên nhân v1 yếu đã được đo trên bản sao 1.201 mẫu: 642 mẫu đủ ngữ cảnh, trong đó 542 train chỉ từ 5 seed và validation 100 mẫu từ một seed. Validation không có mẫu cá nhân. Loss train giảm mạnh nhưng validation tăng; khi tự chơi model tạo lỗ rồi gặp các thế rất khác bàn sạch của thầy tìm kiếm. Không phát hiện lệch mã hóa giữa lúc train và chơi.

V2 mặc định dùng 130 đầu vào → 24 tanh → 1 (3.168 tham số neural): độ cao/lỗ/độ che lỗ/giếng từng cột, mật độ từng hàng và cấu trúc chung, cộng current/hold/next công khai và 10 đặc trưng. Nền tuyến tính được học trên cùng dữ liệu; mạng học phần sửa điểm bị chặn ±4. Đây vẫn là suy luận từ trọng số, không chạy tìm kiếm khi chọn **Model tự chọn**. Model v1 vẫn nhập và chạy theo mã hóa cũ.

Quy trình trên web:

1. Giữ cả mẫu cá nhân và tìm kiếm, ưu tiên cá nhân 2×. Chọn Neural v2, learning rate 0,001, 30 epoch, seed 42.
2. Để **120 mẫu khắc phục lỗi** (0 tắt; 10–240 bật). Sau warmup 3 epoch, neural đi 75% nước, thầy tìm kiếm đi 25%; thầy luôn cung cấp nhãn tại các thế gặp được. Mẫu mới mang nguồn search và provenance recovery/behaviorChoice, không tự coi là mẫu cá nhân. Dùng seed mới ngoài dữ liệu hiện có, chia 80/20 theo seed. Mỗi lượt là một vòng thu nhãn, chưa phải DAgger nhiều vòng.
3. Lưu thêm mẫu hoàn tất vào dataset; không ghi đè nhãn cá nhân trùng ID. Nút dừng giữ mẫu và checkpoint đã xong; train lại khởi tạo lượt mới. Nếu chỉ học mẫu cá nhân, tự tắt phần thu nhãn tìm kiếm.
4. Tạo một baseline tuyến tính học cùng dữ liệu (30 epoch, chọn theo validation loss). Train neural phần sửa điểm; mỗi epoch chơi tối đa 80 khối trên tối đa hai seed validation. Chọn theo sống sót, rồi phần thưởng ăn 4 hàng/giếng trống; hòa điểm dùng validation loss. Không dùng seed test để chọn checkpoint hoặc cập nhật trọng số. Bảng checkpoint hiện khối sống và số lần ăn 4 của validation.
5. Model đã lưu không tự thay đổi khi sửa code. Cần train lượt v2 mới, hoặc nhập checkpoint v2 đã xuất. Muốn xem giếng phải ổn định hiện vẫn nên dùng **Neural + tìm kiếm**; standalone còn yếu hơn thầy.

Thí nghiệm bản sao dữ liệu người dùng, cấu hình trên +120 nhãn khắc phục, chọn epoch 30 bằng validation, rồi đánh giá một lần trên seed mới 19001/19002/19003, 100 khối/seed:

| Chế độ | Khối sống / 300 | Hàng xóa | Ăn 4 hàng | Giếng phải trống |
|---|---:|---:|---:|---:|
| Neural v1 cũ, cùng seed mới | 87 | 6 | 0 | 67,8% |
| Neural v2 tự chơi | 261 | 69 | 1 | 32,6% |
| Tuyến tính cùng dữ liệu v2 | 275 | 65 | 0 | 5,8% |
| Tìm kiếm thuần | 300 | 114 | 9 | 90,3% |
| Neural v2 + tìm kiếm | 300 | 113 | 11 | 93,0% |

Đây là 3 ván ngắn, chưa chứng minh tổng quát hóa dài hạn. Tỷ lệ giếng trống v1 bị đánh lừa bởi chết sớm trên bàn thấp. V2 sống lâu hơn gần 3 lần nhưng vẫn thua tuyến tính về tổng sống sót trong lượt này và chưa học giếng phải vững. Hybrid tăng số lần ăn 4 trong lượt này, không thể khẳng định luôn hơn tìm kiếm. Không tune tiếp trên bộ test này.

Artifacts local (bị git ignore): `research-runs/neural-v2-final/{neural.json,linear.json,recovery.json,training-dataset.json,comparison.json,v1-same-seeds.json,REPORT.md}`. Dataset gốc chỉ đọc, SHA256 vẫn `D4A4312AD37E06B4BC41B358772E76488F46AEE58DEBB4C880C7195B4B6F5757`. Không sửa IndexedDB người dùng. Chưa deploy.

Script nhận thêm đối số cấu hình JSON thứ ba sau output/dataset: `node scripts/block-neural-check.mjs research-runs/NEW_DIR dataset.json config.json`. Ví dụ config: `{"training":{"epochs":30,"neuralVersion":2,"recoveryCount":120,"learningRate":0.001},"seeds":[19001,19002,19003],"maxPieces":100}`. Luôn dùng thư mục output mới và seed test mới; `standalone:true` chỉ chạy neural/tuyến tính để thí nghiệm nhanh.


## Neural v3: tự chơi giếng phải, không cần tìm kiếm (2026-12-08)

V3 là mặc định cho lượt train mới; checkpoint v1/v2 vẫn đọc và chạy đúng mã hóa cũ. Dữ liệu không đổi schema. Không tự nâng cấp trọng số model đã lưu.

- Nền v2 chỉ học 10 đặc trưng bằng SGD; độ gồ ghề tính cả giếng phải nên khó phân biệt giếng chủ động với nền xấu. V3 học trực tiếp nhánh xếp hạng trên đủ 130 đặc trưng cấu trúc, dùng toàn bộ lựa chọn hợp lệ trong softmax cross-entropy. Adam theo batch 200 lượt, rate 0,3, L2 0,00001; chọn nền có validation loss thấp nhất mỗi 10 lượt. Không chép trọng số bot quy tắc vào model.
- MLP 130→24→1 học phần sửa điểm giới hạn ±1, L2 giảm từ 0,002 xuống 0,00001 để tránh dập mất tín hiệu học trên bộ nhỏ. Tổng 3.298 trọng số gồm nhánh nền130 và MLP3.168. Mẫu cá nhân được nhân trọng số ở cả hai giai đoạn, mặc định2×. Phần nền học từ train; validation chỉ chọn checkpoint.
- Vẫn thu riêng 120 nhãn tìm kiếm khắc phục lỗi trên thế student gặp, giữ nhãn người chơi. Chỉ dùng tìm kiếm khi tạo nhãn; **Model tự chọn · không tìm kiếm** chỉ liệt kê placement hợp lệ và tính điểm bằng trọng số, không gọi evaluator giếng phải hoặc mô phỏng cây nhiều nước.
- UI báo khi validation không có mẫu cá nhân đủ ngữ cảnh. Bộ người dùng hiện có 142 mẫu played đủ ngữ cảnh, tất cả giữ giếng trống, không lỗ; validation cũ chỉ có nhãn search. Chơi thêm seed205 để đánh giá phong cách cá nhân riêng.

Kiểm tra đầu tiên trên 10 seed mới 23001–23010, tối đa300 khối/seed, tất cả chế độ trong bảng đều **tắt tìm kiếm**:

| Model | Khối / 3.000 | Hàng xóa | Ăn 4 hàng | Giếng trống | Ván thua trước mốc300 |
|---|---:|---:|---:|---:|---:|
| Neural v2 cũ | 1.194 | 327 | 3 | 25,3% | 10/10 |
| Neural v3 | 3.000 | 1.160 | 128 | 68,4% | 0/10 |
| Chỉ nền cấu trúc đã học của v3 | 3.000 | 1.174 | 95 | 42,0% | 0/10 |
| Tuyến tính10 đặc trưng, cùng dữ liệu v3 | 929 | 220 | 0 | 12,4% | 10/10 |

Checkpoint v3 được chọn ở epoch15 bằng validation, không lấy kết quả test để chọn. Đây là so sánh pipeline: cùng bản gốc1.201 mẫu, mỗi phiên bản thêm120 nhãn recovery từ student tương ứng; không phải thí nghiệm cô lập kiến trúc. Ablation nền-only giữ trọng số nền v3 và đặt residual bằng0, không train lại. V3 vẫn có seed hay lấp giếng (23006/23008/23010), chưa chứng minh sống vô hạn hoặc hơn tìm kiếm. Không tiếp tục tune trên bộ test này.

Dùng web: chọn Neural v3, 30 epoch, rate0,001, ưu tiên cá nhân2×, recovery120 rồi train; sau đó chọn checkpoint v3 và **Model tự chọn · không tìm kiếm**. Hoặc nhập `research-runs/neural-v3-final/neural.json` để xem ngay, nhập thêm `linear.json` nếu muốn đối chiếu4 chế độ. Không cần nhập dataset kết hợp để xem model.

Kết quả local và bản model: `research-runs/neural-v3-final/REPORT.md`, `comparison.json`, `references.json`, `neural.json`, `linear.json`, `recovery.json`, `training-dataset.json`; tất cả bị git ignore. Cấu hình tái lập: `research-runs/neural-v3-final-config.json`. Script kiểm tra seed test không trùng bất kỳ seed dữ liệu đầu vào hoặc seed recovery. Bản gốc chỉ đọc; không deploy.


## V4 và tinh chỉnh bằng tự chơi

Lượt train mới dùng v4, giữ nhập/chạy model v1–v3. V4 thêm 19 đặc trưng hình học công khai vào 130 đầu vào cũ: giếng trống, hàng chờ I, hố sâu bên trái, nguy cơ chồng cao, hàng gần đầy, độ lẻ của cột và chênh lệch từng cặp cột. Không gán sẵn trọng số chơi. Các quyết định từ tìm kiếm và mẫu cá nhân vẫn là nhãn để học, không bị viết lại.

Ở bước **Train model**, sau khi train v4 có thêm **Tự chơi để giữ giếng tốt hơn**. Chọn checkpoint + đúng bộ dữ liệu train của nó; thử 6 vòng, 8 bộ trọng số/vòng, 150 khối/ván trước. Mặc định công cụ chọn 4 seed tập và 2 seed validation mới, bỏ qua seed đã xuất hiện trong dữ liệu hoặc các model đã lưu. Mở **Bộ seed nâng cao** để chọn tối đa 128 seed tập, 40 seed chọn trọng số và số ván tập luân phiên mỗi vòng. Bộ chọn trọng số vẫn tách khỏi bộ tập; cần seed khác để đánh giá cuối. Bộ lớn chạy lâu hơn và không tự bảo đảm model tốt hơn. Những seed này được ghi vào dataSeeds của checkpoint, nên không được dùng làm test sau đó. Nút dừng giữ checkpoint tốt đã hoàn tất; có thể chọn checkpoint làm gốc cho lượt mới.

Bước này là tối ưu policy qua tự chơi bằng cross-entropy method (CEM), không phải tìm kiếm ở lúc chơi: thử các thay đổi của nhánh trọng số đã học, giữ nhóm có phần thưởng tốt rồi thu hẹp phân phối. Phần thưởng gồm sống sót, số lần ăn 4, tỷ lệ giếng trống; có điểm neo theo loss mẫu cá nhân train. Validation chỉ chọn checkpoint, không cập nhật gradient. Không tạo hoặc sửa nhãn mẫu ở giai đoạn này. Inference vẫn chỉ liệt kê placement hợp lệ và tính điểm từ trọng số; có test chặn lời gọi teacher search.

Model lưu metadata refinement (model gốc, số vòng, seed tập/validation, budget, trọng số phần thưởng, fitness và personal loss); loss train/validation được đo lại cho trọng số đã tinh chỉnh. Có thêm dấu vân tay datasetCanonicalId ổn định qua parser/JSON/IndexedDB; datasetId cũ vẫn giữ để tương thích model cũ. Việc đổi lựa chọn thực sự làm fingerprint thay đổi và bị từ chối khi tinh chỉnh nhầm dataset.

CLI nghiên cứu: `node scripts/block-policy-tune.mjs path/to/config.json`; cấu hình có model, dataset, metricsDataset đúng tập train, baseline tuyến tính đi cặp, output thư mục mới, workers, và options CEM. Tùy chọn `seedJobSize` (1–40) chia các seed của cùng model ra nhiều worker; giữ nguyên thứ tự kết quả, loss mẫu cá nhân và cách tính fitness. Bỏ tùy chọn này giữ lịch chạy cũ. Hỗ trợ resume từ progress.json với cùng model gốc/options/dataset; lưu checkpoint atomically qua tệp tạm. `node scripts/block-policy-evaluate.mjs config.json` so sánh standalone và beam3/4 rộng8 trên cùng seed/budget, từ chối seed đã được model dùng. Các lượt tune 12 seed có thể luân phiên seedBatchSize4, không trộn seed validation vào tập.

`node scripts/block-policy-report.mjs config.json` kiểm tra/gộp các lượt holdout đã hoàn tất. Cấu hình gồm `model`, `plan` (SHA256 model, seed đã định và maxPieces), `candidateLabel`, `baselineLabels`, `candidateReports`, `baselineReports`, `output` mới. Từ chối thiếu/trùng seed, budget khác nhau, model đổi sau đóng băng, seed đã dùng train/selection, hoặc candidate có tìm kiếm. Báo cáo so sánh từng cặp trên cùng seed, bootstrap20.000 lượt với seed cố định77129; khoảng95% cho từng chênh lệch riêng. Điều kiện báo cáo đạt gồm sống đủ mọi ván, cận dưới chênh lệch ăn4 và giếng trống đều dương trước từng baseline. Giếng trống tính thêm trên toàn ngân sách để không đánh giá cao model chết sớm. Các điều kiện chỉ mô tả bộ holdout/budget/baseline đã ghi, không chứng minh tốt hơn mọi thuật toán hoặc mọi ván tương lai.

Đã tối ưu liệt kê placement để bỏ clone cho các lần đụng tường lặp lại. Kiểm tra đối chiếu với thuật toán brute force cũ giữ nguyên mọi lựa chọn, thứ tự action, feature và trạng thái engine trên bàn ngẫu nhiên, hold, giếng4hàng và va chạm cao. Không thay action space hoặc luật game.

Nghiên cứu ngày 2026-12-08 dùng riêng train, validation và holdout; không dùng kết quả validation để tuyên bố thắng baseline. V8 thất bại ở 2/20 ván holdout. V9 sống đủ 4.000 khối validation, nhưng trên hai bộ holdout đã đăng ký trước (40 seed × 500 khối) chỉ sống 18.774/20.000 khối, ăn 4 hàng 1.506 lần, giếng phải trống 96,57% trên khối thực chơi và thua sớm 4 ván. Trên 20 seed đầu, tìm kiếm 3/8 và 4/8 đều sống đủ 10.000 khối, ăn 4 lần lượt 375/380 lần. Vì vậy V9 **chưa tốt hơn tìm kiếm** dù nhiều Tetris hơn; không thay checkpoint đang chọn của người dùng bằng V9. Báo cáo đầy đủ local: `research-runs/neural-v9-final/REPORT.md` và `holdout-summary.json`.

V10 tiếp tục học qua tự chơi trên 12 seed train mới và 8 seed validation mới, ưu tiên số khối sống thấp nhất giữa các ván trước thưởng giếng/ăn 4, đồng thời thử hệ số phạt trạng thái kết thúc đã học. Những seed holdout đã mở không dùng làm bộ test mới hoặc thu nhãn sửa lỗi. Các phiên bản V5 trở đi trong nghiên cứu này vẫn dùng kiến trúc v4 (149 đầu vào), thay đổi cách huấn luyện/tinh chỉnh trọng số; không phải số phiên bản encoding mới. Không bật tìm kiếm khi neural tự chơi, không sửa nhãn người chơi, không deploy tự động.

V11 mở rộng curriculum thành 96 seed train luân phiên 4 seed/vòng (giới hạn tổng pool 128, validation riêng tối đa12). Các thử nghiệm hệ số phạt trạng thái thua được lặp lại ở các vòng sau, giữ nguyên ứng viên đương nhiệm; trước đây chỉ thử ở vòng đầu nên bỏ lỡ khi chuỗi khó xuất hiện muộn. Đây là thay đổi ở bước đề xuất trọng số khi học, không lọc hành động hoặc sửa điểm lúc chơi. CLI mới lưu checkpoint cha và SHA256 mã nguồn/dữ liệu để tái lập. V10 được giữ sau3vòng để đối chiếu; kết quả holdout V11 bên dưới.

V11 đã hoàn tất và không đạt holdout:40seed75001–75040,19.010/20.000khối,1.591Tetris,91,49%giếng trống,6ván thua sớm. Hai baseline tìm kiếm sống đủ20.000khối,768/747Tetris,94,91%/95,20%giếng. Không thay checkpoint trong trình duyệt người dùng bằng V11. Báo cáo local `research-runs/neural-v11-final/REPORT.md` giữ kết quả âm và dấu vân tay model đã đóng băng.

V12 bổ sung dữ liệu giữa/cuối ván thay vì chỉ tinh chỉnh đầu ra. `scripts/block-policy-distill.mjs config.json` chạy student standalone trên seed mới, truy vấn teacher3/8 ở các bước đã định để tạo nhãn, lưu riêng từng seed và bộ JSON mới. Không ghi vào tệp gốc hoặc IndexedDB. Lượt nghiên cứu thêm1.932mẫu (1.532train/400validation),1.333mẫu sau khối200 và376sau khối400; prefix1.321mẫu cũ được so sánh JSON giống hệt. Mẫu cá nhân nhân5× khi train lại. CLI train có `saveCheckpoints:true` và `additionalDataSeeds` để giữ các epoch và provenance seed của student/quá trình chọn trước đó.

V12 chọn checkpoint bằng12seed validation dài riêng82001–82012,500khối/ván thay cho chỉ xem mở đầu:15checkpoint đều sống6.000/6.000khối; epoch9 có236Tetris và83%giếng trống, vẫn chưa đạt phong cách. Tiếp tục CEM trên128seed train mới84001–84128,12validation85001–85012,32vòng; survival-first, trọng số giếng1000/ăn4giảm từ25xuống5 để không đổi giếng ổn định lấy vài Tetris thêm. Bộ holdout83001–83040 được dành riêng, kết quả đối chứng giữ kín đến khi đóng băng model. Chưa có kết luận hơn tìm kiếm.

V12 đã hoàn tất và thất bại trên holdout83000:18.817/20.000khối,1.268Tetris,91,66%giếng,6thua sớm. Hai tìm kiếm sống đủ20.000khối,776/722Tetris. Chẩn đoán hậu nghiệm trên cùng bộ đã mở: bản supervised trướcCEM sống20.000khối,0thua,714Tetris,79,40%giếng; đây không phải một test độc lập mới. Tinh chỉnh tăng phong cách nhưng giảm an toàn; tiếp tục nghiên cứu thay vì thay model của người dùng.

V13 thử khả năng học phi tuyến: cùng3253mẫu/seed795/30epoch/mẫu cá nhân5×,so sánh biên sửa điểm1/4/16. `LabTrainingOptions.residualLimit` chỉ áp dụng encodingv4,được lưu vào modelvà kiểm tra metadata; phiên bản cũ giữ nguyên mặc định/ý nghĩa. Không tăng điểm bằng quy tắc lúc chơi,không lọc hành động; mô hình vẫn149→24 với nhánh nền đã học. Sai phân số xác nhận gradient ở biên mới,kiểm tra loss và roundtrip dữ liệu/model đều qua. Các checkpoint được so sánh trên cùng12seed validation87001–87012×500; chưa có kết luận chất lượng. Model/nhãn người dùng cũ không bị sửa. Hướng này chưa được đặt làm mặc định trên UI trước khi có kiểm chứng độc lập.

Sao chép trạng thái khi mở rộng placement dùng `placement-state.ts` để sao chép riêng mọi nhánh có thể thay đổi (bàn, active, queue, settings, rotation, clear/spin). Đối chiếu brute force giữ nguyên toàn bộ lựa chọn/thao tác/state. Ba ván standalone 500 khối và hai ván tìm kiếm sâu3/4 ×50 khối giữ replay giống hệt trước tối ưu. Phép đo local trên cùng loạt14 bàn ×10 lượt có trung vị khoảng540→139ms; ba ván standalone giảm tổng thời gian quyết định khoảng6,0–6,3→1,8–2,1giây/ván. Đây là phép đo cục bộ có tác vụ nền, không phải cam kết hiệu năng mọi thiết bị. V11 tiếp tục từ đúng optimizer state/vòng đã hoàn tất bằng mã tương đương, không khởi tạo lại trọng số hoặc đổi nhãn.


Tinh chỉnh web có thêm các thử nghiệm có cấu trúc ở vòng đầu: các mức tăng thưởng giếng trống và tăng phạt lỗ trái được chấm bằng tự chơi, không áp quy tắc chặn nước đặt khi inference. Mức phạt được chọn theo phần thưởng; tăng riêng thưởng giếng quá cao có thể khiến model tránh lấp giếng nhưng tạo lỗ trái và thua sớm. Nhãn mẫu không bị sửa trong quá trình thử. Checkpoint tự chơi có mã lượt riêng; khi dừng, model tốt đã hoàn tất được chọn để tiếp tục xem hoặc dùng làm gốc.

QA bản web local trên origin riêng127.0.0.1:3001: train v4 sau khi giữ nguyên179 mẫu cũ, thêm10 recovery thành189; tải lại rồi tinh chỉnh thành công bằng fingerprint ổn định; nguồn2 mẫu played giữ nguyên. Đã chạy1vòng tinh chỉnh, kiểm tra tiến độ và dừng lượt dài giữ checkpoint; chạy standalone, từ chối seed41001 đã tinh chỉnh, chạy benchmark4chế độ trên seed64001 mới. Desktop1280 và mobile390 không tràn trang (scrollWidth375). Model nghiên cứu thực chưa được nhập vào dữ liệu người dùng tại thời điểm QA này.

## Thí nghiệm tiếp theo: học điểm của nhiều lựa chọn

Các tên V14–V18 là lượt thí nghiệm, khác với phiên bản định dạng đầu vào. Chúng chưa được chứng minh tốt hơn tìm kiếm và chưa được đặt làm cấu hình mặc định trên web. Tăng thưởng giếng qua tự chơi có thể làm giảm an toàn; không suy ra chất lượng từ một seed ngắn hoặc loss phân loại.

Hai thay đổi đã cải thiện validation: chuẩn hóa gradient nhánh xếp hạng bằng RMS chỉ tính từ tập train (trọng số được đổi ngược về đơn vị đầu vào trước khi lưu), và thêm nhãn ở đoạn muộn của ván tìm kiếm thuần. Đầu vào thử nghiệm `well-context-v5` có 349 giá trị: giữ 149 giá trị v4, thêm các tương tác giữa hình học bàn và thông tin khối/hold/preview công khai. Các model cũ giữ nguyên định dạng và kết quả inference.

V18 thử distillation bằng điểm cho **mọi** nước đặt trong một mẫu tìm kiếm. `public-after-state.ts` khôi phục bàn màu và ngữ cảnh sau nước đặt chỉ từ quan sát công khai; `teacher-root-values.ts` tính riêng hai bước tiếp theo cho từng lựa chọn gốc. Tìm kiếm này chỉ chạy lúc chuẩn bị dữ liệu, không nằm trong Neural tự chơi. Điểm được lưu ở file riêng, không viết lại `chosen`, nguồn mẫu hoặc fingerprint của dataset gốc.

`distillation-targets.ts` chuyển điểm sang phân phối softmax có nhiệt độ. Chỉ mẫu nguồn `search` nhận phân phối này; mẫu người chơi và mẫu sửa tay luôn dùng nhãn cứng gốc, kể cả khi có điểm teacher tương ứng. Nhánh tuyến tính đi cặp và Neural dùng cùng phân phối, ưu tiên mẫu cá nhân và split. Loss/accuracy phân loại được báo theo nhãn gốc; khi bật soft targets, đó là chỉ số đối chiếu, không phải toàn bộ hàm mục tiêu đang tối ưu.

Trên web, bước **Train model** có tùy chọn **Thử nghiệm: học điểm nhiều nước từ mẫu tìm kiếm**. Lượt này chấm các mẫu search trước, tăng ưu tiên mẫu cá nhân lên 5× và tắt việc tự thêm recovery. Bàn đã có điểm được lưu riêng trong cache IndexedDB, không nhập vào kho mẫu/model. **Dừng tác vụ** giữ điểm hoàn tất; chọn lại cùng tùy chọn và train sẽ dùng lại cache, còn các epoch bắt đầu từ đầu. Khi không lưu được cache, giao diện báo rõ và vẫn cho hoàn tất lượt đang mở. Nhãn chơi/sửa tay giữ nguyên; điểm teacher có chi phí cho ô lấp giếng và lỗ ngay sau nước đặt. Đây là cấu hình thử nghiệm, không đảm bảo tốt hơn tìm kiếm trên mọi bộ dữ liệu.

CLI riêng cho nghiên cứu: `node scripts/block-teacher-values.mjs path/to/config.json` tạo cache theo từng mẫu và có resume kiểm tra hash dataset/mã teacher. Sau đó cấu hình `block-neural-check.mjs` nhận đường dẫn `teacherValues` cùng `training.distillationTemperature`; thiếu hoặc sai cache sẽ bị từ chối. Dataset thô và cache điểm phải được giữ riêng.

Mọi checkpoint cần được chọn bằng validation dài, đóng băng trước bộ seed test độc lập, rồi so sánh tự chơi không tìm kiếm với cả search sâu 3 và 4. Các tiêu chí gồm sống đủ budget, tỷ lệ giữ giếng trên số khối dự kiến và số lần ăn 4 hàng; không đánh đổi ván thua sớm lấy nhiều Tetris. Nếu đạt phép thử 500 khối, tiếp tục stress test 2.000 khối với cùng trọng số trước khi công bố chất lượng.


## Bản dùng sẵn V30

Nút **Chơi Neural V30** tải cặp checkpoint đã đóng băng, mở bước xem với **Model tự chọn · không tìm kiếm**. Không nhập dataset nghiên cứu hoặc ghi checkpoint dùng sẵn vào kho cá nhân. Mẫu chơi, model và tiến độ tạo dữ liệu hiện có được giữ nguyên. Có thể xuất model đang chọn hoặc đối chiếu 4 chế độ với checkpoint tuyến tính đi cặp.

Chọn V30 vì đã qua kiểm tra phát triển 40 × 500 khối không chết sớm (1.319 Tetris, 97,51% giếng trống theo ngân sách) và có báo cáo độc lập đầy đủ. Trên 40 seed độc lập × 500 khối: Neural sống 19.529/20.000 khối, 1.278 Tetris, 3 ván chết sớm; search sâu 3/4 rộng 8 sống đủ 20.000 khối, tương ứng 769/734 Tetris. Neural giữ giếng 95,045% trên ngân sách, search 95,03%/95,205%. **V30 chưa tốt hơn tìm kiếm về độ ổn định.** V31 không qua kiểm tra phát triển; V32 dừng sau 6/30 vòng, chưa được phát hành. Không gọi các phiên bản mới hơn là tốt hơn chỉ vì số phiên bản cao hơn.

Chỉ công bố trọng số và tổng hợp kết quả; dữ liệu người chơi và các lượt chạy riêng trong research-runs/ không đưa lên Git.

Báo cáo độc lập đi cùng bản dùng sẵn: [evaluation-v30.json](../public/games/block-duel/ai/evaluation-v30.json).
