-- 000007_review.up.sql
-- Review eksternal: pemilik membuat "permintaan review" berisi beberapa task lalu
-- membagikan link bertoken ke reviewer (tanpa akun). Reviewer menilai tiap task:
-- approved (oke) / revision (perlu revisi + catatan). Hasilnya menjadi notifikasi
-- pemilik (ms_notification.type = 'review_feedback').
--
--   tr_review           1 baris per link review. token = rahasia di URL (/review/<token>).
--   tr_review_item      task yang direview + keputusan TERKINI (pending/approved/revision).
--   tr_review_feedback  riwayat append-only (keputusan reviewer & "minta review ulang" pemilik).
SET NAMES utf8mb4;

CREATE TABLE tr_review (
  id                BIGINT       NOT NULL AUTO_INCREMENT,
  review_id         VARCHAR(40)  NOT NULL,
  token             VARCHAR(64)  NOT NULL,                    -- 256-bit base64url, rahasia link
  project_id        VARCHAR(40)  NOT NULL,
  owner_id          VARCHAR(128) NOT NULL,                    -- pembuat (soft-FK better-auth user)
  title             VARCHAR(200) NOT NULL,
  reviewer_name     VARCHAR(120) NOT NULL,
  reviewer_email    VARCHAR(255) NULL,
  status            ENUM('open','closed') NOT NULL DEFAULT 'open',
  expires_at        DATETIME(3)  NOT NULL,
  last_submitted_at DATETIME(3)  NULL,
  created_by        VARCHAR(128) NULL,
  created_time      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  modified_by       VARCHAR(128) NULL,
  modified_time     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  is_active         TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_review_review_id (review_id),
  UNIQUE KEY uq_review_token (token),
  KEY idx_review_owner (owner_id, is_active),
  KEY idx_review_project (project_id),
  CONSTRAINT fk_review_project
    FOREIGN KEY (project_id) REFERENCES ms_project (project_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE tr_review_item (
  id            BIGINT       NOT NULL AUTO_INCREMENT,
  item_id       VARCHAR(40)  NOT NULL,
  review_id     VARCHAR(40)  NOT NULL,
  task_id       VARCHAR(40)  NOT NULL,
  position      INT          NOT NULL DEFAULT 0,
  decision      ENUM('pending','approved','revision') NOT NULL DEFAULT 'pending',
  note          TEXT         NULL,                            -- catatan reviewer terkini
  decided_at    DATETIME(3)  NULL,
  round         INT          NOT NULL DEFAULT 1,              -- naik tiap "minta review ulang"
  created_by    VARCHAR(128) NULL,
  created_time  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  modified_by   VARCHAR(128) NULL,
  modified_time DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reviewitem_item_id (item_id),
  UNIQUE KEY uq_reviewitem_review_task (review_id, task_id),
  KEY idx_reviewitem_task (task_id),
  CONSTRAINT fk_reviewitem_review
    FOREIGN KEY (review_id) REFERENCES tr_review (review_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviewitem_task
    FOREIGN KEY (task_id) REFERENCES ms_task (task_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE tr_review_feedback (
  id            BIGINT       NOT NULL AUTO_INCREMENT,
  feedback_id   VARCHAR(40)  NOT NULL,
  review_id     VARCHAR(40)  NOT NULL,
  item_id       VARCHAR(40)  NOT NULL,
  action        ENUM('approved','revision','rereview_requested') NOT NULL,
  note          TEXT         NULL,
  actor_type    ENUM('reviewer','owner') NOT NULL,
  actor_name    VARCHAR(120) NOT NULL,
  round         INT          NOT NULL DEFAULT 1,
  created_time  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_reviewfb_feedback_id (feedback_id),
  KEY idx_reviewfb_review (review_id, created_time),
  KEY idx_reviewfb_item (item_id),
  CONSTRAINT fk_reviewfb_review
    FOREIGN KEY (review_id) REFERENCES tr_review (review_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviewfb_item
    FOREIGN KEY (item_id) REFERENCES tr_review_item (item_id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE ms_notification
  MODIFY type ENUM('task_overdue','task_due_soon','task_assigned','comment_mention','review_feedback')
  NOT NULL DEFAULT 'task_due_soon';
