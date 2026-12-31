package auth

const (
	RoleStudent = "student"
	RoleAdmin   = "admin"
)

type User struct {
	ID   int32  `db:"id"`
	Role string `db:"role"`
}

type UserPassword struct {
	UserID       int32  `db:"id"`
	PasswordHash string `db:"password_hash"`
}
