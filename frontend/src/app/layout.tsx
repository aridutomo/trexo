import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { EnvBanner } from "@/components/layout/EnvBanner";
import { ENV_BANNER_HEIGHT, IS_STAGING } from "@/lib/env";

// Plus Jakarta Sans — ramah, modern, cocok untuk SaaS/produktivitas (rekomendasi UI UX Pro Max).
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${IS_STAGING ? "[STG] " : ""}Trexo — Manajemen Pekerjaan Modern`,
  description:
    "Trexo: kelola pekerjaan pribadi & perusahaan dengan Workspace, Project, Task, Kanban, dan Reporting dalam satu tempat.",
  applicationName: "Trexo",
  appleWebApp: { capable: true, title: "Trexo", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: IS_STAGING
    ? "#fbbf24"
    : [
        { media: "(prefers-color-scheme: light)", color: "#f2f4f8" },
        { media: "(prefers-color-scheme: dark)", color: "#090b10" },
      ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={jakarta.variable} suppressHydrationWarning>
      <body
        className="min-h-dvh bg-background font-sans text-foreground antialiased"
        style={{ "--env-banner-h": `${ENV_BANNER_HEIGHT}px` } as React.CSSProperties}
      >
        <EnvBanner />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
