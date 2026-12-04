package auth

import (
	"context"
	"crypto/sha256"
	"net/http"
	"time"
)

func (p *Provider) createSession(ctx context.Context, userID int32) (http.Cookie, error) {
	token := randomValue()
	tokenHash := sha256.Sum256([]byte(token))
	expiresAt := time.Now().Add(sessionCookieTTL)

	if err := p.authStore.CreateSession(ctx, userID, tokenHash, expiresAt); err != nil {
		return http.Cookie{}, err
	}
	return p.sessionCookie(token), nil
}

func (p *Provider) deleteSession(ctx context.Context, token string) error {
	tokenHash := sha256.Sum256([]byte(token))
	return p.authStore.DeleteSession(ctx, tokenHash)
}
