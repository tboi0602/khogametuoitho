import Link from "next/link";
import { GameController } from "@phosphor-icons/react/dist/ssr";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Kho Game Tuổi Thơ, trang chủ">
        <span className="brand-mark"><GameController size={22} weight="fill" /></span>
        <span>Kho Game Tuổi Thơ</span>
      </Link>
      <nav aria-label="Điều hướng chính">
        <Link href="/#games">Kho game</Link>
        <Link href="/games/tank-maze/">Cách chơi</Link>
        <Link className="nav-cta" href="/play/?game=tank-maze&mode=local">Chơi ngay</Link>
      </nav>
    </header>
  );
}
