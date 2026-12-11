package store

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
	"time"

	"github.com/aridutomo/trexo-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

// ReviewStore mengelola review eksternal (tr_review / tr_review_item /
// tr_review_feedback). Lihat migrasi 000007_review.
type ReviewStore struct {
	DB *sqlx.DB
}

type Review struct {
	ID              int64          `db:"id"`
	ReviewID        string         `db:"review_id"`
	Token           string         `db:"token"`
	ProjectID       string         `db:"project_id"`
	OwnerID         string         `db:"owner_id"`
	Title           string         `db:"title"`
	ReviewerName    string         `db:"reviewer_name"`
	ReviewerEmail   sql.NullString `db:"reviewer_email"`
	Status          string         `db:"status"`
	ExpiresAt       time.Time      `db:"expires_at"`
	LastSubmittedAt sql.NullTime   `db:"last_submitted_at"`
	ReminderSentAt  sql.NullTime   `db:"reminder_sent_at"`
	CreatedBy       sql.NullString `db:"created_by"`
	CreatedTime     time.Time      `db:"created_time"`
	ModifiedBy      sql.NullString `db:"modified_by"`
	ModifiedTime    time.Time      `db:"modified_time"`
	IsActive        bool           `db:"is_active"`
}

// Expired: masa berlaku link sudah lewat.
func (r Review) Expired() bool { return time.Now().UTC().After(r.ExpiresAt) }

// AcceptsFeedback: reviewer masih boleh mengirim penilaian.
func (r Review) AcceptsFeedback() bool {
	return r.IsActive && r.Status == domain.ReviewStatusOpen && !r.Expired()
}

// ReviewRow = Review + nama project + rekap keputusan item.
type ReviewRow struct {
	Review
	ProjectName string `db:"project_name"`
	Total       int    `db:"total"`
	Approved    int    `db:"approved"`
	Revision    int    `db:"revision"`
	Pending     int    `db:"pending"`
}

func (r ReviewRow) ToSummaryDTO() domain.ReviewSummaryDTO {
	out := domain.ReviewSummaryDTO{
		ID:           r.ReviewID,
		Token:        r.Token,
		ProjectID:    r.ProjectID,
		ProjectName:  r.ProjectName,
		Title:        r.Title,
		ReviewerName: r.ReviewerName,
		Status:       r.Status,
		Expired:      r.Expired(),
		ExpiresAt:    r.ExpiresAt.UTC().Format(time.RFC3339Nano),
		CreatedAt:    r.CreatedTime.UTC().Format(time.RFC3339Nano),
		Total:        r.Total,
		Approved:     r.Approved,
		Revision:     r.Revision,
		Pending:      r.Pending,
	}
	if r.ReviewerEmail.Valid {
		out.ReviewerEmail = r.ReviewerEmail.String
	}
	if r.LastSubmittedAt.Valid {
		out.LastSubmittedAt = r.LastSubmittedAt.Time.UTC().Format(time.RFC3339Nano)
	}
	if r.ReminderSentAt.Valid {
		out.ReminderSentAt = r.ReminderSentAt.Time.UTC().Format(time.RFC3339Nano)
	}
	return out
}

// ReviewItemRow = item + info task.
type ReviewItemRow struct {
	ItemID          string         `db:"item_id"`
	ReviewID        string         `db:"review_id"`
	TaskID          string         `db:"task_id"`
	Position        int            `db:"position"`
	Decision        string         `db:"decision"`
	Note            sql.NullString `db:"note"`
	DecidedAt       sql.NullTime   `db:"decided_at"`
	Round           int            `db:"round"`
	TaskName        string         `db:"task_name"`
	TaskDescription string         `db:"task_description"`
	TaskStatus      string         `db:"task_status"`
	OwnerNote       sql.NullString `db:"owner_note"` // catatan "minta review ulang" putaran ini
}

func (i ReviewItemRow) ToDTO() domain.ReviewItemDTO {
	out := domain.ReviewItemDTO{
		ID: i.ItemID, TaskID: i.TaskID, TaskName: i.TaskName, TaskStatus: i.TaskStatus,
		Decision: i.Decision, Round: i.Round,
	}
	if i.Note.Valid {
		out.Note = i.Note.String
	}
	if i.DecidedAt.Valid {
		out.DecidedAt = i.DecidedAt.Time.UTC().Format(time.RFC3339Nano)
	}
	return out
}

