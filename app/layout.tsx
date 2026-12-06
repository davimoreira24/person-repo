import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SeasonCountdown } from "@/components/season-countdown";
import { RiotDisclaimer } from "@/components/riot-disclaimer";
import { SiteHeader } from "@/components/site-header";
import { themeInitScript } from "@/components/theme/theme";
import { getSiteUrl } from "@/lib/site-url";

// Fontes embutidas: o next/font/google do Next 14.2 quebra no build da Vercel.
const display = localFont({
  variable: "--font-display",
  display: "swap",
  src: [
    { path: "./fonts/bricolage-500.woff2", weight: "500" },
    { path: "./fonts/bricolage-700.woff2", weight: "700" },
    { path: "./fonts/bricolage-800.woff2", weight: "800" },
  ],
});

const sans = localFont({
  variable: "--font-sans",
  display: "swap",
  src: [
    { path: "./fonts/space-400.woff2", weight: "400" },
    { path: "./fonts/space-500.woff2", weight: "500" },
    { path: "./fonts/space-600.woff2", weight: "600" },
    { path: "./fonts/space-700.woff2", weight: "700" },
  ],
});

const mono = localFont({
  variable: "--font-mono",
  display: "swap",
  src: [
    { path: "./fonts/jetbrains-500.woff2", weight: "500" },
    { path: "./fonts/jetbrains-700.woff2", weight: "700" },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "person dos crias",
    template: "%s · person dos crias",
  },
  description:
    "Monta o time, aposta e zoa quem perder. As personalizadas de LoL dos crias, com ranking, apostas e resultado automático.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${display.variable} ${sans.variable} ${mono.variable} antialiased min-h-screen`}
      >
        <div className="relative flex min-h-dvh flex-col overflow-x-hidden">
          <SiteHeader />
          <SeasonCountdown variant="banner" />
          <main className="relative z-10 flex-1">{children}</main>
          <RiotDisclaimer />
        </div>
      </body>
    </html>
  );
}
