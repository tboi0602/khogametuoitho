export type GameId = "tank-maze" | "block-duel" | "caro" | "tien-len" | "chaos-world" | "bleach-vs-naruto" | "sky-cup" | "mist-herd";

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
};

export const games: readonly GameCatalogItem[] = [
  {
    id: "mist-herd", name: "Hươu Giữa Sương", shortName: "Trốn tìm trong rừng",
    description: "Hóa hươu trà trộn vào đàn hoặc cầm cung phép tìm bạn. Khi sương tím buông xuống, đàn hươu săn ngược!",
    players: "2–10 người · Solo", minPlayers: 2, maxPlayers: 10, localPlayers: [1], online: true,
    genre: "Trốn tìm 3D", status: "available", accent: "#a8e5af",
  },
  {
    id: "tank-maze",
    name: "Tank Maze",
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
    id: "block-duel",
    name: "Block Duel",
    shortName: "Xếp khối · Solo & phòng 10 người",
    description: "Luyện tập, Sprint 40 hàng hoặc rủ bạn vào phòng 2–10 người. Xóa hàng để gửi rác và chạm 3 ván thắng.",
    players: "1–10 người",
    minPlayers: 2,
    maxPlayers: 10,
    localPlayers: [1],
    online: true,
    genre: "Xếp khối",
    status: "available",
    accent: "#c599f5",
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
    id: "chaos-world",
    name: "STICKMAN",
    shortName: "Hỗn chiến người que",
    description: "Túm, ném và hất đối thủ khỏi đấu trường Công trường. Người bị loại vẫn có thể hóa ma.",
    players: "2–16 người",
    minPlayers: 2,
    maxPlayers: 16,
    localPlayers: [1],
    genre: "Đối kháng vật lý",
    status: "available",
    accent: "#ffc16a",
  },
  {
    id: "bleach-vs-naruto", name: "Naruto vs One Piece", shortName: "Naruto vs One Piece",
    description: "Chọn đấu sĩ và trợ thủ để đối kháng trên cùng máy hoặc trong phòng hai người.",
    players: "2 người", minPlayers: 2, maxPlayers: 2, localPlayers: [2], online: true,
    genre: "Đối kháng", status: "available", accent: "#ffa659",
  },
  {
    id: "sky-cup", name: "Siêu Cúp Sân Mây", shortName: "Bóng đá đầu to",
    description: "Nhảy đánh đầu, sút vô lê và tung cú sút sao băng trong trận bóng đá 1 đấu 1.",
    players: "2 người", minPlayers: 2, maxPlayers: 2, localPlayers: [2], online: true,
    genre: "Thể thao", status: "available", accent: "#59e8db",
  },
] as const;

export function getGame(id: string) {
  return games.find((game) => game.id === id);
}

export const availableGames = games.filter((game) => game.status === "available");
