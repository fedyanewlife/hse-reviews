package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"golang.org/x/crypto/bcrypt"
	"golang.org/x/oauth2"
)

type LoginResponse struct {
	Location   string        `header:"Location"`
	SetCookies []http.Cookie `header:"Set-Cookie"`
}

func (p *Provider) Login(_ context.Context, _ *struct{}) (*LoginResponse, error) {
	state := randomValue()
	nonce := randomValue()
	codeVerifier := oauth2.GenerateVerifier()

	redirectURL := p.oauthConfig.AuthCodeURL(
		state,
		oauth2.SetAuthURLParam("nonce", nonce),
		oauth2.S256ChallengeOption(codeVerifier),
	)

	return &LoginResponse{
		Location: redirectURL,
		SetCookies: []http.Cookie{
			p.flowCookie(stateCookieName, state),
			p.flowCookie(nonceCookieName, nonce),
			p.flowCookie(codeVerifierCookieName, codeVerifier),
		},
	}, nil
}

type CallbackRequest struct {
	State         string `query:"state"`
	Code          string `query:"code"`
	ProviderError string `query:"error"`
	StateCookie   string `cookie:"state"`
	Nonce         string `cookie:"nonce"`
	CodeVerifier  string `cookie:"code_verifier"`
}

type CallbackResponse struct {
	SetCookies []http.Cookie `header:"Set-Cookie"`
	Body       struct {
		Status  string `json:"status" enum:"ok"`
		Issuer  string `json:"issuer"`
		Subject string `json:"subject"`
	}
}

func (p *Provider) Callback(ctx context.Context, in *CallbackRequest) (*CallbackResponse, error) {
	if in.State == "" || in.Nonce == "" || in.CodeVerifier == "" ||
		subtle.ConstantTimeCompare([]byte(in.State), []byte(in.StateCookie)) != 1 {
		return nil, huma.Error400BadRequest("invalid authentication state")
	}

	expiredCookies := p.expiredFlowCookies()
	callbackError := func(status int, message string) error {
		headers := make(http.Header)
		for _, cookie := range expiredCookies {
			headers.Add("Set-Cookie", cookie.String())
		}
		return huma.ErrorWithHeaders(huma.NewError(status, message), headers)
	}

	if in.ProviderError != "" {
		return nil, callbackError(http.StatusBadRequest, "authentication failed")
	}
	if in.Code == "" {
		return nil, callbackError(http.StatusBadRequest, "missing authorization code")
	}

	oauth2Token, err := p.oauthConfig.Exchange(ctx, in.Code, oauth2.VerifierOption(in.CodeVerifier))
	if err != nil {
		return nil, callbackError(http.StatusBadGateway, "token exchange failed")
	}

	idToken, ok := oauth2Token.Extra("id_token").(string)
	if !ok {
		return nil, callbackError(http.StatusBadGateway, "missing id_token")
	}

	token, err := p.verifier.Verify(ctx, idToken)
	if err != nil {
		return nil, callbackError(http.StatusBadGateway, "token verification failed")
	}

	if token.Subject == "" || subtle.ConstantTimeCompare([]byte(token.Nonce), []byte(in.Nonce)) != 1 {
		return nil, callbackError(http.StatusBadGateway, "authentication failed")
	}

	userID, err := p.authStore.GetOrCreateOIDCUser(ctx, token.Issuer, token.Subject)
	if err != nil {
		return nil, callbackError(http.StatusInternalServerError, "failed to save user")
	}

	sessionToken := randomValue()
	sessionTokenHash := sha256.Sum256([]byte(sessionToken))
	expiresAt := time.Now().Add(sessionCookieTTL)
	if err := p.authStore.CreateSession(ctx, userID, sessionTokenHash, expiresAt); err != nil {
		return nil, callbackError(http.StatusInternalServerError, "failed to create session")
	}

	resp := &CallbackResponse{SetCookies: append(expiredCookies, p.sessionCookie(sessionToken))}
	resp.Body.Status = "ok"
	resp.Body.Issuer = token.Issuer
	resp.Body.Subject = token.Subject
	return resp, nil
}

type LogoutRequest struct {
	Session string `cookie:"session"`
}

type LogoutResponse struct {
	SetCookie http.Cookie `header:"Set-Cookie"`
}

func (p *Provider) Logout(ctx context.Context, in *LogoutRequest) (*LogoutResponse, error) {
	if in.Session != "" {
		tokenHash := sha256.Sum256([]byte(in.Session))
		if err := p.authStore.DeleteSession(ctx, tokenHash); err != nil {
			return nil, huma.Error500InternalServerError("failed to delete session")
		}
	}

	return &LogoutResponse{SetCookie: p.expiredSessionCookie()}, nil
}

func randomValue() string {
	value := make([]byte, 32)
	rand.Read(value)
	return base64.URLEncoding.EncodeToString(value)
}

type UserPassword struct {
	UserID       int32
	PasswordHash string
}

type LoginWithPasswordRequest struct {
	Body struct {
		Login    string `json:"login" minLength:"1"`
		Password string `json:"password" minLength:"1" format:"password" writeOnly:"true"`
	}
}

type LoginWithPasswordResponse struct {
	SetCookie http.Cookie `header:"Set-Cookie"`
}

func (p *Provider) LoginWithPassword(ctx context.Context, in *LoginWithPasswordRequest) (*LoginWithPasswordResponse, error) {
	if len(in.Body.Password) > 72 {
		return nil, huma.Error401Unauthorized("invalid login or password")
	}

	userPassword, err := p.authStore.FindUserPassword(ctx, in.Body.Login)
	if err != nil {
		return nil, huma.Error500InternalServerError("failed to find user password")
	}
	if userPassword == nil {
		_, _ = bcrypt.GenerateFromPassword([]byte(in.Body.Password), bcrypt.DefaultCost)
		return nil, huma.Error401Unauthorized("invalid login or password")
	}
	if bcrypt.CompareHashAndPassword([]byte(userPassword.PasswordHash), []byte(in.Body.Password)) != nil {
		return nil, huma.Error401Unauthorized("invalid login or password")
	}

	sessionToken := randomValue()
	sessionTokenHash := sha256.Sum256([]byte(sessionToken))
	expiresAt := time.Now().Add(sessionCookieTTL)
	if err := p.authStore.CreateSession(ctx, userPassword.UserID, sessionTokenHash, expiresAt); err != nil {
		return nil, huma.Error500InternalServerError("failed to create session")
	}

	return &LoginWithPasswordResponse{SetCookie: p.sessionCookie(sessionToken)}, nil
}