type ReviewFeedbackRow struct {
	FeedbackID  string         `db:"feedback_id"`
	ItemID      string         `db:"item_id"`
	TaskName    string         `db:"task_name"`
	Action      string         `db:"action"`
	Note        sql.NullString `db:"note"`
	ActorType   string         `db:"actor_type"`
	ActorName   string         `db:"actor_name"`
	Round       int            `db:"round"`
	CreatedTime time.Time      `db:"created_time"`
}

func (f ReviewFeedbackRow) ToDTO() domain.ReviewFeedbackDTO {
	out := domain.ReviewFeedbackDTO{
		ID: f.FeedbackID, ItemID: f.ItemID, TaskName: f.TaskName, Action: f.Action,
		ActorType: f.ActorType, ActorName: f.ActorName, Round: f.Round,
		CreatedAt: f.CreatedTime.UTC().Format(time.RFC3339Nano),
	}
	if f.Note.Valid {
		out.Note = f.Note.String
	}
	return out
}

// TaskReviewRow = status review untuk satu task (kartu di halaman task).
type TaskReviewRow struct {
	ReviewID     string         `db:"review_id"`
	ReviewTitle  string         `db:"review_title"`
	ReviewerName string         `db:"reviewer_name"`
	ReviewStatus string         `db:"review_status"`
	ExpiresAt    time.Time      `db:"expires_at"`
	ItemID       string         `db:"item_id"`
	Decision     string         `db:"decision"`
	Note         sql.NullString `db:"note"`
	DecidedAt    sql.NullTime   `db:"decided_at"`
	Round        int            `db:"round"`
}

func (t TaskReviewRow) ToDTO() domain.TaskReviewDTO {
	out := domain.TaskReviewDTO{
		ReviewID: t.ReviewID, ReviewTitle: t.ReviewTitle, ReviewerName: t.ReviewerName,
		ReviewStatus: t.ReviewStatus, Expired: time.Now().UTC().After(t.ExpiresAt),
		ItemID: t.ItemID, Decision: t.Decision, Round: t.Round,
	}
	if t.Note.Valid {
		out.Note = t.Note.String
	}
	if t.DecidedAt.Valid {
		out.DecidedAt = t.DecidedAt.Time.UTC().Format(time.RFC3339Nano)
	}
	return out
}

// ---------------------------------------------------------------------------

type ReviewCreate struct {
	ReviewID      string
	Token         string
	ProjectID     string
	OwnerID       string
	Title         string
	ReviewerName  string
	ReviewerEmail string
	ExpiresAt     time.Time
	TaskIDs       []string
}

const reviewRowSelect = `
SELECT r.*, p.name AS project_name,
       COUNT(i.id) AS total,
       COALESCE(SUM(i.decision = 'approved'), 0) AS approved,
       COALESCE(SUM(i.decision = 'revision'), 0) AS revision,
       COALESCE(SUM(i.decision = 'pending'), 0)  AS pending
  FROM tr_review r
  JOIN ms_project p ON p.project_id = r.project_id
  LEFT JOIN tr_review_item i ON i.review_id = r.review_id AND i.is_active = 1`

