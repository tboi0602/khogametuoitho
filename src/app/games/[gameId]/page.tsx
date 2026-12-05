import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Crosshair, Keyboard, ShareNetwork } from "@phosphor-icons/react/dist/ssr";
import { games, getGame } from "@/catalog/games";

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
          <Link className="button primary" href="/games/tank-maze/">Chơi Tank Maze</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="detail-page">
      <header className="compact-header">
        <Link href="/"><ArrowLeft size={20} /> Kho game</Link>
        <span>Tank Maze</span>
      </header>
      <section className="game-detail-hero">
        <div className="detail-copy reveal">
          <p className="kicker">Đối kháng realtime cho 2 người</p>
          <h1>Đạn nảy tường.<br />Bạn nảy số.</h1>
          <p>Lái xe tăng qua mê cung, tính góc phản xạ và đạt 5 điểm trước đối thủ.</p>
          <div className="button-row">
            <Link className="button primary" href="/play/?game=tank-maze&mode=create">Tạo phòng <ArrowRight size={19} /></Link>
            <Link className="button secondary" href="/play/?game=tank-maze&mode=local">Chơi local</Link>
          </div>
        </div>
        <div className="detail-art reveal delay-1">
          <Image src="/games/tank-maze/key-art.png" alt="Xe tăng bắn đạn nảy tường trong mê cung" fill priority sizes="(max-width: 767px) 100vw, 50vw" />
        </div>
      </section>

      <section className="rules-grid">
        <article><Keyboard size={30} /><h2>Điều khiển</h2><p>WASD để di chuyển, Space để bắn. Người chơi thứ hai dùng phím mũi tên và Enter ở chế độ local.</p></article>
        <article><Crosshair size={30} /><h2>Luật thắng</h2><p>Mỗi vòng, xe sống cuối nhận 1 điểm. Hai xe bị hạ cùng tick thì vòng hòa. Ai đạt 5 điểm trước sẽ thắng.</p></article>
        <article><ShareNetwork size={30} /><h2>Chơi online</h2><p>Host giữ trạng thái chính. Khách gửi thao tác và nhận snapshot qua kết nối WebRTC trực tiếp.</p></article>
      </section>
      <section className="controls-strip">
        <div><span>Di chuyển</span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div>
        <div><span>Xoay</span><kbd>←</kbd><kbd>→</kbd></div>
        <div><span>Bắn</span><kbd>SPACE</kbd></div>
      </section>
    </main>
  );
}
