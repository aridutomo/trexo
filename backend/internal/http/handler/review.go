package handler

import (
	"net/http"
	"net/mail"
	"strconv"
	"strings"
	"time"

	"github.com/aridutomo/trexo-backend/internal/domain"
	"github.com/aridutomo/trexo-backend/internal/http/respond"
	"github.com/aridutomo/trexo-backend/internal/store"
	"github.com/gin-gonic/gin"
)

// ============================================================================
// Pemilik (authenticated, /api/v1)
// ============================================================================

// CreateReview membuat link review untuk beberapa task dalam satu project.
//
//	POST /projects/:id/reviews {title, reviewerName, reviewerEmail?, taskIds[], expiresInDays?}
func (h *API) CreateReview(c *gin.Context) {
	pid := c.Param("id")
	if !h.canAccessProject(c, pid) {
		return
	}
	var req struct {
		Title         string   `json:"title" binding:"required,max=200"`
		ReviewerName  string   `json:"reviewerName" binding:"required,max=120"`
		ReviewerEmail string   `json:"reviewerEmail" binding:"max=255"`
		TaskIDs       []string `json:"taskIds" binding:"required,min=1"`
		ExpiresInDays int      `json:"expiresInDays"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, err)
		return
	}
	req.Title = strings.TrimSpace(req.Title)
	req.ReviewerName = strings.TrimSpace(req.ReviewerName)
	req.ReviewerEmail = strings.TrimSpace(req.ReviewerEmail)
	if req.Title == "" || req.ReviewerName == "" {
		respond.Error(c, domain.ErrValidation("Judul dan nama reviewer wajib diisi."))
		return
	}
	if req.ReviewerEmail != "" {
		if _, err := mail.ParseAddress(req.ReviewerEmail); err != nil {
			respond.Error(c, domain.ErrValidation("Email reviewer tidak valid."))
			return
		}
	}
	if len(req.TaskIDs) > domain.ReviewMaxTasks {
		respond.Error(c, domain.ErrValidation("Terlalu banyak task dalam satu review."))
		return
	}
	days := req.ExpiresInDays
	if days == 0 {
		days = domain.ReviewDefaultDays
	}
	if days < domain.ReviewMinDays || days > domain.ReviewMaxDays {
		respond.Error(c, domain.ErrValidation("Masa berlaku link harus 1–90 hari."))
		return
	}

	// Semua task harus aktif & milik project ini; buang duplikat, jaga urutan.
	ctx := c.Request.Context()
	seen := map[string]bool{}
	taskIDs := make([]string, 0, len(req.TaskIDs))
	for _, tid := range req.TaskIDs {
		if seen[tid] {
			continue
		}
		seen[tid] = true
		t, err := h.S.Task.GetByID(ctx, tid)
		if err != nil || t.ProjectID != pid {
			respond.Error(c, domain.ErrValidation("Task tidak ditemukan di project ini."))
			return
		}
		taskIDs = append(taskIDs, tid)
	}

	uid := userID(c)
	row, err := h.S.Review.Create(ctx, store.ReviewCreate{
		ReviewID:      domain.GenID("rv"),
		Token:         domain.GenReviewToken(),
		ProjectID:     pid,
		OwnerID:       uid,
		Title:         req.Title,
		ReviewerName:  req.ReviewerName,
		ReviewerEmail: req.ReviewerEmail,
		ExpiresAt:     time.Now().UTC().Add(time.Duration(days) * 24 * time.Hour),
		TaskIDs:       taskIDs,
	})
	if err != nil {
		respond.Error(c, err)
		return
	}
	respond.Created(c, row.ToSummaryDTO())
}

// ListReviews: GET /reviews?projectId=
func (h *API) ListReviews(c *gin.Context) {
	rows, err := h.S.Review.ListForOwner(c.Request.Context(), userID(c), c.Query("projectId"))
	if err != nil {
		respond.Error(c, err)
		return
	}
	out := make([]domain.ReviewSummaryDTO, 0, len(rows))
	for _, r := range rows {
		out = append(out, r.ToSummaryDTO())
	}
	respond.OK(c, http.StatusOK, out)
}

// ownedReview memuat review dan memastikan milik user login (404 bila bukan,
// agar keberadaan review orang lain tidak bocor).
func (h *API) ownedReview(c *gin.Context) (store.ReviewRow, bool) {
	r, err := h.S.Review.GetRow(c.Request.Context(), c.Param("id"))
	if err != nil {
		respond.Error(c, err)
		return r, false
	}
	if r.OwnerID != userID(c) {
		respond.Error(c, domain.ErrNotFound(""))
		return r, false
	}
	return r, true
}

// GetReview: GET /reviews/:id -> ringkasan + item + riwayat.
func (h *API) GetReview(c *gin.Context) {
	r, ok := h.ownedReview(c)
	if !ok {
		return
	}
	h.respondDetail(c, r)
}

func (h *API) respondDetail(c *gin.Context, r store.ReviewRow) {
	ctx := c.Request.Context()
	items, err := h.S.Review.Items(ctx, r.ReviewID)
	if err != nil {
		respond.Error(c, err)
		return
	}
	fb, err := h.S.Review.Feedback(ctx, r.ReviewID)
	if err != nil {
		respond.Error(c, err)
		return
	}
	out := domain.ReviewDetailDTO{
		ReviewSummaryDTO: r.ToSummaryDTO(),
		Items:            make([]domain.ReviewItemDTO, 0, len(items)),
		Feedback:         make([]domain.ReviewFeedbackDTO, 0, len(fb)),
	}
	for _, i := range items {
		out.Items = append(out.Items, i.ToDTO())
	}
	for _, f := range fb {
		out.Feedback = append(out.Feedback, f.ToDTO())
	}
	respond.OK(c, http.StatusOK, out)
}

// UpdateReview: PATCH /reviews/:id {status?: open|closed, extendDays?: n}
func (h *API) UpdateReview(c *gin.Context) {
	r, ok := h.ownedReview(c)
	if !ok {
		return
	}
	var req struct {
		Status     string `json:"status" binding:"omitempty,oneof=open closed"`
		ExtendDays int    `json:"extendDays"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, err)
		return
	}
	ctx := c.Request.Context()
	uid := userID(c)
	if req.ExtendDays != 0 {
		if req.ExtendDays < domain.ReviewMinDays || req.ExtendDays > domain.ReviewMaxDays {
			respond.Error(c, domain.ErrValidation("Perpanjangan harus 1–90 hari."))
			return
		}
		// dihitung dari sekarang (bukan dari expires_at lama) agar link yang sudah
		// kedaluwarsa langsung aktif lagi.
		if err := h.S.Review.ExtendExpiry(ctx, r.ReviewID,
			time.Now().UTC().Add(time.Duration(req.ExtendDays)*24*time.Hour), uid); err != nil {
			respond.Error(c, err)
			return
		}
	}
	if req.Status != "" {
		if err := h.S.Review.SetStatus(ctx, r.ReviewID, req.Status, uid); err != nil {
			respond.Error(c, err)
			return
		}
	}
	r, err := h.S.Review.GetRow(ctx, r.ReviewID)
	if err != nil {
		respond.Error(c, err)
		return
	}
	h.respondDetail(c, r)
}

