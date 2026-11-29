package app

import (
	"hse-reviews/internal/auth"
	"hse-reviews/internal/minors"
	"hse-reviews/internal/repository"
	"hse-reviews/internal/reviews"

	"github.com/danielgtaylor/huma/v2"
)

func RegisterRoutes(api huma.API, db *repository.Postgres, authProvider *auth.Provider) {
	huma.Get(api, "/health", health)

	auth.RegisterRoutes(api, authProvider)

	authorized := huma.NewGroup(api)
	authorized.UseMiddleware(authProvider.RequireSessionHuma(authorized))
	authorized.UseSimpleModifier(func(o *huma.Operation) { o.Security = []map[string][]string{{"session": {}}} })

	minors.RegisterRoutes(authorized, db)
	reviews.RegisterRoutes(authorized, db)
}
