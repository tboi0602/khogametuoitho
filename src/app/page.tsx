import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CardsThree, GameController, GridFour } from "@phosphor-icons/react/dist/ssr";
import { availableGames, games } from "@/games/catalog";
import { SiteHeader } from "@/components/SiteHeader";

const coverIcons = {
  "block-duel": GridFour,
  caro: GridFour,
  "tien-len": CardsThree,
} as const;

const tickerItems = ["Tan học rồi", "Rủ bạn vào phòng", "Đạn nảy tường", "Chung một bàn phím", "Không cần cài đặt", "Online tới 10 người"];

export default function HomePage() {
  const featured = availableGames[0];
  return (
    <main>
      <div className="page-shell">
        <SiteHeader />

        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-copy reveal">
            <p className="kicker pixel-tag">Insert coin · 1P / 2P</p>
            <h1 id="home-title">Game tuổi thơ,<br />chơi lại cùng bạn.</h1>
            <p>Những trò từng chơi ở tiệm net, giờ mở ngay trên trình duyệt. Chung một bàn phím hoặc gửi link mời là vào trận.</p>
            <div className="button-row">
              {featured && <Link className="button primary" href={`/play/?game=${featured.id}`}>Chơi {featured.name} <ArrowRight size={19} weight="bold" aria-hidden="true" /></Link>}
              <Link className="button secondary" href="#games">Xem kho game</Link>
            </div>
          </div>
          <div className="home-hero-art reveal delay-1" aria-hidden="true">
            <div className="crt">
              <Image src="/games/tank-maze/key-art.png" alt="" fill priority sizes="(max-width: 900px) 100vw, 46vw" />
              <span className="crt-hud"><b>1UP</b> 00950</span>
              <span className="crt-hud right"><b>HI</b> 09999</span>
            </div>
            <span className="sticker">Mới!</span>
          </div>
        </section>
      </div>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map((copy) => <span key={copy}>{tickerItems.map((item) => <span key={item}>★ {item}</span>)}</span>)}
        </div>
      </div>

      <div className="page-shell">
        <section className="catalog-section" id="games" aria-labelledby="games-title">
          <div className="section-heading">
            <p className="kicker pixel-tag">Chọn băng</p>
            <h2 id="games-title">Kho game</h2>
          </div>
          <div className="game-grid">
            {games.map((game, index) => {
              const CoverIcon = game.id === "tank-maze" || game.id === "chaos-world" ? null : coverIcons[game.id];

              return (
                <article
                  className="game-card reveal"
                  style={{ animationDelay: `${index * 90}ms` }}
                  key={game.id}
                >
                  <Link href={`/games/${game.id}/`} aria-label={`Mở trang ${game.name}`}>
                    <div className={`game-card-media game-card-media--${game.id}`}>
                      {game.id === "tank-maze" ? (
                        <Image
                          src="/games/tank-maze/key-art.png"
                          alt="Hai xe tăng đối đầu trong mê cung"
                          fill
                          sizes="(max-width: 767px) 100vw, 33vw"
                        />
                      ) : game.id === "chaos-world" ? (
                        <Image src="/games/chaos-world/construction.webp" alt="Công trường ban đêm" fill sizes="(max-width: 767px) 100vw, 33vw" />
                      ) : game.id === "block-duel" || game.id === "caro" ? (
                        <Image src={`/games/${game.id}/key-art.png`} alt={`${game.name} avatar`} fill sizes="(max-width: 767px) 100vw, 33vw" />
                      ) : CoverIcon ? (
                        <CoverIcon size={96} weight="thin" aria-hidden="true" />
                      ) : null}
                      <span className={`status-badge ${game.status}`}>{game.status === "available" ? "Chơi ngay" : "Sắp ra mắt"}</span>
                    </div>

                    <div className="game-card-copy">
                      <div>
                        <h3>{game.name}</h3>
                        <p>{game.shortName}</p>
                      </div>
                      <div className="game-card-meta">
                        <span>{game.players}</span>
                        <span>{game.genre}</span>
                        <ArrowUpRight size={22} weight="bold" aria-hidden="true" />
                      </div>
                    </div>
                  </Link>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      <footer className="site-footer">
        <div><GameController size={24} weight="fill" aria-hidden="true" /><strong>Kho Game Tuổi Thơ</strong></div>
        <p>Mở game, gọi bạn, vào trận.</p>
      </footer>
    </main>
  );
}