// DeleteReview: DELETE /reviews/:id
func (h *API) DeleteReview(c *gin.Context) {
	r, ok := h.ownedReview(c)
	if !ok {
		return
	}
	if err := h.S.Review.Delete(c.Request.Context(), r.ReviewID); err != nil {
		respond.Error(c, err)
		return
	}
	respond.OK(c, http.StatusOK, gin.H{"id": r.ReviewID, "deleted": true})
}

// RequestRereview: POST /reviews/:id/items/:itemId/rereview {note?}
// Dipakai setelah pemilik memperbaiki item yang diminta revisi.
func (h *API) RequestRereview(c *gin.Context) {
	r, ok := h.ownedReview(c)
	if !ok {
		return
	}
	var req struct {
		Note string `json:"note"`
	}
	_ = c.ShouldBindJSON(&req)
	note := strings.TrimSpace(req.Note)
	if len(note) > domain.ReviewNoteMaxLen {
		respond.Error(c, domain.ErrValidation("Catatan terlalu panjang."))
		return
	}
	ctx := c.Request.Context()
	uid := userID(c)
	if err := h.S.Review.RequestRereview(ctx, r.ReviewID, c.Param("itemId"), uid,
		h.S.Review.UserName(ctx, uid), note); err != nil {
		respond.Error(c, err)
		return
	}
	r, err := h.S.Review.GetRow(ctx, r.ReviewID)
	if err != nil {
		respond.Error(c, err)
		return
	}
	h.respondDetail(c, r)
}

