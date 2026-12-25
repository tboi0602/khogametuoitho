import { AccountLink } from "@/components/account/AccountLink";
import { SettingsLink } from "@/components/account/SettingsLink";
import Link from "next/link";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Kho game lỏ, trang chủ">
        <AnimalAvatar name="Mèo" size={40} />
        <span>Kho game lỏ</span>
      </Link>
      <AccountLink />
      <SettingsLink />
    </header>
  );
}