// Create menyimpan review + item (urut sesuai TaskIDs) dalam satu transaksi.
func (s *ReviewStore) Create(ctx context.Context, in ReviewCreate) (ReviewRow, error) {
	now := time.Now().UTC()
	err := runTx(ctx, s.DB, func(tx *sqlx.Tx) error {
		_, err := tx.ExecContext(ctx, `
			INSERT INTO tr_review
			  (review_id, token, project_id, owner_id, title, reviewer_name, reviewer_email,
			   status, expires_at, created_by, created_time, modified_by, modified_time, is_active)
			VALUES (?,?,?,?,?,?,?, 'open', ?, ?,?,?,?, 1)`,
			in.ReviewID, in.Token, in.ProjectID, in.OwnerID, in.Title, in.ReviewerName,
			nullStr(in.ReviewerEmail), in.ExpiresAt, in.OwnerID, now, in.OwnerID, now)
		if err != nil {
			return err
		}
		for i, tid := range in.TaskIDs {
			if _, err := tx.ExecContext(ctx, `
				INSERT INTO tr_review_item
				  (item_id, review_id, task_id, position, decision, round,
				   created_by, created_time, modified_by, modified_time, is_active)
				VALUES (?,?,?,?, 'pending', 1, ?,?,?,?, 1)`,
				domain.GenID("ri"), in.ReviewID, tid, i, in.OwnerID, now, in.OwnerID, now); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return ReviewRow{}, err
	}
	return s.GetRow(ctx, in.ReviewID)
}

// GetRow mengambil satu review (aktif) beserta rekap.
func (s *ReviewStore) GetRow(ctx context.Context, reviewID string) (ReviewRow, error) {
	var r ReviewRow
	err := s.DB.GetContext(ctx, &r,
		reviewRowSelect+` WHERE r.review_id = ? AND r.is_active = 1 GROUP BY r.id`, reviewID)
	return r, err
}

// ListForOwner: semua review milik user, terbaru dulu. projectID opsional.
func (s *ReviewStore) ListForOwner(ctx context.Context, ownerID, projectID string) ([]ReviewRow, error) {
	conds := []string{"r.owner_id = ?", "r.is_active = 1"}
	args := []any{ownerID}
	if projectID != "" {
		conds = append(conds, "r.project_id = ?")
		args = append(args, projectID)
	}
	var rows []ReviewRow
	err := s.DB.SelectContext(ctx, &rows,
		reviewRowSelect+` WHERE `+strings.Join(conds, " AND ")+` GROUP BY r.id ORDER BY r.created_time DESC`,
		args...)
	return rows, err
}

// GetByToken: review aktif berdasarkan token link (akses publik).
func (s *ReviewStore) GetByToken(ctx context.Context, token string) (ReviewRow, error) {
	var r ReviewRow
	err := s.DB.GetContext(ctx, &r,
		reviewRowSelect+` WHERE r.token = ? AND r.is_active = 1 GROUP BY r.id`, token)
	return r, err
}

func (s *ReviewStore) Items(ctx context.Context, reviewID string) ([]ReviewItemRow, error) {
	var items []ReviewItemRow
	err := s.DB.SelectContext(ctx, &items, `
		SELECT i.item_id, i.review_id, i.task_id, i.position, i.decision, i.note, i.decided_at, i.round,
		       t.name AS task_name, t.description AS task_description, t.status AS task_status,
		       (SELECT f.note FROM tr_review_feedback f
		         WHERE f.item_id = i.item_id AND f.action = 'rereview_requested' AND f.round = i.round
		         ORDER BY f.id DESC LIMIT 1) AS owner_note
		  FROM tr_review_item i
		  JOIN ms_task t ON t.task_id = i.task_id AND t.is_active = 1
		 WHERE i.review_id = ? AND i.is_active = 1
		 ORDER BY i.position ASC`, reviewID)
	return items, err
}

func (s *ReviewStore) Feedback(ctx context.Context, reviewID string) ([]ReviewFeedbackRow, error) {
	var fb []ReviewFeedbackRow
	err := s.DB.SelectContext(ctx, &fb, `
		SELECT f.feedback_id, f.item_id, t.name AS task_name, f.action, f.note,
		       f.actor_type, f.actor_name, f.round, f.created_time
		  FROM tr_review_feedback f
		  JOIN tr_review_item i ON i.item_id = f.item_id
		  JOIN ms_task t ON t.task_id = i.task_id
		 WHERE f.review_id = ?
		 ORDER BY f.created_time DESC, f.id DESC`, reviewID)
	return fb, err
}

// ForTask: review yang memuat task ini (terbaru dulu), untuk kartu di halaman task.
func (s *ReviewStore) ForTask(ctx context.Context, ownerID, taskID string) ([]TaskReviewRow, error) {
	var rows []TaskReviewRow
	err := s.DB.SelectContext(ctx, &rows, `
		SELECT r.review_id, r.title AS review_title, r.reviewer_name, r.status AS review_status, r.expires_at,
		       i.item_id, i.decision, i.note, i.decided_at, i.round
		  FROM tr_review_item i
		  JOIN tr_review r ON r.review_id = i.review_id AND r.is_active = 1
		 WHERE i.task_id = ? AND i.is_active = 1 AND r.owner_id = ?
		 ORDER BY r.created_time DESC`, taskID, ownerID)
	return rows, err
}

// SetStatus membuka / menutup link review.
func (s *ReviewStore) SetStatus(ctx context.Context, reviewID, status, modifiedBy string) error {
	_, err := s.DB.ExecContext(ctx,
		`UPDATE tr_review SET status = ?, modified_by = ?, modified_time = UTC_TIMESTAMP(3)
		  WHERE review_id = ? AND is_active = 1`, status, nullStr(modifiedBy), reviewID)
	return err
}

// ExtendExpiry memperpanjang masa berlaku link.
func (s *ReviewStore) ExtendExpiry(ctx context.Context, reviewID string, expiresAt time.Time, modifiedBy string) error {
	_, err := s.DB.ExecContext(ctx,
		`UPDATE tr_review SET expires_at = ?, reminder_sent_at = NULL, modified_by = ?, modified_time = UTC_TIMESTAMP(3)
		  WHERE review_id = ? AND is_active = 1`, expiresAt, nullStr(modifiedBy), reviewID)
	return err
}

// Delete menghapus review beserta item & riwayatnya (FK cascade) dan notifikasinya.
func (s *ReviewStore) Delete(ctx context.Context, reviewID string) error {
	return runTx(ctx, s.DB, func(tx *sqlx.Tx) error {
		if _, err := tx.ExecContext(ctx,
			`DELETE FROM ms_notification WHERE ref_type = 'review' AND ref_id = ?`, reviewID); err != nil {
			return err
		}
		_, err := tx.ExecContext(ctx, `DELETE FROM tr_review WHERE review_id = ?`, reviewID)
		return err
	})
}

// Decision = penilaian reviewer untuk satu item.
type Decision struct {
	ItemID   string
	Decision string // approved | revision
	Note     string
}

// SubmitResult = rekap satu kali kirim (untuk notifikasi pemilik).
type SubmitResult struct {
	Approved int
	Revision int
}

// Submit menyimpan penilaian reviewer: update keputusan item, tulis riwayat,
// set last_submitted_at. Hanya item berstatus pending yang boleh dinilai —
// setelah dinilai, item terkunci sampai pemilik minta review ulang. Semua
// dalam satu transaksi (gagal satu = batal semua).
func (s *ReviewStore) Submit(ctx context.Context, reviewID, reviewerName string, ds []Decision) (SubmitResult, error) {
	var res SubmitResult
	now := time.Now().UTC()
	err := runTx(ctx, s.DB, func(tx *sqlx.Tx) error {
		for _, d := range ds {
			var cur struct {
				Decision string         `db:"decision"`
				Note     sql.NullString `db:"note"`
				Round    int            `db:"round"`
			}
			if err := tx.GetContext(ctx, &cur,
				`SELECT decision, note, round FROM tr_review_item
				  WHERE item_id = ? AND review_id = ? AND is_active = 1 FOR UPDATE`,
				d.ItemID, reviewID); err != nil {
				if err == sql.ErrNoRows {
					return domain.ErrValidation(fmt.Sprintf("Item %s tidak ada di review ini.", d.ItemID))
				}
				return err
			}
			// Item yang sudah dinilai terkunci sampai pemilik menindaklanjuti
			// ("Sudah diperbaiki" -> kembali pending). Approved = final.
			if cur.Decision != domain.DecisionPending {
				return domain.ErrValidation("Sebagian item sudah dinilai dan sedang menunggu tindak lanjut. Muat ulang halaman.")
			}
			if _, err := tx.ExecContext(ctx, `
				UPDATE tr_review_item
				   SET decision = ?, note = ?, decided_at = ?, modified_by = NULL, modified_time = ?
				 WHERE item_id = ?`,
				d.Decision, nullStr(d.Note), now, now, d.ItemID); err != nil {
				return err
			}
			if _, err := tx.ExecContext(ctx, `
				INSERT INTO tr_review_feedback
				  (feedback_id, review_id, item_id, action, note, actor_type, actor_name, round, created_time)
				VALUES (?,?,?,?,?, 'reviewer', ?, ?, ?)`,
				domain.GenID("rf"), reviewID, d.ItemID, d.Decision, nullStr(d.Note), reviewerName, cur.Round, now); err != nil {
				return err
			}
			if d.Decision == domain.DecisionApproved {
				res.Approved++
			} else {
				res.Revision++
			}
		}
		if res.Approved+res.Revision == 0 {
			return nil
		}
		_, err := tx.ExecContext(ctx,
			`UPDATE tr_review SET last_submitted_at = ?, modified_time = ? WHERE review_id = ?`,
			now, now, reviewID)
		return err
	})
	return res, err
}

// RequestRereview: pemilik sudah memperbaiki -> item kembali "pending" (round+1)
// dan dicatat di riwayat. Bila link sudah ditutup, dibuka lagi.
func (s *ReviewStore) RequestRereview(ctx context.Context, reviewID, itemID, ownerID, ownerName, note string) error {
	now := time.Now().UTC()
	return runTx(ctx, s.DB, func(tx *sqlx.Tx) error {
		res, err := tx.ExecContext(ctx, `
			UPDATE tr_review_item
			   SET decision = 'pending', round = round + 1, decided_at = NULL,
			       modified_by = ?, modified_time = ?
			 WHERE item_id = ? AND review_id = ? AND is_active = 1`,
			ownerID, now, itemID, reviewID)
		if err != nil {
			return err
		}
		if rowsUpdated(res) == 0 {
			return sql.ErrNoRows
		}
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO tr_review_feedback
			  (feedback_id, review_id, item_id, action, note, actor_type, actor_name, round, created_time)
			SELECT ?, ?, ?, 'rereview_requested', ?, 'owner', ?, round, ? FROM tr_review_item WHERE item_id = ?`,
			domain.GenID("rf"), reviewID, itemID, nullStr(note), ownerName, now, itemID); err != nil {
			return err
		}
		_, err = tx.ExecContext(ctx,
			`UPDATE tr_review SET status = 'open', modified_by = ?, modified_time = ? WHERE review_id = ?`,
			ownerID, now, reviewID)
		return err
	})
}

// UserName: nama user better-auth (untuk nama pemilik / penulis komentar).
func (s *ReviewStore) UserName(ctx context.Context, userID string) string {
	var name sql.NullString
	_ = s.DB.GetContext(ctx, &name, "SELECT name FROM `user` WHERE id = ? LIMIT 1", userID)
	if name.Valid && strings.TrimSpace(name.String) != "" {
		return name.String
	}
	return "Pemilik"
}

// CommentsWithAuthor: komentar task + nama penulis (untuk halaman publik).
type CommentWithAuthor struct {
	TaskID      string         `db:"task_id"`
	AuthorName  sql.NullString `db:"author_name"`
	Content     string         `db:"content"`
	CreatedTime time.Time      `db:"created_time"`
}

func (s *ReviewStore) CommentsWithAuthor(ctx context.Context, taskIDs []string) (map[string][]CommentWithAuthor, error) {
	out := map[string][]CommentWithAuthor{}
	if len(taskIDs) == 0 {
		return out, nil
	}
	q, args, err := sqlx.In("SELECT c.task_id, u.name AS author_name, c.content, c.created_time "+
		"FROM tr_comment c LEFT JOIN `user` u ON u.id = c.user_id "+
		"WHERE c.is_active = 1 AND c.task_id IN (?) ORDER BY c.created_time ASC", taskIDs)
	if err != nil {
		return nil, err
	}
	var rows []CommentWithAuthor
	if err := s.DB.SelectContext(ctx, &rows, s.DB.Rebind(q), args...); err != nil {
		return nil, err
	}
	for _, r := range rows {
		out[r.TaskID] = append(out[r.TaskID], r)
	}
	return out, nil
}

// UpsertFeedbackNotification: 1 notifikasi per review untuk pemilik. Setiap kiriman
// baru me-refresh isi dan menandainya belum dibaca / tidak di-dismiss.
func (s *ReviewStore) UpsertFeedbackNotification(ctx context.Context, r ReviewRow, res SubmitResult) error {
	severity := domain.NtfSeverityInfo
	if res.Revision > 0 {
		severity = domain.NtfSeverityWarning
	}
	parts := []string{}
	if res.Approved > 0 {
		parts = append(parts, fmt.Sprintf("%d oke", res.Approved))
	}
	if res.Revision > 0 {
		parts = append(parts, fmt.Sprintf("%d perlu revisi", res.Revision))
	}
	title := "Hasil review dari " + r.ReviewerName
	body := r.Title + ": " + strings.Join(parts, ", ")
	_, err := s.DB.ExecContext(ctx, `
		INSERT INTO ms_notification
		  (notification_id, user_id, type, severity, title, body, ref_type, ref_id,
		   project_id, due_at, target_url, is_read, read_at, is_dismissed, dismissed_until,
		   created_by, created_time, modified_by, modified_time, is_active)
		VALUES (?,?,?,?,?,?, 'review', ?, ?, NULL, ?, 0, NULL, 0, NULL, NULL, UTC_TIMESTAMP(3), NULL, UTC_TIMESTAMP(3), 1)
		ON DUPLICATE KEY UPDATE
		  severity = VALUES(severity), title = VALUES(title), body = VALUES(body),
		  target_url = VALUES(target_url), is_read = 0, read_at = NULL,
		  is_dismissed = 0, dismissed_until = NULL, is_active = 1,
		  created_time = UTC_TIMESTAMP(3), modified_time = UTC_TIMESTAMP(3)`,
		domain.GenID("n"), r.OwnerID, domain.NtfReviewFeedback, severity, title, body,
		r.ReviewID, r.ProjectID, "/app/reviews/"+r.ReviewID)
	return err
}
