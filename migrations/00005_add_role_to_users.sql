-- +goose Up
ALTER TABLE users
ADD COLUMN role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin'));

-- +goose Down
ALTER TABLE users
DROP COLUMN role;
