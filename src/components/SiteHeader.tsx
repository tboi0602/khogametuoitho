import { AccountLink } from "@/components/account/AccountLink";
import Link from "next/link";
import { GameController, GearSix } from "@phosphor-icons/react/dist/ssr";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Kho game lỏ, trang chủ">
        <span className="brand-mark"><GameController size={22} weight="fill" /></span>
        <span>Kho game lỏ</span>
      </Link>
      <AccountLink />
      <Link className="header-action" href="/setting/" prefetch={false} aria-label="Cài đặt" title="Cài đặt">
        <GearSix size={20} weight="bold" aria-hidden="true" />
      </Link>
    </header>
  );
}
