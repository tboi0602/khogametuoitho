export type TankCharacter = "green" | "red" | "luffy" | "zoro" | "sanji";

export const TANK_CHARACTERS: ReadonlyArray<{ id: TankCharacter; name: string; description: string }> = [
  { id: "green", name: "Tank xanh", description: "Chiến binh mặc định" },
  { id: "red", name: "Tank đỏ", description: "Biến thể đỏ" },
  { id: "luffy", name: "Luffy", description: "Phong cách hải tặc" },
  { id: "zoro", name: "Zoro", description: "Phong cách kiếm sĩ" },
  { id: "sanji", name: "Sanji", description: "Phong cách đầu bếp" },
];

export const TANK_CHARACTER_IDS = TANK_CHARACTERS.map(({ id }) => id) as TankCharacter[];

export function isTankCharacter(value: unknown): value is TankCharacter {
  return typeof value === "string" && TANK_CHARACTER_IDS.includes(value as TankCharacter);
}
