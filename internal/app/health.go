package app

import "context"

type healthResponse struct {
	Body struct {
		Status string `json:"status" enum:"ok"`
	}
}

func health(_ context.Context, _ *struct{}) (*healthResponse, error) {
	resp := &healthResponse{}
	resp.Body.Status = "ok"
	return resp, nil
}
