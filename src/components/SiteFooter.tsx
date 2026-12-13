import { GameController } from "@phosphor-icons/react/dist/ssr";
import { availableGames, type GameId } from "@/games/catalog";
import styles from "./SiteFooter.module.css";

const references: Record<GameId, React.ReactNode> = {
  "mist-herd": (
    <>Lấy cảm hứng từ <a href="https://store.steampowered.com/app/2708450/Oh_Deer/">Oh Deer</a> của Cozy Cabin Studios.</>
  ),
  "tank-maze": (
    <>Cùng thể loại xe tăng mê cung với <a href="https://tanktrouble.com/">TankTrouble</a>.</>
  ),
  "block-duel": (
    <>Tham khảo cách tính điểm và chọn đối thủ của <a href="https://tetr.io/">TETR.IO</a>.</>
  ),
  caro: <>Theo luật cờ ca rô Việt Nam, cần năm quân liên tiếp còn trống ít nhất một đầu.</>,
  "tien-len": (
    <>Theo luật Tiến Lên miền Nam. Xem thêm <a href="https://www.pagat.com/climbing/thirteen.html">các biến thể trên Pagat</a>.</>
  ),
  "chaos-world": (
    <>Cùng thể loại đối kháng vật lý với <a href="https://store.steampowered.com/app/285900/Gang_Beasts/">Gang Beasts</a>.</>
  ),
  "bleach-vs-naruto": <>Bản mod Anime M.U.G.E.N của Kizuma Gaming và Makoto Itou.</>,
  "sky-cup": (
    <>Cùng thể loại bóng đá đầu to với <a href="https://www.headball2.com/">Head Ball 2</a>.</>
  ),
};

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.intro}>
        <strong><GameController size={24} weight="fill" aria-hidden="true" />Kho Game Tuổi Thơ</strong>
        <p>Trang web chỉ phục vụ mục đích giải trí, không nhằm mục đích thương mại.</p>
      </div>
      <details>
        <summary>Nguồn game tham khảo</summary>
        <dl>
          {availableGames.map(({ id, name }) => (
            <div key={id}>
              <dt>{name}</dt>
              <dd>{references[id]}</dd>
            </div>
          ))}
        </dl>
        <p>
          Nguồn hiệu ứng âm thanh của{" "}
          <a href="/games/mist-herd/audio/credits.txt">Hươu Giữa Sương</a> và{" "}
          <a href="/games/sky-cup/audio/credits.txt">Siêu Cúp Sân Mây</a>.
        </p>
      </details>
    </footer>
  );
}
