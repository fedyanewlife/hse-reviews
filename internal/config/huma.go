package config

import "github.com/danielgtaylor/huma/v2"

func NewHumaConfig() huma.Config {
	config := huma.DefaultConfig("ОтзоВышка API", "0.0.1")
	config.CreateHooks = nil
	config.DocsRenderer = huma.DocsRendererScalar

	config.Components.SecuritySchemes = map[string]*huma.SecurityScheme{
		"session": {
			Type: "apiKey",
			Name: "session",
			In:   "cookie",
		},
	}

	return config
}
