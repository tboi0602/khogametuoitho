import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { games, getGame } from "@/games/catalog";
import { gameDetails } from "@/games/details";

export function generateStaticParams() {
  return games.map(({ id }) => ({ gameId: id }));
}

export async function generateMetadata({ params }: { params: Promise<{ gameId: string }> }): Promise<Metadata> {
  const { gameId } = await params;
  const game = getGame(gameId);
  return game ? { title: game.name, description: game.description } : {};
}

export default async function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const game = getGame(gameId);
  if (!game) notFound();

  if (game.status === "planned") {
    return (
      <main className="detail-page">
        <header className="compact-header"><Link href="/"><ArrowLeft size={20} /> Kho game</Link></header>
        <section className="state-page">
          <p className="kicker">Đang phát triển</p>
          <h1>{game.name} sẽ vào kho sau.</h1>
          <p>{game.description}</p>
          <Link className="button primary" href="/">Chọn game khác</Link>
        </section>
      </main>
    );
  }

  const Detail = gameDetails[game.id];
  if (!Detail) notFound();
  const roomEntry = game.online === false ? null : (
    <form className="detail-join" action="/play/" method="get">
      <input type="hidden" name="game" value={game.id} />
      <input type="hidden" name="mode" value="join" />
      <label htmlFor="room-id">ID phòng</label>
      <div>
        <input id="room-id" name="room" type="text" inputMode="numeric" pattern="[0-9]{4}"
          maxLength={4} autoComplete="off" required placeholder="4 số, ví dụ 0427" />
        <button className="button primary" type="submit">Vào phòng</button>
      </div>
    </form>
  );
  return <Detail roomEntry={roomEntry} />;
}
