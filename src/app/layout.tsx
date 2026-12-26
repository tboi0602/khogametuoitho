import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { Baloo_2, Be_Vietnam_Pro, Bungee, Nunito, VT323 } from "next/font/google";
import "./globals.css";
import { AccountSync } from "@/components/account/AccountSync";
import { AutoHideScrollbars } from "@/components/AutoHideScrollbars";

const bodyFont = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  variable: "--font-body",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

// Arcade-sign headings and an LCD-style pixel face for labels and scores; both cover Vietnamese.
const displayFont = Bungee({
  subsets: ["latin", "vietnamese"],
  variable: "--font-display",
  weight: "400",
  display: "swap",
});

const pixelFont = VT323({
  subsets: ["latin", "vietnamese"],
  variable: "--font-pixel",
  weight: "400",
  display: "swap",
});

// The faces of the current look; the three above stay for screens that keep the old one.
const gameFont = Nunito({
  subsets: ["latin", "vietnamese"],
  variable: "--font-game",
  weight: ["500", "600", "700", "800", "900"],
  display: "swap",
});

const titleFont = Baloo_2({
  subsets: ["latin", "vietnamese"],
  variable: "--font-title",
  weight: ["600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Kho game lỏ", template: "%s | Kho game lỏ" },
  description: "Rủ bạn bè vào phòng và chơi lại những game tuổi thơ ngay trên trình duyệt.",
  icons: { icon: "/icon.svg", shortcut: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#e7eefb",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${bodyFont.variable} ${displayFont.variable} ${pixelFont.variable} ${gameFont.variable} ${titleFont.variable}`}>
      <body>
        {children}
        <SiteFooter />
        <AccountSync />
        <AutoHideScrollbars />
      </body>
    </html>
  );
}
