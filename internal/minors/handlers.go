package minors

import (
	"context"
	"errors"
	"log"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const queryGetMinors = `SELECT id, name, hse_url FROM minors ORDER BY name`
const queryGetMinor = `SELECT id, name, hse_url FROM minors WHERE id = $1`

type Handler struct {
	db *pgxpool.Pool
}

func NewHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

type GetMinorsResponse struct {
	Body struct {
		Items []Minor `json:"items" nullable:"false"`
	}
}

func (h *Handler) GetMinors(ctx context.Context, _ *struct{}) (*GetMinorsResponse, error) {
	rows, err := h.db.Query(ctx, queryGetMinors)
	if err != nil {
		log.Printf("get minors: %v", err)
		return nil, huma.Error500InternalServerError("Не удалось получить список майноров")
	}

	minors, err := pgx.CollectRows(rows, pgx.RowToStructByName[Minor])
	if err != nil {
		log.Printf("get minors: %v", err)
		return nil, huma.Error500InternalServerError("Не удалось получить список майноров")
	}

	resp := &GetMinorsResponse{}
	resp.Body.Items = minors
	return resp, nil
}

type GetMinorRequest struct {
	ID int32 `path:"id"`
}

type GetMinorResponse struct {
	Body Minor
}

func (h *Handler) GetMinor(ctx context.Context, in *GetMinorRequest) (*GetMinorResponse, error) {
	rows, err := h.db.Query(ctx, queryGetMinor, in.ID)
	if err != nil {
		log.Printf("get minor: %v", err)
		return nil, huma.Error500InternalServerError("Не удалось получить майнор")
	}

	minor, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Minor])
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, huma.Error404NotFound("Майнор не найден")
		}
		log.Printf("get minor: %v", err)
		return nil, huma.Error500InternalServerError("Не удалось получить майнор")
	}

	return &GetMinorResponse{Body: minor}, nil
}
