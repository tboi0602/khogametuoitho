---
name: mist-herd-map-style
description: Thiết kế, dựng và rà soát map Three.js cho Mist Herd (hươu và thợ săn) trong khogametuoitho. Dùng khi thêm vùng chơi, sửa cảnh quan, cây, đá, nhà, vật liệu, ánh sáng hoặc kiểm tra phong cách bản đồ. Không áp dụng cho game khác hoặc thay đổi thuần luật chơi.
---

# Phong cách bản đồ Mist Herd

Trước khi dựng, mở [ảnh môi trường](references/biomes.png) để so tỉ lệ chi tiết gần và xa. Khi làm công trình, xem [nhà gỗ](references/lodge.png) theo thứ tự cửa mở ở Hẻm Đá Đỏ, cửa đóng ở Đồi Tuyết và nội thất. Đường dẫn mã bên dưới tính từ `src/games/mist-herd/`. Nếu có ảnh mới của người dùng, lấy ảnh đó làm chuẩn cho phần họ muốn đổi.

## Tạo bản sắc cho map

- Chọn một địa hình dẫn đường, một nét nhận diện từ xa và một chi tiết thưởng cho người đến gần. Ví dụ với rừng ngập mặn, dùng lạch nước uốn lượn, cụm rễ chống có khoảng trống và vệt phù sa ở chân rễ. Giữ khoảng nhìn ngang tầm hươu để người chơi đoán được lối chạy.
- Lấy bốn vai trò màu trời, nền, nắng, cỏ từ `client/rendering/arena/seasons.ts`. Mượn độ tương phản của map gần nhất. Vịnh Dừa có cát ấm và lá xanh ngọc, Đồi Tuyết có bóng xanh lạnh dưới tuyết trắng, Hẻm Đá Đỏ có vùng sáng màu mật và khe đá đỏ nâu. Rừng Sồi thiên vàng lục, Anh Đào dùng hồng đào trên nền dịu, Đom Đóm dùng lam tím với điểm xanh sáng.
- Giữ chất hoạt hình 3D bằng mảng màu lớn, cạnh vát bắt sáng, bóng mềm và lớp sương phân tách tiền cảnh với đường chân trời. Đặt chi tiết mạnh ở vật thể gần. Giữ quả ăn được, bóng hươu, thợ săn, cửa và tâm ngắm dễ phân biệt cả khi chuyển đêm.

## Dựng theo cấu trúc vật thể

Trong `client/rendering/arena/`, dùng hình dáng và cách các phần nối nhau để diễn tả chất liệu.

- **Cây** có thân thuôn, nhánh chịu lực và lá nhỏ dần về ngọn. Chừa khe trời giữa tàu lá. Xem `vegetation/trees/coastal.ts` và `coconuts.ts` để gắn trái có gờ, cuống chung, độ chín và hướng rủ khác nhau. Xem `pine.ts` để đặt tuyết trên cành, giữ viền lá tối ở dưới. Kiểm tra từ gốc nhìn lên để phát hiện mặt mất, lá dạng ống hoặc trái lơ lửng.
- **Đá** có chân chìm vào đất, cạnh gãy lệch, hạt thô và biến thiên sắc độ theo mặt. Xem `terrain/sandstone.ts` và `vegetation/stone.ts`. Tạo lớp đá bằng tiết diện nhô thụt và vệt khoáng. Tránh trụ sọc đều và nắp cỏ phẳng.
- **Nhà** dùng kết cấu đọc được từ xa, mái có độ dày và hiên có cột đỡ. Chọn ít chi tiết gần như viền đồng, đèn ấm, cửa chớp và bệ đá. Dùng `cabin-exterior.ts` làm mẫu cho cách thay vật liệu theo khí hậu. Giữ tương quan kích thước với nhân vật. Thử cả cửa đang xoay, góc ghế ngồi và mũi tên ghim trên cửa.
- Chỉ cho phần mềm như lá và cỏ đung đưa. Kiểm tra đá, thân và tường lúc camera đứng yên. Khi chuyển mức chi tiết, giữ chân, dáng chính và điểm gắn của vật thể.

## Tích hợp và kiểm chứng

1. Khi thêm map, đối chiếu `logic/maps.ts`, `forest.ts`, `landforms.ts` và `water.ts` trong thư mục logic. Kiểm tra các bảng theo MapId, điểm xuất hiện, đường đi, va chạm, chỗ ẩn và ảnh chọn map `public/games/mist-herd/<id>-vista.webp` từ gốc repo. Khi chỉ sửa hình, giữ dữ liệu gameplay hiện hữu.
2. Tận dụng `shapes`, `arena/surface.ts`, màu đỉnh và nhóm instancing sẵn có. Dùng biến thể xác định theo vị trí. Ghép vật liệu với shader gió, sương, hiệu ứng khuất camera hiện có. Kiểm tra ngưỡng theo từng mức đồ họa trong `arena/chunks.test.ts` trước khi tăng mật độ.
3. Render bằng renderer thật ở tầm mắt thợ săn và sau lưng hươu. Kiểm tra cận cảnh, toàn cảnh, chuyển gần–xa, sáng và tối. So cùng góc trước và sau. Nếu thấy xuyên vật, nhảy hình, đốm màu tranh với mục tiêu hoặc đường chạy khó đọc, sửa đúng phần đó và render lại.
4. Từ gốc repo chạy `node node_modules/vitest/vitest.mjs run src/games/mist-herd` và `node node_modules/typescript/bin/tsc --noEmit --incremental false`. Báo rõ góc nào thực sự đã xem, kết quả kiểm thử và hạn chế. Chỉ thay ảnh chuẩn khi chủ đích mỹ thuật đã đổi.

