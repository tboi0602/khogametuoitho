import type { GameId } from "@/games/catalog";

export type RoomEntryTheme = {
  id: GameId;
  badge: string;
  title: string;
  tagline: string;
  chips: readonly string[];
  createLabel: string;
  cover: string;
  /** Decorative watermark symbols/accents rendered in the hero card header. */
  motifs: readonly string[];
};

export const ROOM_ENTRY_THEMES: Record<GameId, RoomEntryTheme> = {
  "fart-together": {
    id: "fart-together",
    badge: "Co-op vật lý 3D · 1–8 người",
    title: "Fart Together",
    tagline: "Tụ tập tới 8 chú hà mã chen chúc trên cùng một chiếc bè tròn, xả phản lực vượt 3 tuyến sông dài đầy bẫy, Geyser và cá sấu!",
    chips: ["3 tuyến sông dài", "Mạch nước Geyser", "Đồng nhịp +28%", "Tát đồng đội"],
    createLabel: "Mở phòng Fart Together",
    cover: "/games/fart-together/cover-640.webp",
    motifs: ["💨", "★", "🐊"],
  },
  "lat-dat": {
    id: "lat-dat",
    badge: "Đấu trường vật lý 3D",
    title: "Lật Đật",
    tagline: "Đẩy đối thủ khỏi đảo, trộm tranh bảo tàng hay truyền bom trong hầm mỏ khoáng sản!",
    chips: ["Đấu sinh tồn", "Truyền Bom", "Trộm Tranh", "Trộm Xoài"],
    createLabel: "Tạo phòng Lật Đật",
    cover: "/games/lat-dat/cover-640.webp",
    motifs: ["★", "⚡", "💣"],
  },
  "tron-trong-tranh": {
    id: "tron-trong-tranh",
    badge: "Trốn tìm 3D · Tô màu ngụy trang",
    title: "Trốn Tìm",
    tagline: "Leo tường, hòa màu vào bức tranh và truy tìm đồng đội bằng súng sơn trên 5 bản đồ!",
    chips: ["5 bản đồ", "Súng sơn", "Ngụy trang"],
    createLabel: "Mở phòng Trốn Tìm",
    cover: "/games/tron-trong-tranh/cover-640.webp",
    motifs: ["●", "▲", "◆"],
  },
  "mist-herd": {
    id: "mist-herd",
    badge: "Rừng sương đêm · Ẩn thân & Đi săn",
    title: "Giả Nai",
    tagline: "Hóa hươu trà trộn giữa đàn. Khi màn sương tím buông xuống, đàn hươu sẽ săn ngược thợ săn!",
    chips: ["Hóa hươu", "Cung phép", "Sương tím"],
    createLabel: "Vào khu rừng sương",
    cover: "/games/mist-herd/cover-640.webp",
    motifs: ["✦", "☾", "✧"],
  },
  "tank-maze": {
    id: "tank-maze",
    badge: "Mê cung chiến thuật · Đạn nảy tường",
    title: "Bắn Xe Tăng",
    tagline: "Tính góc đạn nảy tường cực căng trong mê cung ngẫu nhiên — chạm 5 điểm để vô địch!",
    chips: ["Mê cung ngẫu nhiên", "Đạn nảy tường", "Đấu 5 điểm"],
    createLabel: "Triển khai phòng đấu",
    cover: "/games/tank-maze/cover-640.webp",
    motifs: ["+", "◎", "▣"],
  },
  caro: {
    id: "caro",
    badge: "Đấu trí theo lượt · Bàn cờ vô hạn",
    title: "Cờ Caro",
    tagline: "Mỗi nước đi đều quyết định — nối đủ 5 quân liên tiếp còn trống đầu để chốt hạ đối thủ!",
    chips: ["Bàn vô hạn", "Chặn 2 đầu", "1 vs 1"],
    createLabel: "Mở bàn cờ mới",
    cover: "/games/caro/cover-640.webp",
    motifs: ["✕", "○", "✕"],
  },
  "tien-len": {
    id: "tien-len",
    badge: "Game bài Miền Nam · 2–4 người",
    title: "Tiến Lên",
    tagline: "Chặt heo, tung tứ quý, kéo sảnh dài và đua về nhất trên chiếu bài trực tuyến!",
    chips: ["Chặt heo", "Tứ quý", "2–4 người"],
    createLabel: "Mở sòng bài mới",
    cover: "/games/tien-len/cover-640.webp",
    motifs: ["♠", "♥", "♦", "♣"],
  },
  "bleach-vs-naruto": {
    id: "bleach-vs-naruto",
    badge: "Đối kháng 1v1 · Chọn tướng & Trợ thủ",
    title: "Naruto vs One Piece",
    tagline: "Chọn đấu sĩ yêu thích, gọi trợ thủ tung tuyệt chiêu và phân định cao thấp ngay!",
    chips: ["1 vs 1", "Trợ thủ", "Tuyệt chiêu"],
    createLabel: "Tạo đài quyết đấu",
    cover: "/games/bleach-vs-naruto/cover-640.webp",
    motifs: ["⚡", "✦", "🔥"],
  },
  "long-tieng": {
    id: "long-tieng",
    badge: "Lồng tiếng · 2–8 người",
    title: "Lồng Tiếng",
    tagline: "Tải clip lên, máy chia vai ngẫu nhiên, cả hội thu giọng rồi xem bản ghép!",
    chips: ["Tự cắt lời", "Vietsub", "Tải video về"],
    createLabel: "Mở phòng lồng tiếng",
    cover: "/games/long-tieng/cover-640.webp",
    motifs: ["♪", "★"],
  },
  "ve-doan-tu": {
    id: "ve-doan-tu",
    badge: "Vẽ & đoán chữ",
    title: "Vẽ Đoán Từ",
    tagline: "Rủ bạn bè, cầm bút, vẽ thử vào tờ giấy lớn!",
    chips: ["Vẽ đoán", "Tam sao thất bản"],
    createLabel: "Tạo phòng mới",
    cover: "/games/ve-doan-tu/cover-640.webp",
    motifs: ["✎", "★"],
  },
};
