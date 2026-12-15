-- 000009_push_subscription.up.sql
-- Langganan Web Push (notifikasi PWA yang tetap masuk walau aplikasi ditutup /
-- layar mati). Satu baris = satu browser/perangkat milik user. Diisi & dipakai
-- oleh frontend Next.js (src/lib/push.ts) — Go belum menyentuh tabel ini.
--
--   endpoint_hash = SHA-256 hex dari endpoint -> kunci unik (endpoint bisa > 500 char,
--                   terlalu panjang untuk UNIQUE index utf8mb4).
--   p256dh / auth = kunci enkripsi payload dari browser (PushSubscription.keys).
--   is_active     = 0 bila user mematikan notifikasi atau layanan push membalas
--                   404/410 (langganan kedaluwarsa / izin dicabut).
SET NAMES utf8mb4;

CREATE TABLE tr_push_subscription (
  id               BIGINT        NOT NULL AUTO_INCREMENT,
  user_id          VARCHAR(128)  NOT NULL,                         -- soft-FK better-auth user
  endpoint_hash    CHAR(64)      NOT NULL,
  endpoint         VARCHAR(2048) NOT NULL,
  p256dh           VARCHAR(255)  NOT NULL,
  auth             VARCHAR(255)  NOT NULL,
  user_agent       VARCHAR(255)  NULL,
  last_success_at  DATETIME(3)   NULL,
  last_error       VARCHAR(255)  NULL,
  created_time     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  modified_time    DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  is_active        TINYINT(1)    NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_push_endpoint (endpoint_hash),
  KEY idx_push_user_active (user_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
