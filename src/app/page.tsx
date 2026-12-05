import Image from "next/image";
import Link from "next/link";
import { ArrowRight, GameController, Keyboard, ShareNetwork, Users } from "@phosphor-icons/react/dist/ssr";
import { SiteHeader } from "@/components/SiteHeader";
import { games } from "@/catalog/games";

export default function HomePage() {
  return (
    <main>
      <div className="page-shell">
        <SiteHeader />
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy reveal">
            <p className="kicker">Mở phòng. Gửi mã. Vào trận.</p>
            <h1 id="hero-title">Game cũ,<br /><span>cuộc vui mới.</span></h1>
            <p className="hero-lead">Kho game tuổi thơ để nhóm bạn chơi cùng nhau, ngay trên trình duyệt.</p>
            <div className="button-row">
              <Link className="button primary" href="/play/?game=tank-maze&mode=create">
                Tạo phòng <ArrowRight size={19} weight="bold" />
              </Link>
              <Link className="button secondary" href="/games/tank-maze/">Xem cách chơi</Link>
            </div>
          </div>
          <Link className="hero-art reveal delay-1" href="/games/tank-maze/" aria-label="Khám phá Tank Maze">
            <Image
              src="/games/tank-maze/key-art.png"
              alt="Hai xe tăng đấu nhau trong một mê cung tối"
              fill
              priority
              sizes="(max-width: 767px) 100vw, 54vw"
            />
            <span className="art-caption"><b>Đang mở</b> Tank Maze</span>
          </Link>
        </section>
      </div>

      <section className="how-it-works" aria-label="Cách bắt đầu">
        <div className="step"><ShareNetwork size={27} /><strong>Tạo phòng</strong><span>Nhận mã mời riêng</span></div>
        <div className="step"><Users size={27} /><strong>Rủ bạn bè</strong><span>Gửi link qua nhóm chat</span></div>
        <div className="step"><GameController size={27} /><strong>Vào trận</strong><span>Không cần cài đặt</span></div>
      </section>

      <section className="catalog-section" id="games" aria-labelledby="games-title">
        <div className="section-heading">
          <h2 id="games-title">Chọn một kèo<br />để bắt đầu.</h2>
          <p>Mỗi game là một module độc lập. Phòng chơi, kết nối và kết quả được dùng lại nhất quán.</p>
        </div>
        <div className="game-list">
          {games.map((game, index) => (
            <article className={`game-row ${game.status === "planned" ? "is-muted" : ""}`} key={game.id}>
              <span className="game-index" aria-hidden="true">0{index + 1}</span>
              <div>
                <h3>{game.name}</h3>
                <p>{game.shortName}</p>
              </div>
              <div className="game-meta"><span>{game.players}</span><span>{game.genre}</span></div>
              {game.status === "available" ? (
                <Link className="circle-link" href={`/games/${game.id}/`} aria-label={`Mở ${game.name}`}>
                  <ArrowRight size={23} weight="bold" />
                </Link>
              ) : <span className="coming-soon">Đang phát triển</span>}
            </article>
          ))}
        </div>
      </section>

      <section className="local-callout">
        <Keyboard size={40} weight="duotone" />
        <div><h2>Hai người, một bàn phím.</h2><p>Chơi local ngay để làm quen điều khiển và luật Tank Maze.</p></div>
        <Link className="button light" href="/play/?game=tank-maze&mode=local">Chơi local</Link>
      </section>

      <footer className="site-footer">
        <div><GameController size={24} weight="fill" /><strong>Kho Game Tuổi Thơ</strong></div>
        <p>Xây cho những buổi tối rủ nhau “một ván thôi”.</p>
      </footer>
    </main>
  );
}
