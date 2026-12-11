-- 000008_review_reminder.up.sql
-- Pengingat otomatis ke reviewer: dikirim sekali, 24 jam sebelum link ditutup,
-- bila masih ada item yang belum dinilai. reminder_sent_at = kapan pengingat
-- terakhir terkirim (NULL = belum). Di-reset saat masa berlaku diperpanjang.
ALTER TABLE tr_review
  ADD COLUMN reminder_sent_at DATETIME(3) NULL AFTER last_submitted_at;
