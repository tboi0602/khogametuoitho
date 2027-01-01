"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { UsersThree } from "@phosphor-icons/react";
import { endPartyRound, followedGame, idlePartyView, partyView, subscribeParty } from "@/core/party/party-session";
import styles from "./party-bar.module.css";

/** On a game page opened from the shared room: the way back, for the host with the whole group. */
export function PartyBar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = useSyncExternalStore(subscribeParty, partyView, idlePartyView);
  const open = view.status === "open" && !!view.state;
  const host = view.role === "host";
  const launch = view.state?.launch ?? null;
  const here = pathname?.startsWith("/play") ?? false;

  // The host closed this game: the guests who followed it go back too.
  const ended = open && here && !host && !launch && !!followedGame() && followedGame() === searchParams.get("game");
  useEffect(() => {
    if (ended) router.push("/phong-chung/");
  }, [ended, router]);

  if (!open || !here || searchParams.get("step") === "game") return null;
  const back = () => {
    if (host) endPartyRound();
    router.push("/phong-chung/");
  };
  return (
    <aside className={styles.bar} aria-label="Phòng chung">
      <UsersThree size={18} weight="fill" aria-hidden="true" />
      <span className={styles.label}>Phòng chung {view.state!.code} · {view.state!.members.length} người</span>
      <button type="button" className={styles.back} onClick={back}>
        {host ? "Cả nhóm về phòng chung" : "Về phòng chung"}
      </button>
    </aside>
  );
}
