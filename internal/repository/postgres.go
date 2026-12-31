package repository

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/url"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"hse-reviews/internal/auth"
	"hse-reviews/internal/config"
)

type Postgres struct {
	pool *pgxpool.Pool
}

func NewPostgres(ctx context.Context, cfg config.DB) (*Postgres, error) {
	connectionURL := url.URL{
		Scheme: "postgres",
		User:   url.UserPassword(cfg.User, cfg.Password),
		Host:   net.JoinHostPort(cfg.Host, cfg.Port),
		Path:   cfg.Name,
	}

	pool, err := pgxpool.New(ctx, connectionURL.String())
	if err != nil {
		return nil, fmt.Errorf("create postgres pool: %w", err)
	}

	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("ping postgres pool: %w", err)
	}

	return &Postgres{pool: pool}, nil
}

func (p *Postgres) Close() {
	p.pool.Close()
}

func (p *Postgres) Pool() *pgxpool.Pool {
	return p.pool
}

func (p *Postgres) GetOrCreateOIDCUser(ctx context.Context, issuer, subject string) (int32, error) {
	// TODO: migrate to PostgreSQL 19: ON CONFLICT DO SELECT.
	const query = `
		INSERT INTO users (issuer, subject)
		VALUES ($1, $2)
		ON CONFLICT (issuer, subject)
		DO UPDATE SET subject = users.subject
		RETURNING id`

	var id int32
	if err := p.pool.QueryRow(ctx, query, issuer, subject).Scan(&id); err != nil {
		return 0, fmt.Errorf("get or create OIDC user: %w", err)
	}
	return id, nil
}

func (p *Postgres) FindUserPassword(ctx context.Context, login string) (*auth.UserPassword, error) {
	const query = `SELECT id, password_hash FROM users WHERE login = $1`

	rows, err := p.pool.Query(ctx, query, login)
	if err != nil {
		return nil, fmt.Errorf("find user password: %w", err)
	}

	userPassword, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[auth.UserPassword])
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, fmt.Errorf("find user password: %w", err)
	}
	return &userPassword, nil
}

func (p *Postgres) CreateSession(ctx context.Context, userID int32, tokenHash [32]byte, expiresAt time.Time) error {
	const query = `
		WITH new_session AS (
			INSERT INTO sessions (session_token_hash, user_id, expires_at)
			VALUES ($1, $2, $3)
			RETURNING user_id
		)
		UPDATE users SET last_login_at = NOW()
		FROM new_session WHERE users.id = new_session.user_id`

	if _, err := p.pool.Exec(ctx, query, tokenHash[:], userID, expiresAt); err != nil {
		return fmt.Errorf("create session: %w", err)
	}
	return nil
}

func (p *Postgres) FindUserBySessionHash(ctx context.Context, tokenHash [32]byte) (auth.User, error) {
	const query = `
		SELECT users.id, users.role
		FROM sessions
		JOIN users ON users.id = sessions.user_id
		WHERE sessions.session_token_hash = $1 AND sessions.expires_at > NOW()`

	rows, err := p.pool.Query(ctx, query, tokenHash[:])
	if err != nil {
		return auth.User{}, fmt.Errorf("find session user: %w", err)
	}

	user, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[auth.User])
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return auth.User{}, auth.ErrSessionNotFound
		}
		return auth.User{}, fmt.Errorf("find session user: %w", err)
	}
	return user, nil
}

func (p *Postgres) DeleteSession(ctx context.Context, tokenHash [32]byte) error {
	const query = `
		DELETE FROM sessions
		WHERE session_token_hash = $1`

	if _, err := p.pool.Exec(ctx, query, tokenHash[:]); err != nil {
		return fmt.Errorf("delete session: %w", err)
	}
	return nil
}
