package domain

import (
	"crypto/rand"
	"encoding/base64"
	"fmt"
)

// Review eksternal (lihat migrasi 000007_review).
const (
	ReviewStatusOpen   = "open"
	ReviewStatusClosed = "closed"

	DecisionPending  = "pending"
	DecisionApproved = "approved"
	DecisionRevision = "revision"

	FeedbackApproved          = "approved"
	FeedbackRevision          = "revision"
	FeedbackRereviewRequested = "rereview_requested"

	ActorReviewer = "reviewer"
	ActorOwner    = "owner"

	NtfReviewFeedback = "review_feedback"

	// Batas masa berlaku link review (hari).
	ReviewMinDays     = 1
	ReviewMaxDays     = 90
	ReviewDefaultDays = 14
	ReviewMaxTasks    = 50
	ReviewNoteMaxLen  = 2000
)

// GenReviewToken membuat token rahasia link review: 32 byte acak (256-bit),
// base64url tanpa padding (43 karakter) — aman dipakai di URL.
func GenReviewToken() string {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		panic(fmt.Sprintf("crypto/rand failed: %v", err))
	}
	return base64.RawURLEncoding.EncodeToString(b)
}

// ---- DTO pemilik (authenticated) -------------------------------------------

type ReviewSummaryDTO struct {
	ID              string `json:"id"`
	Token           string `json:"token"`
	ProjectID       string `json:"projectId"`
	ProjectName     string `json:"projectName"`
	Title           string `json:"title"`
	ReviewerName    string `json:"reviewerName"`
	ReviewerEmail   string `json:"reviewerEmail,omitempty"`
	Status          string `json:"status"`
	Expired         bool   `json:"expired"`
	ExpiresAt       string `json:"expiresAt"`
	LastSubmittedAt string `json:"lastSubmittedAt,omitempty"`
	ReminderSentAt  string `json:"reminderSentAt,omitempty"`
	CreatedAt       string `json:"createdAt"`
	Total           int    `json:"total"`
	Approved        int    `json:"approved"`
	Revision        int    `json:"revision"`
	Pending         int    `json:"pending"`
}

type ReviewItemDTO struct {
	ID         string `json:"id"`
	TaskID     string `json:"taskId"`
	TaskName   string `json:"taskName"`
	TaskStatus string `json:"taskStatus"`
	Decision   string `json:"decision"`
	Note       string `json:"note,omitempty"`
	DecidedAt  string `json:"decidedAt,omitempty"`
	Round      int    `json:"round"`
}

type ReviewFeedbackDTO struct {
	ID        string `json:"id"`
	ItemID    string `json:"itemId"`
	TaskName  string `json:"taskName"`
	Action    string `json:"action"`
	Note      string `json:"note,omitempty"`
	ActorType string `json:"actorType"`
	ActorName string `json:"actorName"`
	Round     int    `json:"round"`
	CreatedAt string `json:"createdAt"`
}

type ReviewDetailDTO struct {
	ReviewSummaryDTO
	Items    []ReviewItemDTO     `json:"items"`
	Feedback []ReviewFeedbackDTO `json:"feedback"`
}

// TaskReviewDTO = status review sebuah task (kartu "Review" di halaman task).
type TaskReviewDTO struct {
	ReviewID     string `json:"reviewId"`
	ReviewTitle  string `json:"reviewTitle"`
	ReviewerName string `json:"reviewerName"`
	ReviewStatus string `json:"reviewStatus"`
	Expired      bool   `json:"expired"`
	ItemID       string `json:"itemId"`
	Decision     string `json:"decision"`
	Note         string `json:"note,omitempty"`
	DecidedAt    string `json:"decidedAt,omitempty"`
	Round        int    `json:"round"`
}

// ---- DTO publik (reviewer, tanpa login) -------------------------------------
// Sengaja TIDAK memuat id internal user / token / email reviewer.

type PublicCommentDTO struct {
	AuthorName string `json:"authorName"`
	Content    string `json:"content"`
	CreatedAt  string `json:"createdAt"`
}

type PublicReviewItemDTO struct {
	ItemID      string             `json:"itemId"`
	TaskName    string             `json:"taskName"`
	Description string             `json:"description"`
	TaskStatus  string             `json:"taskStatus"`
	Steps       []StepDTO          `json:"steps"`
	Comments    []PublicCommentDTO `json:"comments"`
	Decision    string             `json:"decision"`
	Note        string             `json:"note,omitempty"`
	DecidedAt   string             `json:"decidedAt,omitempty"`
	Round       int                `json:"round"`
	OwnerNote   string             `json:"ownerNote,omitempty"` // pesan pemilik saat minta review ulang
}

type PublicReviewDTO struct {
	Title           string                `json:"title"`
	ProjectName     string                `json:"projectName"`
	OwnerName       string                `json:"ownerName"`
	ReviewerName    string                `json:"reviewerName"`
	Status          string                `json:"status"`
	Expired         bool                  `json:"expired"`
	ExpiresAt       string                `json:"expiresAt"`
	LastSubmittedAt string                `json:"lastSubmittedAt,omitempty"`
	Items           []PublicReviewItemDTO `json:"items"`
}
