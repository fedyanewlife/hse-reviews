package auth

const (
	RoleStudent = "student"
	RoleAdmin   = "admin"
)

type User struct {
	ID   int32
	Role string
}

type UserPassword struct {
	UserID       int32
	PasswordHash string
}
