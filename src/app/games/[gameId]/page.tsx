import { RoomEntry } from "@/components/ReleaseControls";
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
  return <Detail roomEntry={game.online === false ? null : <RoomEntry id={game.id} />} />;
}
