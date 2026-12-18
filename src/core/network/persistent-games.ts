/** Games whose server session can replace match state without replacing sockets. */
export function hasPersistentMatches(game: string) {
  return ["ve-doan-tu", "tien-len", "mist-herd", "tron-trong-tranh"].includes(game);
}
