# Tank Maze

## Luật

- Hai người chơi, người đầu đạt 5 điểm thắng trận.
- Xe tiến/lùi theo hướng nòng và xoay trái/phải.
- Mỗi xe có tối đa 5 đạn sống, cooldown 0,34 giây.
- Đạn sống 7 giây và phản xạ trên tường.
- Đạn có thể hạ chính chủ sau khi rời nòng.
- Người sống cuối nhận 1 điểm. Cùng bị hạ trong một tick là hòa.
- Mỗi vòng tối đa 90 giây. Hết giờ không cộng điểm.
- Nghỉ 1,7 giây trước vòng tiếp theo.

## Điều khiển

- Online hoặc người chơi 1 local: WASD và Space.
- Người chơi 2 local: phím mũi tên và Enter.

Input chỉ được chặn khi canvas đang focus. Mất focus sẽ nhả toàn bộ phím.

## Kỹ thuật

World dùng đơn vị độc lập CSS. Renderer scale world theo canvas và giới hạn DPR ở 2. Simulation chạy fixed-step 1/60 giây, giới hạn elapsed mỗi frame để không chạy bù quá lớn sau khi tab ngủ.
