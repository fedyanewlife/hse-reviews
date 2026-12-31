package reviews

import "time"

type Review struct {
	ID                   int32     `json:"id" db:"id"`
	CompletionYear       *int      `json:"completion_year" db:"completion_year"`
	DifficultyRating     int       `json:"difficulty_rating" db:"difficulty_rating"`
	WorkloadRating       int       `json:"workload_rating" db:"workload_rating"`
	InterestRating       int       `json:"interest_rating" db:"interest_rating"`
	UsefulnessRating     int       `json:"usefulness_rating" db:"usefulness_rating"`
	RecommendationRating int       `json:"recommendation_rating" db:"recommendation_rating"`
	ExperienceText       *string   `json:"experience_text" db:"experience_text"`
	SelectionAdvice      *string   `json:"selection_advice" db:"selection_advice"`
	Source               string    `json:"source" db:"source"`
	CreatedAt            time.Time `json:"created_at" db:"created_at"`
}
