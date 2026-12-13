import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { games } from "@/games/catalog";
import { SiteHeader } from "@/components/SiteHeader";

export default function HomePage() {
  return (
    <main>
      <div className="page-shell">
        <SiteHeader />

        <section className="catalog-section" id="games" aria-labelledby="games-title">
          <div className="game-grid">
            {games.map((game, index) => {
              return (
                <article
                  className="game-card reveal"
                  style={{ animationDelay: `${index * 90}ms` }}
                  key={game.id}
                >
                  <Link prefetch={false} href={`/games/${game.id}/`} aria-label={`Mở trang ${game.name}`}>
                    <div className={`game-card-media game-card-media--${game.id}`}>
                      <Image
                        src={`/games/${game.id}/cover-640.webp`}
                        alt=""
                        fill
                        sizes="(max-width: 767px) 100vw, 33vw"
                      />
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
    </main>
  );
}
