import Image from "next/image";
import Link from "next/link";
import { Play, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { AnimalPeek, AnimalPet } from "@/components/avatars/AnimalFigure";
import { GameBadge, ReleasedOnly } from "@/components/ReleaseControls";
import { games, type GameId } from "@/games/catalog";
import QuickJoin from "./QuickJoin";
import { SiteHeader } from "@/components/SiteHeader";

// Each game's mascot, picked through the same first-letter animals as the players.
const MASCOTS: Record<GameId, string> = {
  "fart-together": "Voi", "ve-doan-tu": "Mèo", "long-tieng": "Khỉ", "tron-trong-tranh": "Ếch", "mist-herd": "Nai", "lat-dat": "Gấu",
  "tank-maze": "Cáo", caro: "P", "tien-len": "Thỏ", "bleach-vs-naruto": "Lợn",
};

export default function HomePage() {
  return (
    <main>
      <div className="page-shell home">
        <SiteHeader />

        <div className="home-hello">
          <AnimalPet name="Thỏ" size={104} wave className="home-pet home-pet--left" />
          <h1 id="games-title">Hôm nay chơi gì nè?</h1>
          <QuickJoin />
          <Link className="home-party" href="/phong-chung/">
            <UsersThree size={18} weight="fill" aria-hidden="true" />
            <span>Đi đông? <b>Mở phòng chung</b> để mời cả nhóm trước, chọn game sau</span>
          </Link>
          <AnimalPet name="Gấu" size={104} className="home-pet home-pet--right" />
        </div>

        <section className="catalog-section" id="games" aria-labelledby="games-title">
          <div className="game-grid">
            {games.map((game, index) => {
              return (
                <ReleasedOnly id={game.id} key={game.id}>
                <article
                  className={`game-card game-card--${game.id} reveal`}
                  style={{ animationDelay: `${index * 90}ms` }}
                >
                  <AnimalPeek name={MASCOTS[game.id]} size={82} className="game-card-peek" />
                  <Link prefetch={false} href={`/games/${game.id}/`} aria-label={`Mở trang ${game.name}`}>
                    <div className={`game-card-media game-card-media--${game.id}`}>
                      <Image
                        src={`/games/${game.id}/cover-640.webp`}
                        alt=""
                        fill
                        sizes="(max-width: 767px) 100vw, 33vw"
                      />
                      <GameBadge id={game.id} />
                    </div>

                    <div className="game-card-copy">
                      <h2>{game.name}</h2>
                      <p>{game.shortName}</p>
                      <span className="game-card-players"><UsersThree size={16} weight="fill" aria-hidden="true" />{game.players}</span>
                      <span className="game-card-play" aria-hidden="true"><Play size={22} weight="fill" />Chơi ngay</span>
                    </div>
                  </Link>
                </article>
                </ReleasedOnly>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
