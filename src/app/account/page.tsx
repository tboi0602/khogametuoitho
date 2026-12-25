import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import AccountClient from "./AccountClient";

export const metadata: Metadata = { title: "Tài khoản" };

export default function AccountPage() {
  return (
    <main>
      <div className="page-shell">
        <SiteHeader />
        <AccountClient />
      </div>
    </main>
  );
}
