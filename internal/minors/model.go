package minors

type Minor struct {
	ID     int32  `json:"id" db:"id"`
	Name   string `json:"name" db:"name"`
	HSEURL string `json:"hse_url" db:"hse_url"`
}
