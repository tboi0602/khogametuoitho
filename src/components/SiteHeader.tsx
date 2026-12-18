import Link from "next/link";
import { GameController } from "@phosphor-icons/react/dist/ssr";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Kho game lỏ, trang chủ">
        <span className="brand-mark"><GameController size={22} weight="fill" /></span>
        <span>Kho game lỏ</span>
      </Link>
    </header>
  );
}
