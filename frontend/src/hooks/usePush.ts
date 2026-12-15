"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Status & aksi Web Push untuk browser/perangkat ini.
 *
 *  unsupported   → browser tidak mendukung push sama sekali
 *  needs-install → iPhone/iPad di Safari biasa: harus "Tambahkan ke Layar Utama" dulu
 *  disabled      → server belum punya kunci VAPID
 *  denied        → izin notifikasi diblokir (harus dibuka dari pengaturan browser/HP)
 *  off / on      → belum / sudah berlangganan di perangkat ini
 */
export type PushState = "loading" | "unsupported" | "needs-install" | "disabled" | "denied" | "off" | "on";

const SW_URL = "/sw.js";

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register(SW_URL, { scope: "/" }).catch((err) => {
    console.warn("[push] gagal daftar service worker:", err);
    return null;
  });
}

async function readJson(res: Response) {
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export function usePush() {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setState(isIOS() && !isStandalone() ? "needs-install" : "unsupported");
      return;
    }
    const key = (await fetch("/api/push/key").then((r) => r.json()).catch(() => null)) as { enabled?: boolean } | null;
    if (!key?.enabled) return setState("disabled");
    if (Notification.permission === "denied") return setState("denied");
    const reg = await registerServiceWorker();
    const sub = await reg?.pushManager.getSubscription();
    setState(sub && Notification.permission === "granted" ? "on" : "off");
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** Harus dipanggil dari aksi user (tap) — syarat iOS & Chrome untuk minta izin. */
  const enable = useCallback(async () => {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        throw new Error("Izin notifikasi tidak diberikan.");
      }
      const { publicKey } = (await readJson(await fetch("/api/push/key"))) as { publicKey?: string };
      if (!publicKey) throw new Error("Server belum siap mengirim notifikasi.");
      await registerServiceWorker();
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
      }
      await readJson(
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subscription: sub.toJSON() }),
        }),
      );
      setState("on");
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }, []);

  /** Kirim notifikasi percobaan ke semua perangkat milik user ini. */
  const sendTest = useCallback(async () => {
    setBusy(true);
    try {
      return (await readJson(await fetch("/api/push/test", { method: "POST" }))) as { sent: number; devices: number; failed: number };
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, enable, disable, sendTest, refresh };
}
