package app

import (
	"bytes"
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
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
	if distDir := os.Getenv("WEB_DIST_DIR"); distDir != "" {
		if err := registerWebRoutes(mux, distDir); err != nil {
			return fmt.Errorf("frontend: %w", err)
		}
	}

	addr := os.Getenv("HTTP_ADDR")
	if addr == "" {
		addr = "localhost:8080"
	}
	log.Printf("Starting server on %s", addr)
	return http.ListenAndServe(addr, mux)
}

func registerWebRoutes(mux *http.ServeMux, distDir string) error {
	index, err := os.ReadFile(filepath.Join(distDir, "index.html"))
	if err != nil {
		return err
	}

	files := http.FileServer(http.Dir(distDir))
	mux.Handle("GET /assets/", files)
	mux.Handle("GET /favicon.svg", files)
	servePage := func(w http.ResponseWriter, r *http.Request) {
		http.ServeContent(w, r, "index.html", time.Time{}, bytes.NewReader(index))
	}
	mux.HandleFunc("GET /{$}", servePage)
	for _, page := range []string{"/login", "/admin", "/review/new", "/disciplines/{id}"} {
		mux.HandleFunc("GET "+page, servePage)
		mux.HandleFunc("GET "+page+"/{$}", servePage)
	}
	return nil
}
