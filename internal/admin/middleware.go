package admin

import (
	"hse-reviews/internal/auth"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
)

func Require(api huma.API) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		user, ok := auth.UserFrom(ctx.Context())
		if !ok || user.Role != auth.RoleAdmin {
			_ = huma.WriteErr(api, ctx, http.StatusForbidden, "administrator access required")
			return
		}
		next(ctx)
	}
}
