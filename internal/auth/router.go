package auth

import (
	"net/http"

	"github.com/danielgtaylor/huma/v2"
)

func RegisterRoutes(api huma.API, p *Provider) {
	grp := huma.NewGroup(api)
	grp.UseSimpleModifier(func(o *huma.Operation) { o.Tags = []string{"auth"} })

	huma.Get(grp, "/auth/login", p.Login, func(o *huma.Operation) { o.DefaultStatus = http.StatusFound })
	huma.Post(grp, "/auth/login", p.LoginWithPassword)
	huma.Get(grp, "/auth/callback", p.Callback, func(o *huma.Operation) { o.DefaultStatus = http.StatusSeeOther })
	huma.Post(grp, "/auth/logout", p.Logout)
}
