package reviews

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"hse-reviews/internal/auth"
)

const queryCreateReview = `
	INSERT INTO reviews (
		minor_id, user_id, completion_year,
	    difficulty_rating, workload_rating, interest_rating, usefulness_rating,
		recommendation_rating, experience_text, selection_advice
	)
	VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULLIF($9, ''), NULLIF($10, ''))
	RETURNING id, status`

const queryGetMyReviews = `
	SELECT id, minor_id, completion_year,
		difficulty_rating, workload_rating, interest_rating,
		usefulness_rating, recommendation_rating,
		experience_text, selection_advice, status, created_at, published_at
	FROM reviews
	WHERE user_id = $1
	ORDER BY created_at DESC, id DESC`

const queryMinorExists = `SELECT EXISTS (SELECT 1 FROM minors WHERE id = $1)`

const queryGetMinorReviews = `
	SELECT id, completion_year,
		difficulty_rating, workload_rating, interest_rating,
		usefulness_rating, recommendation_rating,
		experience_text, selection_advice, source, created_at
	FROM reviews
	WHERE minor_id = $1 AND status = 'published'
	ORDER BY created_at DESC, id DESC`

type Handler struct {
	db *pgxpool.Pool
}

func NewHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

type CreateReviewRequest struct {
	Body struct {
		MinorID              int32  `json:"minor_id" minimum:"1"`
		CompletionYear       *int   `json:"completion_year,omitempty" nullable:"true" minimum:"2025"`
		DifficultyRating     int    `json:"difficulty_rating" minimum:"1" maximum:"5"`
		WorkloadRating       int    `json:"workload_rating" minimum:"1" maximum:"5"`
		InterestRating       int    `json:"interest_rating" minimum:"1" maximum:"5"`
		UsefulnessRating     int    `json:"usefulness_rating" minimum:"1" maximum:"5"`
		RecommendationRating int    `json:"recommendation_rating" minimum:"1" maximum:"5"`
		ExperienceText       string `json:"experience_text,omitempty" nullable:"true"`
		SelectionAdvice      string `json:"selection_advice,omitempty" nullable:"true"`
	}
}

type CreateReviewResponse struct {
	Body struct {
		ID     int32  `json:"id"`
		Status string `json:"status"`
	}
}

func (h *Handler) CreateReview(ctx context.Context, in *CreateReviewRequest) (*CreateReviewResponse, error) {
	userID, ok := auth.UserIDFromContext(ctx)
	if !ok {
		return nil, huma.Error401Unauthorized("Необходима авторизация")
	}

	request := in.Body
	if request.CompletionYear != nil && *request.CompletionYear > time.Now().Year() {
		return nil, huma.Error422UnprocessableEntity("Некорректный год окончания майнора")
	}

	resp := &CreateReviewResponse{}
	err := h.db.QueryRow(ctx, queryCreateReview,
		request.MinorID,
		userID,
		request.CompletionYear,
		request.DifficultyRating,
		request.WorkloadRating,
		request.InterestRating,
		request.UsefulnessRating,
		request.RecommendationRating,
		strings.TrimSpace(request.ExperienceText),
		strings.TrimSpace(request.SelectionAdvice),
	).Scan(&resp.Body.ID, &resp.Body.Status)
	if err != nil {
		if pgErr, ok := errors.AsType[*pgconn.PgError](err); ok {
			if pgErr.Code == "23503" && pgErr.ConstraintName == "reviews_minor_id_fkey" {
				return nil, huma.Error404NotFound("Майнор не найден")
			}
			if pgErr.Code == "23505" && pgErr.ConstraintName == "reviews_user_active_uq" {
				return nil, huma.Error409Conflict("У вас уже есть отзыв на проверке или опубликованный отзыв")
			}
		}
		log.Printf("create review: %v", err)
		return nil, huma.Error500InternalServerError("Не удалось сохранить отзыв")
	}

	return resp, nil
}

func (h *Handler) GetMyReviews(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Необходима авторизация")
		return
	}

	rows, err := h.db.Query(r.Context(), queryGetMyReviews, userID)
	if err != nil {
		log.Printf("get my reviews: %v", err)
		writeError(w, http.StatusInternalServerError, "Не удалось получить отзывы")
		return
	}
	defer rows.Close()

	reviews := make([]Review, 0)
	for rows.Next() {
		var review Review
		if err := rows.Scan(
			&review.ID,
			&review.MinorID,
			&review.CompletionYear,
			&review.DifficultyRating,
			&review.WorkloadRating,
			&review.InterestRating,
			&review.UsefulnessRating,
			&review.RecommendationRating,
			&review.ExperienceText,
			&review.SelectionAdvice,
			&review.Status,
			&review.CreatedAt,
			&review.PublishedAt,
		); err != nil {
			log.Printf("get my reviews: %v", err)
			writeError(w, http.StatusInternalServerError, "Не удалось получить отзывы")
			return
		}
		reviews = append(reviews, review)
	}
	if err := rows.Err(); err != nil {
		log.Printf("get my reviews: %v", err)
		writeError(w, http.StatusInternalServerError, "Не удалось получить отзывы")
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(struct {
		Items []Review `json:"items"`
	}{Items: reviews})
}

type GetMinorReviewsRequest struct {
	ID int32 `path:"id"`
}

type GetMinorReviewsResponse struct {
	Body struct {
		Items []PublishedReview `json:"items" nullable:"false"`
	}
}

func (h *Handler) GetMinorReviews(ctx context.Context, in *GetMinorReviewsRequest) (*GetMinorReviewsResponse, error) {
	var exists bool
	if err := h.db.QueryRow(ctx, queryMinorExists, in.ID).Scan(&exists); err != nil {
		log.Printf("get minor reviews: check minor: %v", err)
		return nil, huma.Error500InternalServerError("Не удалось получить отзывы")
	}
	if !exists {
		return nil, huma.Error404NotFound("Майнор не найден")
	}

	rows, err := h.db.Query(ctx, queryGetMinorReviews, in.ID)
	if err != nil {
		log.Printf("get minor reviews: %v", err)
		return nil, huma.Error500InternalServerError("Не удалось получить отзывы")
	}
	defer rows.Close()

	reviews := make([]PublishedReview, 0)
	for rows.Next() {
		var review PublishedReview
		if err := rows.Scan(
			&review.ID,
			&review.CompletionYear,
			&review.DifficultyRating,
			&review.WorkloadRating,
			&review.InterestRating,
			&review.UsefulnessRating,
			&review.RecommendationRating,
			&review.ExperienceText,
			&review.SelectionAdvice,
			&review.Source,
			&review.CreatedAt,
		); err != nil {
			log.Printf("get minor reviews: %v", err)
			return nil, huma.Error500InternalServerError("Не удалось получить отзывы")
		}
		reviews = append(reviews, review)
	}
	if err := rows.Err(); err != nil {
		log.Printf("get minor reviews: %v", err)
		return nil, huma.Error500InternalServerError("Не удалось получить отзывы")
	}

	resp := &GetMinorReviewsResponse{}
	resp.Body.Items = reviews
	return resp, nil
}

func writeError(w http.ResponseWriter, status int, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{
		"error": msg,
	})
}
