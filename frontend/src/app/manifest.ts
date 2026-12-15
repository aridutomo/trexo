import type { MetadataRoute } from "next";
import { IS_STAGING } from "@/lib/env";

/** Web App Manifest → Trexo bisa di-install ke Home Screen (wajib untuk Web Push di iOS). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app/dashboard",
    name: IS_STAGING ? "Trexo (Staging)" : "Trexo",
    short_name: IS_STAGING ? "Trexo STG" : "Trexo",
    description: "Manajemen pekerjaan: Workspace, Project, Task, Kanban, dan Reporting.",
    start_url: "/app/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f2f4f8",
    theme_color: IS_STAGING ? "#fbbf24" : "#2a4ff0",
    lang: "id",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
