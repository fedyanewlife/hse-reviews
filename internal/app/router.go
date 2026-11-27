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

	authorized := huma.NewGroup(api)
	authorized.UseMiddleware(authProvider.RequireSessionHuma(authorized))

	minors.RegisterRoutes(authorized, db)
	reviews.RegisterRoutes(authorized, db)
}
