import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CardsThree, GameController, GridFour } from "@phosphor-icons/react/dist/ssr";
import { games } from "@/catalog/games";
import { SiteHeader } from "@/components/SiteHeader";

const coverIcons = {
  caro: GridFour,
  "tien-len": CardsThree,
} as const;

export default function HomePage() {
  return (
    <main>
      <div className="page-shell">
        <SiteHeader />

        <section className="catalog-section" id="games" aria-label="Kho game">
          <div className="game-grid">
            {games.map((game, index) => {
              const CoverIcon = game.id === "tank-maze" ? null : coverIcons[game.id];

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
                          priority
                          sizes="(max-width: 767px) 100vw, 64vw"
                        />
                      ) : CoverIcon ? (
                        <CoverIcon size={96} weight="thin" aria-hidden="true" />
                      ) : null}
                    </div>

                    <div className="game-card-copy">
                      <div>
                        <h2>{game.name}</h2>
                        <p>{game.shortName}</p>
                      </div>
                      <div className="game-card-meta">
                        <span>{game.players}</span>
                        <span>{game.status === "available" ? "Chơi ngay" : "Sắp ra mắt"}</span>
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
        <div><GameController size={24} weight="fill" /><strong>Kho Game Tuổi Thơ</strong></div>
        <p>Mở game, gọi bạn, vào trận.</p>
      </footer>
    </main>
  );
}
