"use client";

import { useEffect, useState } from "react";
import type { Profile } from "@/core/account/contracts";
import { api } from "@/core/account/api";
import { signedIn } from "@/core/account/session";
import { useProfile } from "@/components/account/useProfile";
import { RecoveryCode } from "./RecoveryCode";
import { SignInForms } from "./SignInForms";
import { ProfilePanel } from "./ProfilePanel";
import styles from "./account.module.css";

export default function AccountClient() {
  const profile = useProfile();
  const [checked, setChecked] = useState(false);
  const [expired, setExpired] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    let alive = true;
    void api<{ profile: Profile }>("me").then((answer) => {
      if (!alive) return;
      if (answer.ok) {
        void signedIn(answer.data.profile);
      } else if (answer.status === 401) setExpired(true);
      setChecked(true);
    });
    return () => { alive = false; };
  }, []);

  const enter = (next: Profile, recoveryCode?: string) => {
    setExpired(false);
    if (recoveryCode) setCode(recoveryCode);
    void signedIn(next);
  };

  return (
    <section className={styles.card} aria-busy={!checked}>
      {code ? <RecoveryCode code={code} onDone={() => setCode("")} />
        : !checked ? <p className={styles.note}>Đang kiểm tra tài khoản…</p>
          : profile && !expired ? <ProfilePanel profile={profile} />
            : <>
              {profile && <p role="status" className={styles.note}>Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục lưu.</p>}
              <SignInForms onSignedIn={enter} />
            </>}
    </section>
  );
}