// TaskReviews: GET /tasks/:id/reviews -> status review task ini.
func (h *API) TaskReviews(c *gin.Context) {
	tid := c.Param("id")
	if !h.canAccessTask(c, tid) {
		return
	}
	rows, err := h.S.Review.ForTask(c.Request.Context(), userID(c), tid)
	if err != nil {
		respond.Error(c, err)
		return
	}
	out := make([]domain.TaskReviewDTO, 0, len(rows))
	for _, r := range rows {
		out = append(out, r.ToDTO())
	}
	respond.OK(c, http.StatusOK, out)
}

// ============================================================================
// Reviewer (publik, /api/public) — akses hanya dengan token link.
// ============================================================================

// publicReview memuat review dari token. Token salah / review dihapus -> 404.
func (h *API) publicReview(c *gin.Context) (store.ReviewRow, bool) {
	token := c.Param("token")
	if len(token) < 32 || len(token) > 64 {
		respond.Error(c, domain.ErrNotFound("Link review tidak ditemukan."))
		return store.ReviewRow{}, false
	}
	r, err := h.S.Review.GetByToken(c.Request.Context(), token)
	if err != nil {
		respond.Error(c, domain.ErrNotFound("Link review tidak ditemukan."))
		return r, false
	}
	return r, true
}

// PublicGetReview: GET /api/public/reviews/:token
func (h *API) PublicGetReview(c *gin.Context) {
	r, ok := h.publicReview(c)
	if !ok {
		return
	}
	h.respondPublic(c, r)
}

