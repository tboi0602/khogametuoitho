import { AccountLink } from "@/components/account/AccountLink";
import Link from "next/link";
import { GearSix } from "@phosphor-icons/react/dist/ssr";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Kho game lỏ, trang chủ">
        <AnimalAvatar name="Mèo" size={40} />
        <span>Kho game lỏ</span>
      </Link>
      <AccountLink />
      <Link className="header-action" href="/setting/" prefetch={false} aria-label="Cài đặt" title="Cài đặt">
        <GearSix size={22} weight="bold" aria-hidden="true" />
      </Link>
    </header>
  );
}
