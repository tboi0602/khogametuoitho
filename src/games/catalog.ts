export type GameId = "tank-maze" | "caro" | "tien-len";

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
  genre: string;
  status: "available" | "planned";
  accent: string;
};

export const games: readonly GameCatalogItem[] = [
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
    id: "caro",
    name: "Caro",
    shortName: "Năm quân liên tiếp",
    description: "Caro 15 × 15 dành cho hai người, dùng chung hệ thống phòng chơi.",
    players: "2 người",
    minPlayers: 2,
    maxPlayers: 2,
    localPlayers: [2],
    genre: "Theo lượt",
    status: "planned",
    accent: "#d8ff4f",
  },
  {
    id: "tien-len",
    name: "Tiến Lên",
    shortName: "Miền Nam",
    description: "Bàn bốn người với bài riêng tư và thứ hạng đầy đủ.",
    players: "4 người",
    minPlayers: 4,
    maxPlayers: 4,
    localPlayers: [],
    genre: "Game bài",
    status: "planned",
    accent: "#d8ff4f",
  },
] as const;

export function getGame(id: string) {
  return games.find((game) => game.id === id);
}

export const availableGames = games.filter((game) => game.status === "available");
