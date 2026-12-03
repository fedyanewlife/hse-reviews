package admin

import (
	"context"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5/pgxpool"
)

const queryGetReviews = `
	SELECT id, minor_id, status, completion_year,
		difficulty_rating, workload_rating, interest_rating,
		usefulness_rating, recommendation_rating,
		experience_text, selection_advice, source, created_at
	FROM reviews
	WHERE status = $1
	ORDER BY created_at, id`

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
