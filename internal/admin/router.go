package admin

import (
	"hse-reviews/internal/repository"

	"github.com/danielgtaylor/huma/v2"
)

func RegisterRoutes(api huma.API, db *repository.Postgres) {
	grp := huma.NewGroup(api, "/admin")
	grp.UseSimpleModifier(func(o *huma.Operation) { o.Tags = []string{"admin"} })
	h := NewHandler(db.Pool())

	huma.Get(grp, "/reviews", h.GetReviews)
	huma.Patch(grp, "/reviews/{id}", h.UpdateReviewStatus)
}
