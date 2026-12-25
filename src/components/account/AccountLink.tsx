"use client";

import Link from "next/link";
import { UserCircle } from "@phosphor-icons/react/dist/ssr";
import { avatarUrl } from "@/core/account/avatar";
import { displayName } from "@/core/account/contracts";
import styles from "./AccountLink.module.css";
import { useProfile } from "./useProfile";

export function AccountLink() {
  const profile = useProfile();
  const label = profile ? `Trang cá nhân của ${displayName(profile)}` : "Đăng nhập";
  return (
    <Link className={styles.link} href="/account/" prefetch={false} aria-label={label} title={label}>
      {profile?.avatar
        // A private, already-resized picture from the Worker; next/image adds nothing here.
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className={styles.picture} src={avatarUrl(profile.avatar)} alt="" />
        : <UserCircle size={22} weight={profile ? "fill" : "bold"} aria-hidden="true" />}
      {profile ? <span><strong>{displayName(profile)}</strong>Trang cá nhân</span> : "Đăng nhập"}
    </Link>
  );
}
