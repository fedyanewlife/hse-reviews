package auth

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"

	"hse-reviews/internal/config"
)

type AuthStore interface {
	GetOrCreateOIDCUser(ctx context.Context, issuer, subject string) (int32, error)
	FindUserPassword(ctx context.Context, login string) (*UserPassword, error)
	CreateSession(ctx context.Context, userID int32, tokenHash [32]byte, expiresAt time.Time) error
	FindUserIDBySessionHash(ctx context.Context, tokenHash [32]byte) (int32, error)
	DeleteSession(ctx context.Context, tokenHash [32]byte) error
}

type Provider struct {
	oauthConfig  oauth2.Config
	verifier     *oidc.IDTokenVerifier
	cookieSecure bool
	authStore    AuthStore
}

func NewProvider(ctx context.Context, cfg config.Keycloak, authStore AuthStore) (*Provider, error) {
	if authStore == nil {
		return nil, errors.New("auth store is required")
	}

	parsedRedirectURL, err := url.Parse(cfg.OAuthRedirectURL)
	if err != nil || parsedRedirectURL.Host == "" ||
		(parsedRedirectURL.Scheme != "http" && parsedRedirectURL.Scheme != "https") {
		return nil, errors.New("OAUTH_REDIRECT_URL must be absolute HTTP(S)")
	}

	provider, err := oidc.NewProvider(ctx, cfg.IssuerURL)
	if err != nil {
		return nil, fmt.Errorf("init oidc provider: %w", err)
	}

	return &Provider{
		oauthConfig: oauth2.Config{
			ClientID:     cfg.ClientID,
			ClientSecret: cfg.ClientSecret,
			RedirectURL:  cfg.OAuthRedirectURL,
			Endpoint:     provider.Endpoint(),
			Scopes:       []string{oidc.ScopeOpenID},
		},
		verifier:     provider.Verifier(&oidc.Config{ClientID: cfg.ClientID}),
		cookieSecure: parsedRedirectURL.Scheme == "https",
		authStore:    authStore,
	}, nil
}
