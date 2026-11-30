package app

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"time"

	"hse-reviews/internal/auth"
	"hse-reviews/internal/config"
	"hse-reviews/internal/repository"

	"github.com/danielgtaylor/huma/v2/adapters/humago"
)

func Run() error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("config: %w", err)
	}

	dbCtx, cancelDB := context.WithTimeout(context.Background(), 5*time.Second)
	db, err := repository.NewPostgres(dbCtx, cfg.DB)
	cancelDB()
	if err != nil {
		return fmt.Errorf("repository: %w", err)
	}
	defer db.Close()

	authCtx, cancelAuth := context.WithTimeout(context.Background(), 5*time.Second)
	authProvider, err := auth.NewProvider(authCtx, cfg.Keycloak, db)
	cancelAuth()
	if err != nil {
		return fmt.Errorf("auth: %w", err)
	}

	mux := http.NewServeMux()

	api := humago.New(mux, config.NewHumaConfig())
	RegisterRoutes(api, db, authProvider)

	log.Println("Starting server on localhost:8080")
	return http.ListenAndServe("localhost:8080", mux)
}
