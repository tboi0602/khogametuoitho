"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GearSix } from "@phosphor-icons/react/dist/ssr";
import { api } from "@/core/account/api";
import type { Profile } from "@/core/account/contracts";
import styles from "./AccountLink.module.css";
import { useProfile } from "./useProfile";

/** Shown only once the server says the signed-in account is an admin; the browser's copy is not trusted. */
export function SettingsLink() {
  const username = useProfile()?.username;
  const [admin, setAdmin] = useState("");

  useEffect(() => {
    if (!username) return;
    let alive = true;
    void api<{ profile: Profile }>("me", { account: username }).then((answer) => {
      if (alive) setAdmin(answer.ok && answer.data.profile.admin ? username : "");
    });
    return () => { alive = false; };
  }, [username]);

  if (!username || admin !== username) return null;
  return (
    <Link className={`header-action ${styles.settings}`} href="/setting/" prefetch={false} aria-label="Cài đặt" title="Cài đặt">
      <GearSix size={22} weight="bold" aria-hidden="true" />
    </Link>
  );
}
