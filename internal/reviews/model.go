package reviews

import "time"

type Review struct {
	ID                   int32      `json:"id"`
	MinorID              int32      `json:"minor_id"`
	CompletionYear       *int       `json:"completion_year"`
	DifficultyRating     int        `json:"difficulty_rating"`
	WorkloadRating       int        `json:"workload_rating"`
	InterestRating       int        `json:"interest_rating"`
	UsefulnessRating     int        `json:"usefulness_rating"`
	RecommendationRating int        `json:"recommendation_rating"`
	ExperienceText       *string    `json:"experience_text"`
	SelectionAdvice      *string    `json:"selection_advice"`
	Status               string     `json:"status"`
	CreatedAt            time.Time  `json:"created_at"`
	PublishedAt          *time.Time `json:"published_at"`
}

type PublishedReview struct {
	ID                   int32     `json:"id"`
	CompletionYear       *int      `json:"completion_year"`
	DifficultyRating     int       `json:"difficulty_rating"`
	WorkloadRating       int       `json:"workload_rating"`
	InterestRating       int       `json:"interest_rating"`
	UsefulnessRating     int       `json:"usefulness_rating"`
	RecommendationRating int       `json:"recommendation_rating"`
	ExperienceText       *string   `json:"experience_text"`
	SelectionAdvice      *string   `json:"selection_advice"`
	Source               string    `json:"source"`
	CreatedAt            time.Time `json:"created_at"`
}
