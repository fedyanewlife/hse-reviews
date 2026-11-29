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

type userIDContextKey struct{}

// TODO: migrate to RequireSessionHuma.
func (p *Provider) RequireSession(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie(sessionCookieName)
		if err != nil || cookie.Value == "" {
			http.Error(w, "authentication required", http.StatusUnauthorized)
			return
		}

		tokenHash := sha256.Sum256([]byte(cookie.Value))
		userID, err := p.authStore.FindUserIDBySessionHash(r.Context(), tokenHash)
		if err != nil {
			if errors.Is(err, ErrSessionNotFound) {
				p.clearSessionCookie(w)
				http.Error(w, "authentication required", http.StatusUnauthorized)
				return
			}
			http.Error(w, "failed to validate session", http.StatusInternalServerError)
			return
		}

		ctx := context.WithValue(r.Context(), userIDContextKey{}, userID)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func (p *Provider) RequireSessionHuma(api huma.API) func(huma.Context, func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		cookie, err := huma.ReadCookie(ctx, sessionCookieName)
		if err != nil || cookie.Value == "" {
			_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "authentication required")
			return
		}

		tokenHash := sha256.Sum256([]byte(cookie.Value))
		userID, err := p.authStore.FindUserIDBySessionHash(ctx.Context(), tokenHash)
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

		next(huma.WithValue(ctx, userIDContextKey{}, userID))
	}
}

func UserIDFromContext(ctx context.Context) (int32, bool) {
	userID, ok := ctx.Value(userIDContextKey{}).(int32)
	return userID, ok
}
