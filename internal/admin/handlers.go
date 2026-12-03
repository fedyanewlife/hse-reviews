package admin

import (
	"context"
	"errors"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	queryGetReviews = `
		SELECT id, minor_id, status, completion_year,
			difficulty_rating, workload_rating, interest_rating,
			usefulness_rating, recommendation_rating,
			experience_text, selection_advice, source, created_at
		FROM reviews
		WHERE status = $1
		ORDER BY created_at, id
	`
	queryUpdateReviewStatus = `
		WITH updated AS (
			UPDATE reviews
			SET status = $2,
				published_at = CASE WHEN $2 = 'published' THEN NOW() END
			WHERE id = $1 AND status = 'pending'
			RETURNING id
		)
		SELECT EXISTS (SELECT 1 FROM updated)
		FROM reviews
		WHERE id = $1
	`
)

type Handler struct {
	db *pgxpool.Pool
}

func NewHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

type GetReviewsRequest struct {
	Status string `query:"status" required:"true" enum:"pending,published,rejected"`
}

type GetReviewsResponse struct {
	Body struct {
		Items []AdminReview `json:"items" nullable:"false"`
	}
}

func (h *Handler) GetReviews(ctx context.Context, in *GetReviewsRequest) (*GetReviewsResponse, error) {
	rows, err := h.db.Query(ctx, queryGetReviews, in.Status)
	if err != nil {
		return nil, huma.Error500InternalServerError("Не удалось получить отзывы")
	}
	defer rows.Close()

	reviews := make([]AdminReview, 0)
	for rows.Next() {
		var review AdminReview
		if err := rows.Scan(
			&review.ID,
			&review.MinorID,
			&review.Status,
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
			return nil, huma.Error500InternalServerError("Не удалось получить отзывы")
		}
		reviews = append(reviews, review)
	}
	if err := rows.Err(); err != nil {
		return nil, huma.Error500InternalServerError("Не удалось получить отзывы")
	}

	resp := &GetReviewsResponse{}
	resp.Body.Items = reviews
	return resp, nil
}

type UpdateReviewStatusRequest struct {
	ID   int32 `path:"id"`
	Body struct {
		Status string `json:"status" enum:"published,rejected"`
	}
}

func (h *Handler) UpdateReviewStatus(ctx context.Context, in *UpdateReviewStatusRequest) (*struct{}, error) {
	var updated bool
	err := h.db.QueryRow(ctx, queryUpdateReviewStatus, in.ID, in.Body.Status).Scan(&updated)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, huma.Error404NotFound("Отзыв не найден")
	}
	if err != nil {
		return nil, huma.Error500InternalServerError("Не удалось изменить статус отзыва")
	}
	if !updated {
		return nil, huma.Error409Conflict("Отзыв уже рассмотрен")
	}
	return nil, nil
}
