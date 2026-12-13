import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CardsThree, GameController, GridFour } from "@phosphor-icons/react/dist/ssr";
import { games } from "@/games/catalog";
import { SiteHeader } from "@/components/SiteHeader";

const coverIcons = {
  "block-duel": GridFour,
  caro: GridFour,
  "tien-len": CardsThree,
} as const;

export default function HomePage() {
  return (
    <main>
      <div className="page-shell">
        <SiteHeader />

        <section className="catalog-section" id="games" aria-labelledby="games-title">
          <div className="game-grid">
            {games.map((game, index) => {
              const CoverIcon = game.id === "tank-maze" || game.id === "chaos-world" || game.id === "bleach-vs-naruto" ? null : coverIcons[game.id];

              return (
                <article
                  className="game-card reveal"
                  style={{ animationDelay: `${index * 90}ms` }}
                  key={game.id}
                >
                  <Link prefetch={false} href={`/games/${game.id}/`} aria-label={`Mở trang ${game.name}`}>
                    <div className={`game-card-media game-card-media--${game.id}`}>
                      {game.id === "tank-maze" ? (
                        <Image
                          src="/games/tank-maze/cover-640.webp"
                          alt="Hai xe tăng đối đầu trong mê cung"
                          fill
                          sizes="(max-width: 767px) 100vw, 33vw"
                        />
                      ) : game.id === "chaos-world" ? (
                        <Image src="/games/chaos-world/construction.webp" alt="Công trường ban đêm" fill sizes="(max-width: 767px) 100vw, 33vw" />
                      ) : game.id === "block-duel" || game.id === "caro" || game.id === "bleach-vs-naruto" ? (
                        <Image src={`/games/${game.id}/cover-640.webp`} alt={`${game.name} avatar`} fill sizes="(max-width: 767px) 100vw, 33vw" />
                      ) : CoverIcon ? (
                        <CoverIcon size={96} weight="thin" aria-hidden="true" />
                      ) : null}
                      <span className={`status-badge ${game.status}`}>{game.status === "available" ? "Chơi ngay" : "Sắp ra mắt"}</span>
                    </div>

                    <div className="game-card-copy">
                      <div>
                        <h2>{game.name}</h2>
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