func (h *API) respondPublic(c *gin.Context, r store.ReviewRow) {
	ctx := c.Request.Context()
	out := domain.PublicReviewDTO{
		Title:        r.Title,
		ProjectName:  r.ProjectName,
		OwnerName:    h.S.Review.UserName(ctx, r.OwnerID),
		ReviewerName: r.ReviewerName,
		Status:       r.Status,
		Expired:      r.Expired(),
		ExpiresAt:    r.ExpiresAt.UTC().Format(time.RFC3339Nano),
		Items:        []domain.PublicReviewItemDTO{},
	}
	if r.LastSubmittedAt.Valid {
		out.LastSubmittedAt = r.LastSubmittedAt.Time.UTC().Format(time.RFC3339Nano)
	}
	// Link ditutup / kedaluwarsa: hanya metadata, tanpa isi task.
	if !r.AcceptsFeedback() {
		respond.OK(c, http.StatusOK, out)
		return
	}
	items, err := h.S.Review.Items(ctx, r.ReviewID)
	if err != nil {
		respond.Error(c, err)
		return
	}
	ids := make([]string, len(items))
	for i, it := range items {
		ids[i] = it.TaskID
	}
	steps, err := h.S.Step.ListByTaskIDs(ctx, ids)
	if err != nil {
		respond.Error(c, err)
		return
	}
	comments, err := h.S.Review.CommentsWithAuthor(ctx, ids)
	if err != nil {
		respond.Error(c, err)
		return
	}
	for _, it := range items {
		pi := domain.PublicReviewItemDTO{
			ItemID:      it.ItemID,
			TaskName:    it.TaskName,
			Description: it.TaskDescription,
			TaskStatus:  it.TaskStatus,
			Steps:       []domain.StepDTO{},
			Comments:    []domain.PublicCommentDTO{},
			Decision:    it.Decision,
			Round:       it.Round,
		}
		if it.Note.Valid {
			pi.Note = it.Note.String
		}
		if it.OwnerNote.Valid {
			pi.OwnerNote = it.OwnerNote.String
		}
		if it.DecidedAt.Valid {
			pi.DecidedAt = it.DecidedAt.Time.UTC().Format(time.RFC3339Nano)
		}
		for _, s := range steps[it.TaskID] {
			pi.Steps = append(pi.Steps, s.ToDTO())
		}
		for _, cm := range comments[it.TaskID] {
			name := "Pemilik"
			if cm.AuthorName.Valid && cm.AuthorName.String != "" {
				name = cm.AuthorName.String
			}
			pi.Comments = append(pi.Comments, domain.PublicCommentDTO{
				AuthorName: name, Content: cm.Content,
				CreatedAt: cm.CreatedTime.UTC().Format(time.RFC3339Nano),
			})
		}
		out.Items = append(out.Items, pi)
	}
	respond.OK(c, http.StatusOK, out)
}

// PublicSubmitReview: POST /api/public/reviews/:token
//
//	{decisions: [{itemId, decision: approved|revision, note}]}
//
// Item yang tidak dikirim tidak berubah. Revisi wajib disertai catatan.
func (h *API) PublicSubmitReview(c *gin.Context) {
	r, ok := h.publicReview(c)
	if !ok {
		return
	}
	if !r.AcceptsFeedback() {
		respond.Error(c, domain.ErrForbidden("Link review sudah ditutup atau kedaluwarsa."))
		return
	}
	var req struct {
		Decisions []struct {
			ItemID   string `json:"itemId" binding:"required"`
			Decision string `json:"decision" binding:"required,oneof=approved revision"`
			Note     string `json:"note"`
		} `json:"decisions" binding:"required,min=1,dive"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		badRequest(c, err)
		return
	}
	if len(req.Decisions) > domain.ReviewMaxTasks {
		respond.Error(c, domain.ErrValidation("Terlalu banyak item."))
		return
	}
	ds := make([]store.Decision, 0, len(req.Decisions))
	for _, d := range req.Decisions {
		note := strings.TrimSpace(d.Note)
		if len(note) > domain.ReviewNoteMaxLen {
			respond.Error(c, domain.ErrValidation("Catatan terlalu panjang (maks 2000 karakter)."))
			return
		}
		if d.Decision == domain.DecisionRevision && note == "" {
			respond.Error(c, domain.ErrValidation("Tulis catatan untuk item yang perlu revisi."))
			return
		}
		ds = append(ds, store.Decision{ItemID: d.ItemID, Decision: d.Decision, Note: note})
	}

	ctx := c.Request.Context()
	res, err := h.S.Review.Submit(ctx, r.ReviewID, r.ReviewerName, ds)
	if err != nil {
		respond.Error(c, err)
		return
	}
	if res.Approved+res.Revision > 0 {
		if err := h.S.Review.UpsertFeedbackNotification(ctx, r, res); err != nil {
			respond.Error(c, err)
			return
		}
	}
	r, err = h.S.Review.GetRow(ctx, r.ReviewID)
	if err != nil {
		respond.Error(c, err)
		return
	}
	c.Header("X-Review-Changed-Approved", strconv.Itoa(res.Approved))
	c.Header("X-Review-Changed-Revision", strconv.Itoa(res.Revision))
	h.respondPublic(c, r)
}
