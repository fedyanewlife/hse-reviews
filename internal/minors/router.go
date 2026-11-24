package minors

import (
	"hse-reviews/internal/repository"

	"github.com/danielgtaylor/huma/v2"
)

func RegisterRoutes(api huma.API, db *repository.Postgres) {
	grp := huma.NewGroup(api, "/minors")
	grp.UseSimpleModifier(func(o *huma.Operation) { o.Tags = []string{"minors"} })
	h := NewHandler(db.Pool())

	huma.Get(grp, "", h.GetMinors)
	huma.Get(grp, "/{id}", h.GetMinor)
}
