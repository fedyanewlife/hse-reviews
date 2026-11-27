package reviews

import (
	"net/http"

	"github.com/danielgtaylor/huma/v2"

	"hse-reviews/internal/repository"
)

func RegisterRoutes(api huma.API, db *repository.Postgres) {
	grp := huma.NewGroup(api)
	grp.UseSimpleModifier(func(o *huma.Operation) { o.Tags = []string{"reviews"} })
	h := NewHandler(db.Pool())

	huma.Post(grp, "/reviews", h.CreateReview, func(o *huma.Operation) {
		o.DefaultStatus = http.StatusCreated
	})
	huma.Get(grp, "/minors/{id}/reviews", h.GetMinorReviews)
}
