-- 000007_review.down.sql
SET NAMES utf8mb4;
DELETE FROM ms_notification WHERE type = 'review_feedback';
ALTER TABLE ms_notification
  MODIFY type ENUM('task_overdue','task_due_soon','task_assigned','comment_mention')
  NOT NULL DEFAULT 'task_due_soon';
DROP TABLE IF EXISTS tr_review_feedback;
DROP TABLE IF EXISTS tr_review_item;
DROP TABLE IF EXISTS tr_review;
