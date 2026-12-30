package admin

import "hse-reviews/internal/reviews"

// TODO: rename AdminReview to Review while keeping its OpenAPI schema distinct from reviews.Review.
type AdminReview struct {
	reviews.Review
	MinorID int32  `json:"minor_id" db:"minor_id"`
	Status  string `json:"status" db:"status" enum:"pending,published,rejected"`
}
