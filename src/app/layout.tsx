import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { Be_Vietnam_Pro, Bungee, VT323 } from "next/font/google";
import "./globals.css";
import { AccountSync } from "@/components/account/AccountSync";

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

export const metadata: Metadata = {
  title: { default: "Kho game lỏ", template: "%s | Kho game lỏ" },
  description: "Rủ bạn bè vào phòng và chơi lại những game tuổi thơ ngay trên trình duyệt.",
  icons: { icon: "/icon.svg", shortcut: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f0dd" },
    { media: "(prefers-color-scheme: dark)", color: "#17182b" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${bodyFont.variable} ${displayFont.variable} ${pixelFont.variable}`}>
      <body>
        {children}
        <SiteFooter />
        <AccountSync />
      </body>
    </html>
  );
}
