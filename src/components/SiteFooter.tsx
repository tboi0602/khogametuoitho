import { GameController } from "@phosphor-icons/react/dist/ssr";
import { availableGames, type GameId } from "@/games/catalog";
import styles from "./SiteFooter.module.css";

const references: Record<GameId, React.ReactNode> = {
  "fart-together": (
    <>Lấy cảm hứng từ <a href="https://store.steampowered.com/app/5117550/Fart_Together/">Fart Together</a> của GamesMrkt. Cơ chế vật lý bè tròn, 3 bản đồ sông, đồ họa và âm thanh là bản tự làm.</>
  ),
  "lat-dat": (
    <>Đấu trường đối kháng với chuyển động ragdoll lấy cảm hứng từ <a href="https://store.steampowered.com/app/477160/Human_Fall_Flat/">Human: Fall Flat</a> của No Brakes Games. Nhân vật, màn chơi, hình ảnh và âm thanh là bản tự làm.</>
  ),
  "ve-doan-tu": (
    <>Cùng thể loại vẽ hình đoán từ với <a href="https://skribbl.io/">skribbl.io</a>, dùng bộ từ tiếng Việt tự soạn và công thức điểm riêng.</>
  ),
  "long-tieng": (
    <>Lấy cảm hứng từ chế độ Nhân vật của Dub Together. Video do người chơi tự tải lên, nhận diện lời thoại bằng Workers AI.</>
  ),
  "tron-trong-tranh": (
    <>Lấy cảm hứng từ <a href="https://store.steampowered.com/app/4704690/">MECCHA CHAMELEON</a> của lemorion_1224. <a href="/games/tron-trong-tranh/audio/preview.html">Nghe thử hiệu ứng tự tạo</a>.</>
  ),
  "mist-herd": (
    <>Lấy cảm hứng từ <a href="https://store.steampowered.com/app/2708450/Oh_Deer/">Oh Deer</a> của Cozy Cabin Studios.</>
  ),
  "tank-maze": (
    <>Cùng thể loại xe tăng mê cung với <a href="https://tanktrouble.com/">TankTrouble</a>.</>
  ),
  caro: <>Theo luật cờ ca rô Việt Nam, cần năm quân liên tiếp còn trống ít nhất một đầu.</>,
  "tien-len": (
    <>Theo luật Tiến Lên miền Nam. Xem thêm <a href="https://www.pagat.com/climbing/thirteen.html">các biến thể trên Pagat</a>.</>
  ),
  "bleach-vs-naruto": <>Bản mod Anime M.U.G.E.N của Kizuma Gaming và Makoto Itou.</>,
};

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.intro}>
        <strong><GameController size={24} weight="fill" aria-hidden="true" />Kho game lỏ</strong>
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
          <a href="/games/mist-herd/audio/credits.txt">Giả nai</a>.
        </p>
      </details>
    </footer>
  );
}
