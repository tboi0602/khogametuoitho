import type { WeaponKind } from "./types";

export const WEAPONS: Record<WeaponKind, { name: string; color: string; description: string }> = {
  laser: { name: "Laser", color: "#863bc4", description: "Tia tức thời theo nét ngắm, nảy tường · 1 phát" },
  shotgun: { name: "Shotgun", color: "#a35b10", description: "20 viên tỏa rộng, tầm ngắn · 1 phát" },
  gatling: { name: "Liên thanh", color: "#1369a3", description: "Bắn ngay khi nhấn cò. Một loạt tối đa 24 viên trong 2,5 giây từ lúc nhấn. Nhả cò kết thúc loạt." },
  homing: { name: "Tên lửa", color: "#6f777d", description: "Khóa xe trong bán kính 300 px sau 1,5 giây, có thể đuổi cả bạn · 1 quả" },
  frag: { name: "Bom mảnh", color: "#8b6039", description: "Bấm để bắn bom, nhả rồi bấm lại để nổ thành mảnh · 1 quả" },
  mine: { name: "Mìn", color: "#686844", description: "Đặt sau xe, tự ẩn; giẫm lên sẽ lộ và nổ khi xe di chuyển tiếp · 1 quả" },
  deathray: { name: "Tia xuyên tường", color: "#9a394d", description: "Nạp 2 giây, khóa xe rồi bắn tia xuyên các vách trong map · 1 phát" },
  teleport: { name: "Dịch chuyển", color: "#7c4dff", description: "Bắn điểm neo, kích hoạt lần hai để dịch chuyển tới đó · 1 lần" },
  ricochet: { name: "Nảy hỗn loạn", color: "#f59e0b", description: "Đạn đổi hướng ngẫu nhiên mỗi khi chạm tường · 2 viên" },
  cloaked: { name: "Tàng hình", color: "#38bdf8", description: "Đạn biến mất rồi xuất hiện lại theo chu kỳ · 2 viên" },
  nuclear: { name: "Bom hạt nhân", color: "#ef4444", description: "Oanh kích 5 đợt, tự dự đoán hướng di chuyển của đối thủ · 1 lần" },
};

// Every pickup is a single use, except gatling which fires a short burst.
export const WEAPON_AMMO: Record<WeaponKind, number> = {
  laser: 1, shotgun: 1, gatling: 24, homing: 1, frag: 1, mine: 1,
  deathray: 1, teleport: 1, ricochet: 1, cloaked: 1, nuclear: 1,
};
export const WEAPON_KINDS = Object.keys(WEAPONS) as WeaponKind[];
