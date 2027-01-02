export type GameId = "fart-together" | "tank-maze" | "caro" | "tien-len" | "bleach-vs-naruto" | "mist-herd" | "tron-trong-tranh" | "ve-doan-tu" | "lat-dat" | "long-tieng";

export type GameCatalogItem = {
  id: GameId;
  name: string;
  shortName: string;
  description: string;
  players: string;
  minPlayers: number;
  maxPlayers: number;
  // Player counts offered for shared-device play; empty when the game has no local mode.
  localPlayers: readonly number[];
  online?: boolean;
  genre: string;
  status: "available" | "planned";
  accent: string;
  /** The game draws its own create/join and lobby screens (`Entry` in its client module). */
  ownScreens?: boolean;
};

export const games: readonly GameCatalogItem[] = [
  {
    id: "fart-together",
    name: "Fart Together",
    shortName: "Lái bè bằng phản lực",
    description: "Cùng 1–8 người hóa hà mã chen chúc trên chiếc bè tròn, phối hợp xì hơi kéo dài vượt 3 tuyến sông dài đầy mạch nước Geyser, cối xay và cá sấu!",
    players: "1–8 người",
    minPlayers: 2,
    maxPlayers: 8,
    localPlayers: [1, 2, 3, 4],
    online: true,
    genre: "Co-op vật lý 3D",
    status: "available",
    accent: "#7ce0d3",
  },
  {
    id: "lat-dat", name: "Lật Đật", shortName: "Đấu trường SOLO",
    description: "Chọn đấu trường, tranh vũ khí và hất bạn bè khỏi đảo. Ai đạt số ván thắng đã chọn trước sẽ giành cúp SOLO!",
    players: "1–10 người", minPlayers: 2, maxPlayers: 10, localPlayers: [1], online: true,
    genre: "Đối kháng vật lý 3D", status: "available", accent: "#ffb3c7",
  },
  {
    id: "ve-doan-tu",
    name: "Vẽ Đoán Từ",
    shortName: "Vẽ hình đoán chữ",
    description: "Mỗi lượt một người vẽ từ bí mật trên tờ giấy lớn. Có thêm tam sao thất bản và vẽ nối tiếp: mỗi người vẽ một phần, cuối ván ghép lại thành tranh.",
    players: "2–10 người",
    minPlayers: 2,
    maxPlayers: 10,
    localPlayers: [],
    online: true,
    genre: "Vẽ & đoán",
    status: "available",
    accent: "#ffc93c",
    ownScreens: true,
  },
  {
    id: "long-tieng", name: "Lồng Tiếng", shortName: "Lồng tiếng cùng hội bạn",
    description: "Chủ phòng tải lên một đoạn video. Máy cắt lời thoại, làm vietsub và chia vai ngẫu nhiên; ai cũng thu giọng phần mình rồi cả nhóm xem bản ghép và tải về.",
    players: "2–8 người", minPlayers: 2, maxPlayers: 8, localPlayers: [], online: true,
    genre: "Lồng tiếng & ghép video", status: "available", accent: "#ff9fb2",
  },
  {
    id: "tron-trong-tranh", name: "Trốn tìm", shortName: "Tô màu để trốn",
    description: "Leo tường, tô màu ngụy trang trên 5 bản đồ và tìm bạn bằng súng sơn.",
    players: "2–10 người · Solo", minPlayers: 2, maxPlayers: 10, localPlayers: [1], online: true,
    genre: "Trốn tìm 3D", status: "available", accent: "#ffdf96",
  },
  {
    id: "mist-herd", name: "Giả nai", shortName: "Trốn tìm trong rừng",
    description: "Hóa hươu trà trộn vào đàn hoặc cầm cung phép tìm bạn. Khi sương tím buông xuống, đàn hươu săn ngược!",
    players: "2–10 người · Solo", minPlayers: 2, maxPlayers: 10, localPlayers: [1], online: true,
    genre: "Trốn tìm 3D", status: "available", accent: "#a8e5af",
  },
  {
    id: "tank-maze",
    name: "Bắn xe tăng",
    shortName: "Xe tăng mê cung",
    description: "Đấu xe tăng trong mê cung ngẫu nhiên. Đạn nảy tường, trận thắng khi đạt 5 điểm.",
    players: "2–10 người",
    minPlayers: 2,
    maxPlayers: 10,
    localPlayers: [2, 3],
    genre: "Đối kháng realtime",
    status: "available",
    accent: "#d8ff4f",
  },
  {
    id: "caro",
    name: "Caro",
    shortName: "Năm quân liên tiếp",
    description: "Bàn cờ vô hạn cho hai người. Nối năm quân liên tiếp và để trống ít nhất một đầu để thắng.",
    players: "2 người",
    minPlayers: 2,
    maxPlayers: 2,
    localPlayers: [2],
    genre: "Theo lượt",
    status: "available",
    accent: "#d8ff4f",
  },
  {
    id: "tien-len",
    name: "Tiến Lên",
    shortName: "Miền Nam",
    description: "Chặt heo, mở sảnh và đua về nhất trên bàn bài trực tuyến.",
    players: "2–4 người",
    minPlayers: 2,
    maxPlayers: 4,
    localPlayers: [],
    genre: "Game bài",
    status: "available",
    accent: "#d8ff4f",
  },
  {
    id: "bleach-vs-naruto", name: "Naruto vs One Piece", shortName: "Naruto vs One Piece",
    description: "Chọn đấu sĩ và trợ thủ để đối kháng trên cùng máy hoặc trong phòng hai người.",
    players: "2 người", minPlayers: 2, maxPlayers: 2, localPlayers: [2], online: true,
    genre: "Đối kháng", status: "available", accent: "#ffa659",
  },
] as const;

export function getGame(id: string) {
  return games.find((game) => game.id === id);
}

export const availableGames = games.filter((game) => game.status === "available");
