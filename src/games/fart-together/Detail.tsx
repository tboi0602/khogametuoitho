import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Compass, Keyboard, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { ModeLink } from "@/components/ReleaseControls";

// Server-rendered landing page for /games/fart-together/.
export default function FartTogetherDetail({ roomEntry }: { roomEntry: React.ReactNode }) {
  return (
    <main className="detail-page">
      <header className="compact-header">
        <Link href="/">
          <ArrowLeft size={20} /> Kho game
        </Link>
        <span>Fart Together</span>
      </header>

      <section className="game-detail-hero">
        <div className="detail-copy reveal">
          <p className="kicker">Co-op vật lý 3D · Góc nhìn thứ 3 · 1–8 người</p>
          <h1>
            Không mái chèo.
            <br />
            Chỉ có phản lực.
          </h1>
          <p>
            Cùng tới 8 chú hà mã chen chúc quanh chiếc bè tròn vượt 3 tuyến sông siêu dài (9–10 chặng) đầy thác ngược, mạch nước Geyser, cối xay, cửa gai và cá sấu rượt đuổi bằng sức mạnh xì hơi kéo dài!
          </p>
          {roomEntry}
          <div className="button-row">
            <ModeLink className="button primary" id="fart-together" mode="create">
              Tạo phòng <ArrowRight size={19} />
            </ModeLink>
            <ModeLink className="button secondary" id="fart-together" mode="local">
              Chơi local / đơn
            </ModeLink>
          </div>
        </div>
        <div className="detail-art reveal delay-1">
          <Image
            src="/games/fart-together/cover-1280.webp"
            alt="Ba chú hà mã cưỡi chiếc bè phao tròn vàng cam vượt sông bằng phản lực xì hơi, phía sau có cá sấu rượt đuổi"
            fill
            priority
            sizes="(max-width: 767px) 100vw, 50vw"
          />
        </div>
      </section>

      <section className="game-instructions" aria-labelledby="instructions-title">
        <div className="detail-section-heading">
          <p className="kicker">Hướng dẫn trong game</p>
          <h2 id="instructions-title">Cách chơi Fart Together</h2>
        </div>
        <div className="rules-grid">
          <article>
            <Keyboard size={30} />
            <h3>Vật lý bè tròn &amp; xả khí kéo dài</h3>
            <p>
              Di chuyển quanh mép bè bằng A/D (hoặc ←/→) và giữ Space để xì hơi liên tục kéo dài. Phản lực đẩy bè ngược phía bạn đứng: đứng sau để phóng thẳng, đứng trước để phanh, còn khi đông người (tối đa 8 hà mã) mọi người sẽ húc nhau xoay vòng cực hỗn loạn!
            </p>
          </article>
          <article>
            <UsersThree size={30} />
            <h3>Đồng nhịp, thanh Gas &amp; Tát bạn</h3>
            <p>
              Khi 2 người trở lên xì cùng hướng và gần cùng nhịp, cả đội nhận thưởng Đồng bộ (+28% lực đẩy). Giữ phím xì khi hết gas quá lâu sẽ gặp “sự cố” làm chậm bè — và bạn hoàn toàn có thể nhấn F để tát nhắc đồng đội phá nhịp!
            </p>
          </article>
          <article>
            <Compass size={30} />
            <h3>3 tuyến sông dài &amp; 3 độ khó</h3>
            <p>
              Chinh phục Đại Giang Rừng Rậm, Hẻm Cối Xay Điên Cuồng và Địa Ngục Cá Sấu Dung Nham với 9–10 checkpoint, mạch nước Geyser phun trào, thác ngược dòng và nhiều đợt cá sấu rượt. Nhấn ESC bất cứ lúc nào để mở hướng dẫn &amp; cài đặt.
            </p>
          </article>
        </div>
      </section>

      <section className="controls-strip">
        <div>
          <span>Chạy quanh bè</span>
          <kbd>A</kbd>
          <kbd>D</kbd>
          <kbd>←</kbd>
          <kbd>→</kbd>
        </div>
        <div>
          <span>Xì phản lực</span>
          <kbd>SPACE</kbd>
          <kbd>W</kbd>
          <kbd>↑</kbd>
        </div>
        <div>
          <span>Tát đồng đội</span>
          <kbd>F</kbd>
          <kbd>/</kbd>
        </div>
        <div>
          <span>Camera / Hướng dẫn</span>
          <kbd>C</kbd>
          <kbd>ESC</kbd>
        </div>
      </section>
    </main>
  );
}
