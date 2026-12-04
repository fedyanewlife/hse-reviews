package auth

import (
	"context"
	"crypto/sha256"
	"errors"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humago"
)

var ErrSessionNotFound = errors.New("session not found")

type userContextKey struct{}

func (p *Provider) RequireSession(api huma.API) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		cookie, err := huma.ReadCookie(ctx, sessionCookieName)
		if err != nil || cookie.Value == "" {
			_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "authentication required")
			return
		}

		tokenHash := sha256.Sum256([]byte(cookie.Value))
		user, err := p.authStore.FindUserBySessionHash(ctx.Context(), tokenHash)
		if err != nil {
			if errors.Is(err, ErrSessionNotFound) {
				_, w := humago.Unwrap(ctx)
				p.clearSessionCookie(w)
				_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "authentication required")
				return
			}
			_ = huma.WriteErr(api, ctx, http.StatusInternalServerError, "failed to validate session")
			return
		}

		next(huma.WithValue(ctx, userContextKey{}, user))
	}
}

func UserFrom(ctx context.Context) (User, bool) {
	user, ok := ctx.Value(userContextKey{}).(User)
	return user, ok
}
