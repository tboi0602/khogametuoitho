type GameAvatarProps = { game: "caro" | "block-duel" };

export default function GameAvatar({ game }: GameAvatarProps) {
  if (game === "caro") return <span className="game-avatar game-avatar--caro" aria-hidden="true"><svg viewBox="0 0 48 48"><rect x="5" y="5" width="38" height="38" rx="6"/><path d="m14 14 20 20M34 14 14 34"/><circle cx="31" cy="17" r="6"/></svg></span>;
  return <span className="game-avatar game-avatar--block-duel" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M8 12h14v14H8z"/><path d="M26 12h14v14H26z"/><path d="M17 27h14v14H17z"/></svg></span>;
}
