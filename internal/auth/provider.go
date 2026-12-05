package auth

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"os"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"

	"hse-reviews/internal/config"
)

type AuthStore interface {
	GetOrCreateOIDCUser(ctx context.Context, issuer, subject string) (int32, error)
	FindUserPassword(ctx context.Context, login string) (*UserPassword, error)
	CreateSession(ctx context.Context, userID int32, tokenHash [32]byte, expiresAt time.Time) error
	FindUserBySessionHash(ctx context.Context, tokenHash [32]byte) (User, error)
	DeleteSession(ctx context.Context, tokenHash [32]byte) error
}

type Provider struct {
	oauthConfig  oauth2.Config
	verifier     *oidc.IDTokenVerifier
	httpClient   *http.Client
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

	var client *http.Client
	if internalAddr := os.Getenv("KEYCLOAK_INTERNAL_ADDR"); internalAddr != "" {
		client, err = newKeycloakHTTPClient(cfg.IssuerURL, internalAddr)
		if err != nil {
			return nil, err
		}
		ctx = oidc.ClientContext(ctx, client)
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
		httpClient:   client,
		cookieSecure: parsedRedirectURL.Scheme == "https",
		authStore:    authStore,
	}, nil
}

func newKeycloakHTTPClient(issuerURL, internalAddr string) (*http.Client, error) {
	issuer, err := url.Parse(issuerURL)
	if err != nil || issuer.Hostname() == "" || (issuer.Scheme != "http" && issuer.Scheme != "https") {
		return nil, errors.New("KEYCLOAK_ISSUER_URL must be absolute HTTP(S)")
	}
	issuerAddr := issuer.Host
	if issuer.Port() == "" {
		port := "80"
		if issuer.Scheme == "https" {
			port = "443"
		}
		issuerAddr = net.JoinHostPort(issuer.Hostname(), port)
	}

	transport := http.DefaultTransport.(*http.Transport).Clone()
	transport.Proxy = nil
	dial := transport.DialContext
	transport.DialContext = func(ctx context.Context, network, addr string) (net.Conn, error) {
		// Use Docker's address while keeping the public OIDC issuer and HTTP Host.
		if addr == issuerAddr {
			addr = internalAddr
		}
		return dial(ctx, network, addr)
	}
	return &http.Client{Transport: transport, Timeout: 10 * time.Second}, nil
}
