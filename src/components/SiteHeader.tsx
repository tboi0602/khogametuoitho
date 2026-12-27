import { AccountLink } from "@/components/account/AccountLink";
import { SettingsLink } from "@/components/account/SettingsLink";
import { QuickJoinButton } from "@/components/QuickJoinModal";
import Link from "next/link";
import { AnimalAvatar } from "@/components/avatars/AnimalAvatar";
import modalStyles from "./quick-join-modal.module.css";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/" aria-label="Kho game lỏ, trang chủ">
        <AnimalAvatar name="Mèo" size={40} />
        <span>Kho game lỏ</span>
      </Link>
      <div className={modalStyles.actionsWrap}>
        <QuickJoinButton />
        <AccountLink />
        <SettingsLink />
      </div>
    </header>
  );
}
