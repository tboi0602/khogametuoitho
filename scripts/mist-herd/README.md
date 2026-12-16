# Hươu Giữa Sương

Từ thư mục gốc, chạy `node scripts/mist-herd/build.mjs D:/appDev/blender/blender.exe` để xuất lại hươu khi thay đổi mẫu. Lệnh dùng Blender ở chế độ nền, đọc `design/blender-deer/fawn.blend` và không lưu đè. Cần cài các gói phát triển theo pnpm-lock.yaml.

`extract.py` đưa đầu và chân về tư thế nghỉ trong bộ nhớ. `build.mjs` giảm lưới theo từng bộ phận, giữ màu đỉnh và ghi hai tệp vào `public/games/mist-herd/`. `rig.mjs` định nghĩa xương, trọng số và chuyển động cho dáng hươu này. `upright.mjs` tạo dáng chạy hai chân và bật lên khi xì hơi. Khi thay đổi tỷ lệ hoặc tên bộ phận, kiểm tra lại các điểm khớp và danh sách mesh.

`fawn.glb` chứa bảy chuyển động. `fawn-far.glb` dùng chung thứ tự xương và lấy tư thế từ bản gần khi chơi. Mỗi đỉnh dùng tối đa hai xương. Trong `src/games/mist-herd/client/rendering/characters/deer/`, `pose.ts` phối chuyển động, `skin-batch.ts` truyền ma trận xương cho từng cá thể và `herd.ts` chọn lưới theo khoảng cách. Mẫu dựng bằng mã được dùng trong lúc tải và khi tải lỗi.

Chạy `pnpm test src/games/mist-herd` rồi mở trận solo để kiểm tra mắt, móng, tư thế ăn cỏ, chuyển mức chi tiết và bóng.

