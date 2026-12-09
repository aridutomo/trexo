import type { Metadata, Viewport } from "next";
import { Outfit, Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { EnvBanner } from "@/components/layout/EnvBanner";
import { ENV_BANNER_HEIGHT, IS_STAGING } from "@/lib/env";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${IS_STAGING ? "[STG] " : ""}Trexo — Manajemen Pekerjaan Modern`,
  description:
    "Trexo: kelola pekerjaan pribadi & perusahaan dengan Workspace, Project, Task, Kanban, dan Reporting dalam satu tempat.",
};

export const viewport: Viewport = {
  themeColor: IS_STAGING ? "#fbbf24" : "#2196f3",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${outfit.variable} ${inter.variable}`} suppressHydrationWarning>
      <body
        className="min-h-screen bg-background font-sans text-foreground antialiased"
        style={{ "--env-banner-h": `${ENV_BANNER_HEIGHT}px` } as React.CSSProperties}
      >
        <EnvBanner />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
