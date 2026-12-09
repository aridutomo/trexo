import type { Metadata } from "next";

// Halaman reviewer publik: jangan diindeks mesin pencari & jangan bocorkan URL
// bertoken lewat header Referer ke situs lain.
export const metadata: Metadata = {
  title: "Review pekerjaan — Trexo",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
