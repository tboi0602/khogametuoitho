import type { Metadata } from "next";
import SettingClient from "./SettingClient";

export const metadata: Metadata = {
  title: "Cài đặt kho game",
  robots: { index: false, follow: false },
};

export default function SettingPage() {
  return <SettingClient />;
}
