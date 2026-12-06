import type { Metadata } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { SeasonCountdown } from "@/components/season-countdown";
import { RiotDisclaimer } from "@/components/riot-disclaimer";
import { SiteHeader } from "@/components/site-header";
import { themeInitScript } from "@/components/theme/theme";
import { getSiteUrl } from "@/lib/site-url";

const display = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});

const sans = Space_Grotesk({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "700"],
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
