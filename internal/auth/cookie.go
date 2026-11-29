package auth

import (
	"net/http"
	"time"
)

const (
	stateCookieName        = "state"
	nonceCookieName        = "nonce"
	codeVerifierCookieName = "code_verifier"
	sessionCookieName      = "session"

	flowCookiePath    = "/auth"
	sessionCookiePath = "/"

	flowCookieTTL    = 5 * time.Minute
	sessionCookieTTL = 5 * time.Minute
)

func (p *Provider) flowCookie(name, value string) http.Cookie {
	return http.Cookie{
		Name:     name,
		Value:    value,
		Path:     flowCookiePath,
		MaxAge:   int(flowCookieTTL.Seconds()),
		HttpOnly: true,
		Secure:   p.cookieSecure,
		SameSite: http.SameSiteLaxMode,
	}
}

func (p *Provider) sessionCookie(value string) http.Cookie {
	return http.Cookie{
		Name:     sessionCookieName,
		Value:    value,
		Path:     sessionCookiePath,
		MaxAge:   int(sessionCookieTTL.Seconds()),
		HttpOnly: true,
		Secure:   p.cookieSecure,
		SameSite: http.SameSiteLaxMode,
	}
}

func (p *Provider) expiredFlowCookies() []http.Cookie {
	var cookies []http.Cookie
	for _, name := range []string{stateCookieName, nonceCookieName, codeVerifierCookieName} {
		cookie := p.flowCookie(name, "")
		cookie.MaxAge = -1
		cookies = append(cookies, cookie)
	}
	return cookies
}

func (p *Provider) clearSessionCookie(w http.ResponseWriter) {
	cookie := p.expiredSessionCookie()
	http.SetCookie(w, &cookie)
}

func (p *Provider) expiredSessionCookie() http.Cookie {
	return http.Cookie{
		Name:     sessionCookieName,
		Value:    "",
		Path:     sessionCookiePath,
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   p.cookieSecure,
		SameSite: http.SameSiteLaxMode,
	}
}
